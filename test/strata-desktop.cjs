// 测试专用。使用已校验的本机模型，在独立窗口启动与关闭服务。
const {launch,shot,enter,wait,stop}=require('./learn-desktop.cjs')
const assert=require('node:assert/strict')
const api=require('../extension/api'),{defaults}=require('../extension/strata')
;(async()=>{
 if(await fetch(defaults.endpoint+'/models',{signal:AbortSignal.timeout(1200)}).then(()=>true,()=>false))throw Error('需要从冷启动开始，请先关闭已有的 18089 服务。')
 const {btn,f}=await launch()
 if(!/35B-A3B/.test(await f.locator('#model').innerText())){
   await btn('pickSource').click()
   await f.locator('#options button').filter({hasText:'Strata · 千问4'}).first().click()
   await f.locator('#settings').waitFor({state:'hidden'})
 }
 console.log('预设',await f.locator('#model').innerText())
 assert.match(await f.locator('#model').innerText(),/35B-A3B/)
 await btn('connect').click();await f.locator('[data-route=local]').click()
 assert.equal(await f.locator('#modelId').inputValue(),defaults.modelId)
 assert.equal(await f.locator('#endpoint').inputValue(),defaults.endpoint)
 await shot('shipping-preset')
 const t=Date.now()
 await btn('strata').click()
 for(let i=0;i<130;i++){
   if(await f.locator('dialog').isHidden())break
   if(await btn('strata').isEnabled()&&i>0)break
   await wait(1000)
 }
 if(await f.locator('dialog').isVisible())throw Error(await f.locator('#feedback').innerText())
 console.log('从应用启动至连接 '+((Date.now()-t)/1000).toFixed(1)+' 秒')
 const server=await (await fetch(defaults.endpoint+'/models')).json()
 assert.ok(server.data.some(m=>m.id===defaults.modelId&&m.owned_by==='strata'))
 console.log('Strata',server.data[0].id,server.data[0].status.value,server.data[0].max_model_len)
 for(const level of ['none','low','high','xhigh']){
   await btn('pickEffort').click()
   const options=f.locator('#options button')
   assert.deepEqual(await options.evaluateAll(xs=>xs.map(x=>x.dataset.value)),['auto','none','low','high','xhigh'])
   await f.locator('#options button[data-value="'+level+'"]').click()
   await f.locator('#settings').waitFor({state:'hidden'})
   await btn('pickEffort').click();await btn('adjustSource').click()
   assert.equal(await f.locator('#effort').inputValue(),level)
   await btn('sample').click()
   await f.locator('#feedback').filter({hasText:/短测回复|未完成|错误|HTTP|失败|无法/}).waitFor({timeout:120000})
   const text=await f.locator('#feedback').innerText()
   assert.match(text,/短测回复/)
   assert.ok(text.includes('reasoning_effort = '+level))
   console.log('实测',level,text.match(/\d+ tokens/)?.[0])
   await shot('strata-'+level)
   await btn('close').click()
 }

 const l=await enter(btn)
 for(const [lang,line] of [['c',4],['python',1],['rust',2]]){
   await l.locator('[data-lang='+lang+']').click()
   await l.locator('#tutor').click()
   await l.locator('#ask').fill('我完全不会编程，第一行该改哪里？')
   await l.locator('#confirm').click()
   await l.locator('#status').filter({hasText:'本地讲解已返回'}).waitFor({timeout:120000})
   const answer=await l.locator('#reply').innerText()
   console.log(lang,answer.slice(0,290))
   assert.match(answer,/Knox/)
   if(!new RegExp('第 ?'+line+' ?行').test(answer))console.log('核对第'+line+'行')
   await shot('tutor-'+lang)
   await l.locator('#cancel').click()
   await l.locator('#home').click()
 }
 console.log('本机连接验证')
 const ok=await api.probe(api.config(defaults),'',AbortSignal.timeout(60000),console.log)
 assert.ok(ok)
 await l.locator('#back').click()
 await btn('connect').click();await f.locator('[data-route=local]').click()
 await btn('unload').waitFor()
 await btn('unload').click();await wait(3000)
 let active=false
 try{active=(await fetch(defaults.endpoint+'/models',{signal:AbortSignal.timeout(1000)})).ok}catch{}
 assert.equal(active,false)
 console.log('PASS · 关闭本地服务后不再监听端口')
})().catch(async e=>{console.error(e.message);await shot('ship-model-error').catch(()=>{});process.exitCode=1}).finally(stop)
