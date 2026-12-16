const {chromium}=require('playwright'),path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict')
const root=path.resolve(__dirname,'../extension/learn/bay')+'/'
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true})
 try{
 const p=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true})
 p.setDefaultTimeout(6000)
 const err=[]
 p.on('pageerror',e=>err.push(e.message));p.on('console',m=>{if(m.type()==='error')err.push(m.text())})
 await p.context().setOffline(true)
 await p.goto(pathToFileURL(root+'index.html').href)
 const snap=async(name)=>{await p.waitForTimeout(200);if(process.env.NOX_SCREENSHOTS)await p.screenshot({path:path.join(process.env.NOX_SCREENSHOTS,name)+'.png'})}
 const names=['skinny','phone','tablet','wide','short','smallDesk']
 for(const [i,[width,height]] of [[320,568],[390,844],[768,1024],[852,393],[667,375],[854,635]].entries()){
   await p.setViewportSize({width,height});await snap(names[i]+'-home')
   const layout=await p.evaluate(()=>({
     name:document.body.dataset.mode,controls:document.querySelector('#controls').offsetHeight,
     title:Math.round(document.querySelector('h1').getBoundingClientRect().top),bottom:Math.round(document.querySelector('#study').getBoundingClientRect().bottom),
     scroll:document.querySelector('#screen').scrollWidth
   }))
   assert.ok(layout.bottom<=height&&layout.title>=0&&layout.scroll<=width);console.log(width,'x',height,layout)
   await p.locator('#levels').tap()
   assert.equal(await p.locator('#stages button').count(),6)
   await snap(names[i]+'-atlas')
   await p.locator('#closeMap').tap()
   await p.locator('#study').tap()
   await p.locator('#chapters').selectOption('5')
   await snap(names[i]+'-lesson')
   await p.locator('#leave').tap()
 }
 await p.setViewportSize({width:390,height:844})
 await p.locator('#start').tap()
 await p.locator('body[data-mode=play]').waitFor()
 await snap('phone-run')
 await p.waitForSelector('#gauge.charged')
 await p.locator('button[data-key=ShiftLeft]').tap()
 await p.locator('button[data-key=Space]').tap()
 await snap('phone-jump')
 await p.locator('#pause').tap()
 await p.locator('#resume').tap()
 await p.setViewportSize({width:852,height:393})
 await snap('wide-run')
 await p.locator('#pause').tap()
 await snap('wide-pause')
 await p.locator('#home').tap()
 await p.locator('#help').tap()
 await snap('wide-help')
 await p.locator('#gotIt').tap()
 await p.locator('#current').tap()
 await p.locator('#stages [data-id="2"]').tap()
 await p.locator('#start').tap()
 await p.locator('#failed').waitFor({timeout:10000})
 await snap('wide-failed')
 await p.locator('#retry').tap()
 await p.locator('body[data-mode=play]').waitFor()
 console.log('触屏选择第二关，撞货箱后重试成功。')
 assert.deepEqual(err,[]);console.log('触控跳跃、冲刺、暂停、横竖切换均完成。')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
