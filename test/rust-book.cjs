// 在禁网的 Chrome 验证交付给学习者的读本、导出网页和自制关卡。
const {chromium}=require('playwright')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {course}=require('../extension/learn/lessons')
const {run}=require('../extension/learn/run')
const root=path.resolve(process.argv[2]||path.join(__dirname,'../examples/Rust'))
const href=rel=>pathToFileURL(path.join(root,rel)).href
const shots=process.env.NOX_SCREENSHOTS
const list=course('rust')
;(async()=>{
 const browser=await chromium.launch({headless:true,channel:'chrome'})
 try{
   const page=await browser.newPage({viewport:{width:1336,height:898},deviceScaleFactor:1})
   const errors=[]
   const snap=async name=>{
     if(shots){await page.waitForTimeout(140);await page.screenshot({path:path.join(shots,name+'.png')})}
   }
   const sameWidth=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   page.on('pageerror',e=>errors.push(e.message))
   page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,220))})
   page.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())})
   page.setDefaultTimeout(6200)
   await page.context().setOffline(true)
   const get=id=>page.locator('#'+id)
   await page.goto(href('index.html'))
   await snap('读本')
   assert.equal(await page.locator('nav a').count(),35)
   assert.ok(await page.locator('.hero img').evaluate(el=>el.naturalWidth>300))
   for(const [i,l] of list.entries()){
     await page.locator('nav a').nth(i).click()
     await get('title').filter({hasText:l.title}).waitFor()
     assert.equal(await get('starter').textContent(),l.starter.trimEnd())
     assert.equal(await get('solution').textContent(),l.solution.trimEnd())
     assert.equal(await get('snippet').textContent(),l.read[1])
     assert.equal(await get('answer').textContent(),l.read[2])
     assert.equal(await get('entryBox').isVisible(),!!l.entry)
     await sameWidth()
     if(l.id==='jumpLab'){
       await page.locator('#explanation summary').click()
       await snap('读本跳跃')
     }
     if(l.id==='finalBay')await snap('读本终章')
   }
   console.log('35 课与课堂中的示例、题目初稿、运行入口和参考解法同步。')
   await page.setViewportSize({width:358,height:746})
   await get('pick').selectOption('hello')
   await get('title').filter({hasText:list[0].title}).waitFor();await snap('窄屏读本')
   for(const l of list){
     await get('pick').selectOption(l.id)
     await get('title').filter({hasText:l.title}).waitFor()
     await sameWidth()
   }
   await page.setViewportSize({width:1280,height:800})
   for(const l of list.filter(l=>l.app||l.project||l.final)){
     await page.goto(href('index.html')+'#'+l.id)
     await get('title').filter({hasText:l.title}).waitFor()
     const code=fs.readFileSync(path.join(root,await get('sourceLink').getAttribute('href')),'utf8')
     assert.equal(code,l.solution+(l.entry||''))
     const result=await run('rust',{...l,entry:''},code)
     assert.equal(result.passed,true,l.id+' '+result.summary)
     await get('open').click()
     if(l.app){
       const slider=page.locator('input[type=range]')
       const data=()=>page.locator('.mini canvas').evaluate(el=>el.toDataURL())
       await slider.press('Home')
       const a=await data()
       const before=await page.locator('.mini strong').innerText()
       await slider.press('End')
       assert.notEqual(await data(),a)
       if(l.id==='jumpLab'){
         assert.equal(await page.locator('.mini strong').innerText(),before,'落地时高度回到起点')
         await slider.fill('106')
         assert.equal(await page.locator('.mini strong').innerText(),'0.000 m')
         assert.match(await page.locator('.mini div span').innerText(),/1\.209 m/)
         await slider.fill('68')
       }
       const after=await page.locator('.mini strong').innerText()
       assert.notEqual(before,after,l.id)
       if(l.id==='jumpLab'){
         assert.equal(after,'2.266 m')
         await slider.fill('96')
       }
       if(l.id==='gates')await slider.fill('90')
       await snap('独立'+l.app)
       if(l.id==='speedometer')assert.equal(after,'129.6 km/h')
       await page.setViewportSize({width:320,height:612})
       await sameWidth()
       await page.setViewportSize({width:1280,height:800})
       console.log(l.app,'真实编译，移动滑块后画布和数值都改变。')
     }
     if(l.project){
       assert.equal(await page.evaluate(()=>points.length),result.points.length)
       await page.locator('canvas').focus()
       await page.keyboard.press('ArrowLeft')
       await snap(l.project)
       console.log(l.project,result.points.length,'个点')
     }
     if(l.final){
       await get('loading').waitFor({state:'hidden'})
       await get('current').filter({hasText:'320'}).waitFor()
       assert.equal(await page.evaluate(()=>MyBay),result.route)
       await get('levels').click()
       assert.equal(await page.locator('#stages button').count(),7)
       assert.equal(await page.evaluate(()=>{const ids=[...document.querySelectorAll('[id]')].map(el=>el.id);return ids.length-new Set(ids).size}),0)
       await page.locator('#workshop summary').click()
       await get('courseText').fill('BAY 340 20 5')
       await get('importCourse').click()
       assert.match(await get('importNote').textContent(),/JUMP/)
       await get('originalCourse').click()
       assert.equal(await get('courseText').inputValue(),result.route)
       const night=result.route.replace('320 18 3','340 20 5')
       await get('courseText').fill(night)
       await snap('导入航线')
       await get('importCourse').click()
       await get('current').filter({hasText:'340'}).waitFor()
       assert.equal(await page.evaluate(()=>Bay.save.workshop),night)
       await snap('试跑夜航')
       await page.reload()
       await get('current').filter({hasText:'340'}).waitFor()
       await get('levels').click();await page.locator('#workshop summary').click()
       await get('originalCourse').click();await get('importCourse').click()
       await get('current').filter({hasText:'320'}).waitFor()
       await get('start').click()
       await get('failed').waitFor({timeout:11500})
       await get('retry').click()
       await page.locator('body[data-mode=play]').waitFor()
       console.log('我的海湾，拒绝不完整输入，导入 340 米夜航，刷新保留，恢复 320 米原稿。碰撞、失败和快速重试均通过。')
     }
   }
   assert.deepEqual(errors,[])
   console.log('九份 Rust 程序全部重新编译并验证，无外联或网页错误。')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
