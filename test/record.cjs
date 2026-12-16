// Real desktop capture. Uses only an isolated example and a loopback inference server.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {execFileSync}=require('node:child_process')
const {_electron:electron}=require('playwright')
const assert=require('node:assert/strict')
const base=path.resolve(__dirname,'..'),{APP,FFMPEG}=process.env
const scenario=process.argv[2]||'review'
assert.ok(['review','first','reduced'].includes(scenario))
assert.ok(APP&&FFMPEG,'请先设置 APP 和 FFMPEG')
const root=fs.mkdtempSync(path.join(os.tmpdir(),'砺石 测试 '))
const dir=path.join(root,'专注计时器'),profile=path.join(root,'profile')
fs.mkdirSync(dir)
fs.mkdirSync(path.join(profile,'User'),{recursive:true})
fs.writeFileSync(path.join(profile,'User','settings.json'),JSON.stringify({'editor.accessibilitySupport':'off','window.dialogStyle':'custom','workbench.startupEditor':'none','workbench.reduceMotion':scenario==='reduced'?'on':'auto'}))
const file=path.join(dir,'index.html'),source=fs.readFileSync(path.join(base,'examples/专注计时器/index.html'),'utf8')
if(scenario==='review')fs.writeFileSync(file,source)
const wait=ms=>new Promise(r=>setTimeout(r,ms))
;(async()=>{
 const app=await electron.launch({executablePath:APP+'/Contents/MacOS/Knox',args:['--user-data-dir='+profile,'--extensions-dir='+root+'/ext','--disable-workspace-trust','--skip-release-notes','--disable-updates',dir]})
 const w=await app.firstWindow()
 let capture=true,frames=[],movie
 try{
   w.setDefaultTimeout(9000)
   await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().filter(x=>x.isVisible()).forEach(x=>x.setSize(1280,800)))
   if(scenario==='reduced')await w.emulateMedia({reducedMotion:'reduce'})
   const f=w.frameLocator('iframe.webview').first().frameLocator('iframe#active-frame')
   const click=async act=>{await f.locator('[data-act='+act+']').first().press('Enter');await wait(400)}
   const tab=async name=>{await f.locator('[data-tab='+name+']').press('Enter');await wait(850)}
   await f.locator('#draft').waitFor()
   await click('home')
   await wait(650)
   movie=(async()=>{
     while(capture){
       const file=frames.length+'.jpg',time=Date.now()
       await w.screenshot({type:'jpeg',quality:86,scale:'css',path:path.join(root,file),timeout:5000})
       frames.push({file,time})
       await wait(Math.max(5,110-(Date.now()-time)))
     }
   })()
   await wait(700)
   if(scenario==='review')await f.locator('#draft').fill('把默认专注改成 30 分钟，其他不动')
   else await click('example')
   await wait(500)
   await click('connect')
   await wait(500)
   await f.locator('[data-route=local]').press('Enter')
   await f.locator('#endpoint').fill('http://127.0.0.1:18089/v1')
   await click('models')
   await f.locator('#models option[value="qwen4-35b-a3b-abliterated"]').waitFor({state:'attached'})
   assert.equal(await f.locator('#endpoint').inputValue(),'http://127.0.0.1:18089/v1')
   assert.equal(await f.locator('#modelId').inputValue(),'qwen4-35b-a3b-abliterated')
   if(scenario==='reduced'){
     await click('back');await click('close');await click('solo');await click('home')
     assert.equal(await f.locator('.wave g').evaluate(e=>getComputedStyle(e).animationName),'none')
     console.log('减少动态效果，动效禁用')
   }else{
     await click('save');await click('dismiss');await wait(400)
     assert.match(await f.locator('#model').innerText(),/35B-A3B/i)
     await click('send')
     for(let i=0;i<400;i++){
       if(await f.locator('#approval').isVisible()){
         const msg=await f.locator('#impact').innerText()
         await click(/"node" "--check" "index.js"$/.test(msg)?'approve':'deny')
       }
       if(await f.locator('#stop').isHidden())break
       await wait(400)
     }
     await wait(1500)
     const meta=await f.locator('#meta').innerText()
     console.log(meta)
     assert.ok(fs.existsSync(file))
     assert.ok(await f.locator('#preview iframe').isVisible())
     if(process.env.NOX_SCREENSHOTS)await w.screenshot({path:path.join(process.env.NOX_SCREENSHOTS,scenario+'-preview.png')})
     const preview=f.frameLocator('#preview iframe')
     if(scenario==='review'){
       assert.equal(await preview.locator('#timer').innerText(),'30:00')
       console.log('预览显示 30:00')
       await preview.getByRole('button',{name:'开始'}).press('Enter')
       await wait(1600)
       await preview.getByRole('button',{name:'暂停'}).press('Enter')
       await wait(700)
       await click('ide');await wait(1700)
       if(process.env.NOX_SCREENSHOTS)await w.screenshot({path:path.join(process.env.NOX_SCREENSHOTS,'editor.png')})
       await click('solo');await wait(1000)
       await tab('changes')
       await wait(700)
       if(process.env.NOX_SCREENSHOTS)await w.screenshot({path:path.join(process.env.NOX_SCREENSHOTS,'review-changes.png')})
       if(await f.getByText('拒绝此处',{exact:true}).count()===2&&fs.readFileSync(file,'utf8').includes('const FOCUS = 30')){
         await f.getByText('拒绝此处',{exact:true}).last().press('Enter')
         await wait(700)
       }
       assert.ok(await f.locator('[data-act=undo]').isEnabled())
       await click('undo')
       await wait(550);await w.getByText('撤销本轮',{exact:true}).last().click()
       await wait(850);await tab('preview')
       assert.equal(await preview.locator('#timer').innerText(),'25:00')
       assert.equal(fs.readFileSync(file,'utf8')===source,true)
       console.log('IDE/ SOLO 切换，撤销后 25:00，文件与初始基线一致')
     }else{
       await tab('changes');await tab('tests');await tab('preview')
       if(process.env.NOX_GENERATED)fs.cpSync(dir,process.env.NOX_GENERATED,{recursive:true,force:false,errorOnExist:true})
       console.log('原文任务已生成与预览，计时交互另做实测')
     }
   }
   await wait(1200)
   capture=false;await movie
   fs.writeFileSync(path.join(root,'frames.txt'),frames.map(({file,time},i)=>'file '+file+'\nduration '+((frames[i+1]?.time||time+250)-time)/1000).join('\n'))
   execFileSync(FFMPEG,['-loglevel','error','-y','-f','concat','-safe','0','-i','frames.txt','-vf','fps=12,format=yuv420p','-codec:v','libx264','-crf','19','-movflags','+faststart',path.join(base,'evidence',scenario+'.mp4')],{cwd:root})
   console.log('已录制',frames.length,'帧')
 }catch(e){console.error(e.message.slice(0,450));await w.screenshot({path:path.join(root,'error.png')});console.error(root);process.exitCode=1}
 finally{capture=false;await movie?.catch(()=>{});await app.close();if(!process.exitCode)fs.rmSync(root,{recursive:true,force:true})}
})()
