'use strict'
// Exercise the installed app. All generation requests go to this loopback fixture.
const {launch,shot,stop}=require('./learn-desktop.cjs')
const http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const assert=require('node:assert/strict'),{randomUUID}=require('node:crypto')
const folder=fs.mkdtempSync(path.join(os.tmpdir(),'Knox-switch-'))
const markers=[randomUUID(),randomUUID(),randomUUID()],rows=[]
const ids=['gpt-6.3-astra','gpt-5.4-mini','local-beta','claude-opus-4-6','claude-sonnet-4-6']
let rejectList=false
const server=http.createServer(async(req,res)=>{
  let text=''
  for await(const part of req)text+=part
  const body=text?JSON.parse(text):{}
  const k=markers.findIndex(k=>req.headers.authorization==='Bearer '+k||req.headers['x-api-key']===k)
  const {model,reasoning,reasoning_effort,output_config}=body
  const level=reasoning?.effort||reasoning_effort||output_config?.effort
  rows.push({k,url:req.url,model,level,body})
  const reply=o=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(o))}
  if(req.method==='GET'){
    if(rejectList){res.statusCode=404;return reply({error:{message:'models unavailable'}})}
    return reply({data:ids.map(id=>({id}))})
  }
  if(req.url==='/v1/responses')return reply({model,reasoning,status:'completed',output:[{content:[{type:'output_text',text:'OK'}]}],usage:{total_tokens:12}})
  if(req.url==='/v1/messages')return reply({model,stop_reason:'end_turn',content:[{type:'text',text:'OK'}]})
  reply({model:'fallback',reasoning_effort:'low',choices:[{message:{role:'assistant',content:'OK'}}]})
})
async function main(){
  await new Promise(r=>server.listen(0,'127.0.0.1',r))
  const endpoint='http://127.0.0.1:'+server.address().port+'/v1'
  const {w,f,btn}=await launch(folder)
  const id=x=>f.locator('#'+x),click=act=>btn(act).click(),option=value=>id('options').locator('button[data-value="'+value+'"]')
  const hidden=async()=>{
    await id('settings').waitFor({state:'hidden'})
    if(await id('notice').isVisible())await click('dismiss')
  }
  const quick=async(act,value)=>{
    await click(act);await option(value).click();await hidden()
  }
  const add=async(key,protocol,model,effort)=>{
    await click('connect');await click('addApi')
    await id('provider').fill('演练 '+key)
    await id('protocol').selectOption(protocol);await id('endpoint').fill(endpoint)
    await id('modelId').fill(model);await id('key').fill(markers[key])
    await id('effort').selectOption(effort)
    await click('save');await hidden()
  }
  const send=async(k,url,model,level,status)=>{
    await id('permission').selectOption('read')
    await id('draft').fill('本机核对 '+k)
    const start=rows.length
    await click('send')
    const dialog=w.locator('.monaco-dialog-box')
    await dialog.filter({hasText:endpoint}).waitFor()
    await dialog.getByText('发送任务',{exact:true}).click()
    await id('prompt').filter({hasText:'本机核对 '+k}).waitFor()
    await id('receipt').filter({hasText:model}).waitFor()
    await id('stop').waitFor({state:'hidden'})
    assert.equal(await id('receipt').getAttribute('data-status'),status)
    assert.equal(rows.length,start+1)
    const x=rows.at(-1)
    assert.deepEqual([x.k,x.url,x.model,x.level],[k,'/v1/'+url,model,level])
    assert.equal(await id('answer').innerText(),'OK')
    await id('receipt').locator('summary').click()
    await shot('request-'+status)
    console.log('真实应用 → 本机回环',x.url,model,level,status)
  }
  await add(0,'responses',ids[0],'max')
  await id('draft').fill('保留草稿')
  await click('pickModel');await click('reload')
  await option(ids[1]).waitFor()
  await id('findModel').fill('mini')
  await option(ids[1]).click();await hidden()
  assert.equal(await id('intensity').innerText(),'默认强度')
  await quick('pickEffort','high')
  assert.equal(await id('draft').inputValue(),'保留草稿')
  await click('pickEffort');await click('adjustSource')
  assert.equal(await id('effort').inputValue(),'high')
  assert.equal(await id('key').inputValue(),'')
  await click('sample')
  await id('feedback').filter({hasText:'短测回复'}).waitFor()
  assert.match(await id('feedback').innerText(),/OK · 12 tokens/)
  await shot('sample-loopback')
  assert.equal(rows.length,2)
  assert.deepEqual(rows.map(x=>x.k),[0,0])
  const sample=rows.at(-1).body
  assert.equal(sample.max_output_tokens,128);assert.equal(sample.tools,undefined)
  assert.equal(sample.input.length,1);assert.equal(sample.reasoning.effort,'high')
  assert.ok(!JSON.stringify(sample).includes('保留草稿'))
  await click('close')
  await send(0,'responses',ids[1],'high','match')
  await add(1,'chat',ids[2],'low')
  await click('pickModel');rejectList=true;await click('reload')
  await id('feedback').filter({hasText:'404'}).waitFor()
  await id('findModel').fill('custom/alt');await id('findModel').press('Enter');await hidden();rejectList=false
  await quick('pickEffort','medium')
  await send(1,'chat/completions','custom/alt','medium','mismatch')
  await add(2,'messages',ids[3],'low')
  await click('pickModel');await click('reload');await option(ids[4]).click();await hidden()
  await quick('pickEffort','max')
  await send(2,'messages',ids[4],'max','unknown')
  await click('pickSource')
  await id('options').locator('button').filter({hasText:'演练 0'}).click()
  await hidden()
  assert.equal(await id('model').innerText(),ids[1])
  assert.equal(await id('intensity').innerText(),'High')
  assert.deepEqual(rows.map(x=>x.k),[0,0,0,1,1,2,2])
  const content=await f.locator('body').textContent()
  assert.ok(markers.every(x=>!content.includes(x)))
  console.log('PASS · 三种接口、三份凭据、快速切换、草稿、短测与回执，列表失败可手填，未向外部模型发送内容')
}
main().catch(async e=>{
  console.error(e.message.slice(0,550));process.exitCode=1
  await shot('switch-failure').catch(()=>{})
}).finally(async()=>{await stop();server.close();fs.rmSync(folder,{recursive:true,force:true})})

