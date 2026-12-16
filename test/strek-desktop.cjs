'use strict'
// Isolated window, no model requests. NOX_CHECK_PERSONAL=1 only asks OpenAI for model IDs.
const {launch,shot,wait,stop}=require('./learn-desktop.cjs')
const assert=require('node:assert/strict')
const c=require('../extension/learn/studio/strek')
const personal=process.env.NOX_CHECK_PERSONAL==='1'
async function controls(a){
  const {f,btn}=a
  const id=s=>f.locator('#'+s)
  await btn('connect').click()
  if(personal){
    const row=f.locator('.profile').filter({hasText:'我的 GPT'})
    await row.getByText('编辑').click()
    assert.equal(await id('modelId').inputValue(),'gpt-6.3-astra')
    assert.equal(await id('device').isChecked(),true)
    assert.equal(await id('endpoint').isDisabled(),true)
    assert.equal(await id('key').inputValue(),'')
    assert.equal(await id('effort').inputValue(),'auto')
    assert.equal(await id('persistent').isChecked(),false)
    assert.equal(await id('web').isChecked(),false)
    await btn('models').click()
    await id('feedback').filter({hasText:/已读取|失败|错误|未能|中断|请在|无法|HTTP/}).waitFor({timeout:35000})
    const ids=await id('models').locator('option').evaluateAll(items=>items.map(x=>x.value))
    if(!ids.includes('gpt-6.3-astra')){
      const msg=await id('feedback').innerText()
      throw Error('官方列表未得到 Astra · '+(msg.includes('sk-')?'已隐藏':msg.slice(0,65)))
    }
    console.log('已通过本机钥匙串 GET /v1/models，模型数',ids.length)
    await shot('openai-default')
  }else await btn('gpt').click()
  await id('quickModel').selectOption('gpt-5.4-mini')
  await id('effort').selectOption('high')
  await id('persistent').check()
  assert.equal(await id('modelId').inputValue(),'gpt-6.3-astra')
  assert.equal(await id('effort').isDisabled(),true)
  assert.equal(await id('effort').inputValue(),'auto')
  await shot('astra-persistent')
  await id('persistent').uncheck()
  assert.equal(await id('modelId').inputValue(),'gpt-5.4-mini')
  assert.equal(await id('effort').isDisabled(),false)
  await id('quickModel').selectOption('gpt-6.3-astra')
  await id('effort').selectOption('max')
  await id('modelId').fill('gpt-5.4-mini')
  assert.equal(await id('effort').inputValue(),'auto')
  await btn('close').click()
  console.log('模型菜单、强度和 Persistent 互斥通过。未发送生成请求。')
}
async function main(){
  const a=await launch(),w=a.w
  w.on('console',m=>{if(m.type()==='error'&&/Content Security Policy|nonce|worker/i.test(m.text()))console.log('CSP',m.text().slice(0,160))})
  await controls(a)
  if(personal)return
  await a.btn('courses').click();await wait(800)
  const reader=w.frameLocator('iframe.webview').last().frameLocator('iframe#active-frame')
  const btn=(act,id)=>reader.locator('[data-do="'+act+'"]'+(id==null?'':'[data-id="'+id+'"]')).first()
  await btn('view','strek').click()
  await reader.locator('.overview').waitFor()
  await shot('strek-overview')
  if(process.env.NOX_TRY_STREK==='1'){
    await btn('launchStrek').click()
    await reader.locator('#messageText').filter({hasText:'已打开原版 Strek'}).waitFor()
    console.log('课程入口已调用官方程序')
  }
  await reader.locator('.follow summary').click()
  const fs=require('node:fs'),path=require('node:path')
  const tmp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'Nox-Strek-Save-'))
  try{
    const input=w.locator('.quick-input-widget input').filter({visible:true}).first()
    const save=async(action,file)=>{
      await action.click()
      const name=path.join(tmp,file)
      await input.waitFor();await input.fill(name);await wait(690)
      await input.press('Enter');await wait(570)
      if(await input.isVisible())await input.press('Enter')
      await reader.locator('#messageText').filter({hasText:file}).waitFor()
      return name
    }
    const name=await save(btn('stage',2),'study.strek.json')
    assert.deepEqual(fs.readFileSync(name),fs.readFileSync(path.join(__dirname,'../extension/learn/studio/strek/art/03-潮汐.strek.json')))
    console.log('保存六层原生文档与实测原稿一致')
    const archive=await save(btn('zip'),'study.zip')
    const child=require('node:child_process')
    child.execFileSync('/usr/bin/ditto',['-xk',archive,tmp])
    const source=path.join(__dirname,'../extension/learn/studio/strek/upstream')
    const copy=path.join(tmp,'Strek/upstream')
    const files=fs.readdirSync(source,{recursive:true}).filter(n=>fs.statSync(path.join(source,n)).isFile())
    assert.equal(files.length,147)
    for(const n of files){
      const a=path.join(source,n),b=path.join(copy,n)
      assert.deepEqual(fs.readFileSync(a),fs.readFileSync(b),n)
      assert.equal(fs.statSync(a).mode&0o111,fs.statSync(b).mode&0o111,n)
    }
    console.log('桌面 ZIP 导出及解压通过，147 个源码文件与上游内容及执行权限一致')
  }finally{fs.rmSync(tmp,{recursive:true,force:true})}
  let first=true
  for(const index of [0,9,13,21]){
    await btn('chapter',index).click()
    const area=reader.locator('#draft')
    await area.fill(c.chapters[index].solution)
    await btn('run').click()
    if(first){
      const yes=w.locator('.monaco-dialog-box .monaco-button').filter({hasText:'运行代码'}).first()
      await yes.waitFor({timeout:10000});await yes.click();first=false
    }
    const result=reader.locator('#results')
    await result.filter({hasText:'组检查'}).waitFor()
    assert.match(await result.textContent(),new RegExp('通过 '+c.chapters[index].tests.length+' 组检查'))
    if(index===13)await shot('strek-rust-run')
    if(index===21){
      await btn('strekCode').click()
      const listing=w.locator('.monaco-editor .view-lines').filter({hasText:'PathCmd'}).last()
      await listing.waitFor()
      assert.match(await listing.innerText(),/PathCmd/)
      await shot('strek-original-side')
      console.log('只读原文件已打开至 PathCmd')
    }
    console.log('桌面实操通过',index+1)
  }
}
main().catch(async e=>{await shot('strek-desktop-error').catch(()=>{});console.error(e.message.slice(0,430));process.exitCode=1}).finally(stop)
