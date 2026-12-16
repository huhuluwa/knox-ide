const {chromium}=require('playwright')
const path=require('node:path'),{pathToFileURL}=require('node:url'),fs=require('node:fs'),assert=require('node:assert/strict')
const root=process.argv[2]||path.resolve(__dirname,'../extension/learn/bay/index.html')
const dir=process.env.NOX_SCREENSHOTS
if(dir)fs.mkdirSync(dir,{recursive:true})
const snap=async(page,name)=>dir&&page.screenshot({path:dir+'/'+name+'.png'})
const wait=ms=>new Promise(r=>setTimeout(r,ms))
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-webgl','--disable-background-timer-throttling','--disable-backgrounding-occluded-windows']})
 try{
 const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1})
 const errors=[]
 page.on('pageerror',e=>errors.push(String(e)))
 page.on('console',m=>{if(['error','warning'].includes(m.type()))console.log(m.type(),m.text().slice(0,220))})
 page.on('request',r=>{if(!r.url().startsWith('file:')) errors.push('非本机请求 '+r.url().slice(0,75))})
 await page.context().setOffline(true)
 await page.goto(pathToFileURL(root).href)
 await page.locator('#loading').waitFor({state:'hidden'})
 const mode=m=>page.locator('body[data-mode='+m+']').waitFor({timeout:7000})
 console.log('离线打开',await page.title())
 await snap(page,'home')
 await page.locator('#help').click();await page.locator('#guide').waitFor();await page.locator('#gotIt').click()
 await page.locator('#sound').click();await page.locator('#sound[aria-label="关闭声音"]').waitFor()
 await page.locator('#start').click();await mode('play')
 await page.keyboard.down('ArrowRight');await wait(315);await page.keyboard.up('ArrowRight')
 await page.keyboard.press('Space');await wait(210);await snap(page,'jump')
 await page.keyboard.press('p');await mode('pause')
 const a=await page.locator('#timer').textContent()
 await wait(410);assert.equal(await page.locator('#timer').textContent(),a)
 await snap(page,'pause')
 await page.locator('#resume').click();await mode('play');await wait(200)
 assert.notEqual(await page.locator('#timer').textContent(),a)
 await page.keyboard.press('r');await mode('countdown');await mode('play')
 console.log('操作、声音开关、转向、跳跃、暂停、继续与重新开始已执行')
 await page.locator('#gauge.charged').waitFor()
 await page.keyboard.press('Shift')
 await mode('failed')
 await snap(page,'failed')
 assert.match(await page.locator('#crashInfo').innerText(),/66 M/)
 assert.equal(await page.evaluate(()=>Object.keys(Bay.save.scores).length),0)
 await page.locator('#retry').click();await mode('play')
 console.log('冲刺撞栏失败，未保存成绩，已重试。')
 await page.evaluate(()=>{
   window.frametimes=[]
   const log=ms=>{if(document.body.dataset.mode==='play'){frametimes.push([ms,Bay.view.calls,Bay.view.triangles]);requestAnimationFrame(log)}}
   requestAnimationFrame(log)
 })
 const starters=[12,31,52,66,107,126,174,194,214,232,247]
 let jumps=0,prev=-1
 const start=Date.now()
 while(Date.now()-start<34000){
   const [now,mode,can]=await page.evaluate(()=>[Number(document.getElementById('bar').value),document.body.dataset.mode,document.getElementById('cue').textContent.includes('现在跳')])
   if(mode!=='play'){console.log('状态',mode);break}
   if(can&&now>prev+12){
     await wait(140)
     await page.keyboard.down('Space')
     await wait(jumps===1?260:35)
     await page.keyboard.up('Space');prev=now;jumps++
   }
   if(now>=starters[0]){const n=starters.shift();await snap(page,'s'+n)}
   await wait(21)
 }
 await mode('results')
 assert.equal(jumps,3)
 await snap(page,'finish')
 assert.ok(await page.locator('#medal').innerText());console.log((await page.locator('#results').innerText()).split('\n').join(' '))
 const bench=await page.evaluate(()=>{
   const diffs=frametimes.slice(1).map(([t],i)=>t-frametimes[i][0]).sort((a,b)=>a-b)
   const canvas=document.querySelector('#ocean'),gl=canvas.getContext('webgl2')
   return {gpu:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL||gl.RENDERER),canvas:[canvas.width,canvas.height],frames:diffs.length,computedFps:1000*diffs.length/(frametimes.at(-1)[0]-frametimes[0][0]),median:diffs[Math.floor(diffs.length*.5)],p95:diffs[Math.floor(diffs.length*.95)],max:diffs.at(-1),maxCalls:Math.max(...frametimes.map(f=>f[1])),maxTriangles:Math.max(...frametimes.map(f=>f[2])),merged:Art.joined}
 })
 console.log('帧间隔含截图操作',JSON.stringify(bench))
 if(dir)fs.writeFileSync(dir+'/run.json',JSON.stringify(bench,null,2))
 await page.locator('#back').click();await mode('home');await page.reload()
 await page.locator('#best').waitFor();console.log('重载',await page.locator('#best').textContent())
 assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
