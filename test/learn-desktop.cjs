// 在隔离的 Mac 用户配置下运行本仓库自带的练习。
const { _electron:electron }=require('playwright')
const fs=require('fs'),os=require('os'),path=require('path'),assert=require('node:assert/strict')
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'Nox-Study-'))
const profile=path.join(tmp,'profile')
fs.mkdirSync(profile+'/User',{recursive:true})
fs.writeFileSync(profile+'/User/settings.json',JSON.stringify({'editor.accessibilitySupport':'off','window.dialogStyle':'custom','files.simpleDialog.enable':true,'workbench.startupEditor':'none','workbench.colorTheme':process.env.THEME||'Default Dark Modern','window.restoreWindows':'none'}))
const wait=t=>new Promise(r=>setTimeout(r,t))
let app,w
const shot=async name=>{await wait(300);if(process.env.NOX_SCREENSHOTS)await w.screenshot({path:path.join(process.env.NOX_SCREENSHOTS,name+'.png')})}
const size=async(width,height)=>app.evaluate(({BrowserWindow},[x,y])=>BrowserWindow.getAllWindows().filter(b=>b.isVisible()).forEach(b=>b.setSize(x,y)),[width,height])
async function launch(workspace){
 app=await electron.launch({executablePath:process.env.APP+'/Contents/MacOS/Knox',args:['--user-data-dir='+profile,'--extensions-dir='+tmp+'/ext','--disable-updates','--skip-release-notes',...(workspace?['--disable-workspace-trust',workspace]:[])],timeout:30000})
 w=await app.firstWindow()
 w.setDefaultTimeout(14000)
 await w.locator('.monaco-workbench').waitFor()
 await size(1320,856)
 await wait(1300)
 const f=w.frameLocator('iframe.webview').first().frameLocator('iframe#active-frame')
 const btn=n=>f.locator('[data-act='+n+']').first()
 await btn('learn').waitFor()
 return {w,f,btn,app}
}
async function enter(btn){
 await btn('learn').click()
 await wait(1000)
 const l=w.frameLocator('iframe.webview').last().frameLocator('iframe#active-frame')
 await l.locator('[data-lang=python]').waitFor()
 return l
}
async function stop(){await app?.close().catch(()=>{});await wait(350)}
async function classroom(){
 const {btn,f}=await launch()
 await shot('home')
 await btn('connect').click()
 await f.locator('[data-route=local]').click()
 await shot('strata')
 await w.keyboard.press('Escape')
 const l=await enter(btn)
 await shot('cards')
 const click=id=>l.locator('#'+id).click()
 const lesson=id=>l.locator('[data-lesson='+id+']').click()
 const accept=async()=>{
   const yes=w.locator('.monaco-dialog-box .monaco-button').filter({hasText:'运行代码'}).first()
   await yes.waitFor({timeout:8500})
   await yes.click()
 }
 for(const lang of ['c','python','rust']){
   await l.locator('[data-lang='+lang+']').click()
   await l.locator('#source').waitFor()
   await wait(350)
   console.log(lang,await l.locator('#engine').getAttribute('title'))
   if(lang==='c'){
     await shot('start')
     await click('run');await wait(700)
     await shot('confirm')
     await accept()
     await l.locator('#summary.fail').waitFor()
     console.log('wrong',await l.locator('#summary').innerText())
   }
   await click('solution');await click('confirm')
   await click('run')
   if(lang!=='c')await accept()
   await l.locator('#summary.ok').waitFor()
   console.log('pass',await l.locator('#report').innerText())
   await click('next')
   await l.locator('[data-lesson=size][aria-current]').waitFor()
   await l.locator('#source').fill('sample '+lang)
   await click('home');await l.locator('#landing').waitFor()
   await l.locator('[data-lang='+lang+']').click()
   await l.locator('[data-lesson=size][aria-current]').waitFor()
   assert.equal(await l.locator('#source').inputValue(),'sample '+lang)
   const project={c:'ring',python:'wave',rust:'sphere'}[lang]
   await lesson(project);await l.locator('[data-lesson='+project+'][aria-current]').waitFor()
   await click('solution');await click('confirm')
   await click('run')
   await l.locator('#export').waitFor()
   if(lang==='c'){
     await click('walk')
     for(let i=1;i<=4;i++){
       assert.ok((await l.locator('#detailTitle').innerText()).startsWith(i+' / 4'))
       if(i<4)await click('confirm')
     }
     await click('cancel')
     console.log('网页拆解四个步骤可见')
   }
   await shot(lang)
   console.log('project',await l.locator('#summary').innerText())
   if(lang==='python'){
     await size(900,730);await shot('small')
     await size(650,720);await shot('compact')
     await size(1320,856)
   }
   await click('home');await l.locator('#landing').waitFor()
 }
 await shot('progress')
 await stop()
 const again=await launch()
 const panel=await enter(again.btn)
 for(const lang of ['c','python','rust']){
   const button=panel.locator('[data-lang='+lang+']')
   await button.waitFor()
   assert.match(await button.innerText(),lang==='rust'?/2 \/ 35/:/2 \/ 19/)
   await button.click()
   await panel.locator('#export').waitFor({state:'hidden'})
   const project={c:'ring',python:'wave',rust:'sphere'}[lang]
   await panel.locator('[data-lesson='+project+'][aria-current]').waitFor()
   assert.equal(await panel.locator('#source').inputValue(),require('../extension/learn/lessons').course(lang).find(l=>l.id===project).solution)
   await panel.locator('#home').click()
 }
 console.log('通过 · 三门课均能恢复上次课、完成数和草稿，重启后不会自动运行或导出')
}
if(require.main===module)classroom().catch(async e=>{console.log(e.message);if(w)await shot('failure');process.exitCode=1}).finally(stop)
module.exports={launch,shot,enter,wait,stop}
