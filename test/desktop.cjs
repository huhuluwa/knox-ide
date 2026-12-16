// Local desktop integration. The fixture deliberately supplies scripted model responses.
const { _electron:electron }=require('playwright')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http'),assert=require('node:assert/strict')
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'Knox-UI-'))
const folder=path.join(tmp,'砺石 测试'),profile=path.join(tmp,'profile')
const evidence=path.resolve(__dirname,'../evidence')
fs.mkdirSync(folder)
fs.mkdirSync(path.join(profile,'User'),{recursive:true})
fs.writeFileSync(path.join(folder,'demo.js'),'console.log("本机测试通过")\n')
fs.writeFileSync(path.join(profile,'User/settings.json'),JSON.stringify({'editor.accessibilitySupport':'off','window.dialogStyle':'custom','workbench.startupEditor':'none'}))
const marker='NXtest-'+require('node:crypto').randomUUID()
let app,w,f,calls=0,promptCount=0,authenticated=0
function checkDisk(){
  let files=0
  for(const name of fs.readdirSync(profile,{recursive:true})){
    if(!/^(User|logs)\//.test(name))continue
    const file=path.join(profile,name)
    if(!fs.statSync(file).isFile())continue
    const data=fs.readFileSync(file)
    for(const enc of ['utf8','utf16le'])assert.ok(!data.includes(Buffer.from(marker,enc)),name)
    files++
  }
  assert.ok(files>0)
  console.log('T15 扫描独立配置、历史与日志，未发现明文标记 ·',files,'个文件')
}
const wait=ms=>new Promise(r=>setTimeout(r,ms))
const server=http.createServer(async(req,res)=>{
  let s=''
  for await(const chunk of req)s+=chunk
  calls++
  if(req.headers.authorization==='Bearer '+marker)authenticated++
  const data=JSON.parse(s)
  const last=data.messages.at(-1)
  let message={role:'assistant',content:'模拟接口已收到结果 '+marker}
  if(last.role==='user'){
    promptCount++
    if(last.content.includes('请求断开'))return
    message={role:'assistant',content:null,tool_calls:[{id:'tool-'+calls,type:'function',function:{name:'run',arguments:JSON.stringify({program:'node',args:['demo.js']})}}]}
  }
  res.writeHead(200,{'content-type':'application/json'})
  res.end(JSON.stringify({choices:[{message,finish_reason:'stop'}]}))
})
const btn=n=>f.locator('[data-act='+n+']').first()
const click=n=>btn(n).click()
async function launch(){
  app=await electron.launch({executablePath:process.env.APP+'/Contents/MacOS/Knox',
    args:['--user-data-dir='+profile,'--extensions-dir='+tmp+'/ext','--disable-updates','--skip-release-notes',folder],timeout:30000})
  w=await app.firstWindow()
  w.setDefaultTimeout(9000)
  await w.locator('.monaco-workbench').waitFor()
  await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().filter(x=>x.isVisible()).forEach(x=>x.setSize(1280,800)))
  await wait(2100)
  const manage=w.getByText('管理',{exact:true}).first()
  if(await manage.isVisible()){
    await manage.click()
    await w.getByText('信任',{exact:true}).first().click()
    await wait(1000)
    const close=w.locator('[aria-label="关闭"],.codicon-close').filter({visible:true})
    if(await w.getByText('你信任此文件夹',{exact:true}).isVisible()){
      const title=w.getByText('工作区信任',{exact:true}).first()
      const local=title.locator('xpath=../../..').locator('.codicon-close')
      if(await local.count())await local.last().click()
      else {console.log('Close buttons',await close.evaluateAll(nodes=>nodes.map(n=>n.parentNode.className)));await w.keyboard.press('Meta+w')}
    }
    await wait(450)
  }
  f=w.frameLocator('iframe.webview').first().frameLocator('iframe#active-frame')
  await f.locator('body').waitFor()
}
async function submit(value){
  await f.locator('#draft').fill(value)
  await click('send')
  await f.locator('#approval').waitFor()
}
async function done(){await f.locator('#stop').waitFor({state:'hidden'})}
;(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r))
  try{
    await launch()
    await click('home')
    await wait(800)
    if((await f.locator('#sourceName').innerText()).includes('Strata')){
      await click('connect');await click('forget')
      await f.locator('#existing').waitFor({state:'hidden'})
      await click('close')
    }
    const draft=f.locator('#draft')
    const value='中文输入，🪕\nconst x = "混合 路径"'
    await draft.fill(value)
    await draft.dispatchEvent('compositionstart')
    await draft.press('Enter')
    await draft.dispatchEvent('compositionend')
    assert.equal(await f.locator('dialog').isVisible(),false)
    const confirm=w.locator('.monaco-dialog-box').filter({hasText:'向所选工具发送本次任务'})
    assert.equal(await confirm.isVisible(),false)
    // A device profile can be present even in a new test window. Never send to it.
    const prompt=(await f.locator('#sourceName').innerText()).includes('我的 GPT')?confirm:f.locator('dialog')
    await draft.fill(value)
    await draft.press('Enter')
    await prompt.waitFor()
    await w.keyboard.press('Escape')
    await prompt.waitFor({state:'hidden'})
    assert.equal(await draft.inputValue(),value)
    console.log('T02/T03 组合事件未误发，多行草稿保留')
    await click('connect')
    await f.locator('[data-route=local]').click()
    await f.locator('#endpoint').fill('http://127.0.0.1:'+server.address().port+'/v1')
    await f.locator('#modelId').fill('fixture-模拟接口')
    await f.locator('#key').fill(marker)
    await click('save')
    await f.locator('dialog').waitFor({state:'hidden'})
    await click('dismiss')
    assert.equal(calls,0)
    await submit('模拟审批 · 拒绝')
    await draft.fill('切换时保留草稿')
    for(const m of ['ide','solo','ide','solo']){
      await click(m);await wait(780)
      assert.equal(await draft.inputValue(),'切换时保留草稿')
      assert.ok(await f.locator('#approval').isVisible())
    }
    assert.equal(calls,1)
    await click('deny');await done()
    assert.equal(await f.locator('#tests details').count(),0)
    assert.match(await f.locator('#meta').innerText(),/有拒绝项/)
    console.log('T11 连续切换 4 次，仅请求一次；拒绝没有执行')
    await submit('模拟审批 · 允许')
    await click('approve');await done()
    assert.equal(await f.locator('#tests details').count(),1)
    assert.match(await f.locator('#tests').textContent(),/本机测试通过/)
    console.log('T11 只运行一次，捕获真实 node 输出')
    await draft.fill('请求断开')
    await click('send')
    await f.locator('#stop').waitFor()
    await wait(450)
    await click('stop');await done()
    assert.match(await f.locator('#meta').innerText(),/已停止/)
    console.log('T12 等待接口时停止')
    await submit('模拟审批 · 重启')
    assert.equal(authenticated,calls)
    assert.ok(!(await f.locator('body').innerText()).includes(marker))
    const count=calls
    await app.close()
    checkDisk()
    await launch()
    await wait(900)
    assert.equal(calls,count)
    assert.equal(await f.locator('#approval').isVisible(),false)
    const status=await f.locator('#meta').innerText()
    assert.match(status,/失联|已停止/)
    console.log('T12 等待审批重启，未重放，状态',status,'总请求',calls,'任务数',promptCount)
    assert.match(await f.locator('#channel').innerText(),/重填密钥/)
    console.log('T15 Mac 重开提示重填，未自动发出请求')
    await click('clear')
    await w.getByText('清除',{exact:true}).last().click()
    await wait(500)
    assert.equal(await f.locator('#tasks button').count(),0)
    assert.ok(fs.existsSync(path.join(folder,'demo.js')))
    console.log('T15 清除历史保留项目 · PASS')
  }catch(e){
    console.error(e.message.slice(0,600))
    if(w&&!w.isClosed())await w.screenshot({path:tmp+'/failure.png'})
    console.error('失败现场',tmp)
    process.exitCode=1
  }finally{
    if(app)await app.close().catch(()=>{})
    server.closeAllConnections();server.close()
    if(!process.exitCode)fs.rmSync(tmp,{recursive:true,force:true})
  }
})()
