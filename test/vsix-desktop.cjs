'use strict'
// Exercise the command palette in an isolated profile using the pinned test fixture.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict')
const {createHash}=require('node:crypto'),{execFileSync}=require('node:child_process')
const {_electron}=require('playwright')
const base=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'nox-vsix-')))
const env={...process.env,HOME:base},ext=path.join(base,'extensions'),user=path.join(base,'profile')
const args=['--user-data-dir='+user,'--extensions-dir='+ext]
const bin=process.env.APP+'/Contents'
const cli=(...cmd)=>execFileSync(bin+'/Resources/app/bin/knox',[...args,...cmd],{env,encoding:'utf8'})
let app,w
const shot=async name=>{if(w&&env.NOX_SCREENSHOTS)await w.screenshot({path:path.join(env.NOX_SCREENSHOTS,name+'.png')})}
async function main(){
  const vsix=path.resolve(env.ICON_VSIX)
  assert.equal(createHash('sha256').update(fs.readFileSync(vsix)).digest('hex'),'80dde1f393b9be78f372eab9056ade2333c675dee3f48d43d1dbd081236a97d2')
  fs.mkdirSync(user+'/User',{recursive:true})
  fs.writeFileSync(user+'/User/settings.json',JSON.stringify({'editor.accessibilitySupport':'off','window.dialogStyle':'custom','files.simpleDialog.enable':true,'extensions.autoUpdate':false,'extensions.autoCheckUpdates':false}))
  app=await _electron.launch({executablePath:bin+'/MacOS/Knox',env,args:[...args,'--disable-updates','--skip-release-notes']})
  w=await app.firstWindow()
  w.setDefaultTimeout(12000)
  const panel=w.frameLocator('iframe.webview').first().frameLocator('iframe#active-frame')
  await panel.locator('#extensions').waitFor()
  const input=w.locator('.quick-input-widget input:visible').first()
  await w.keyboard.press('F1')
  await input.fill('>砺石 VSIX')
  const result=w.locator('.quick-input-widget .monaco-list-row').filter({hasText:/砺石.*VSIX/}).first()
  await result.waitFor()
  await shot('vsix-command')
  await result.click()
  await w.waitForTimeout(850)
  await input.fill(vsix)
  await w.waitForTimeout(660)
  await input.press('Enter')
  await w.waitForTimeout(600)
  if(await input.isVisible())await input.press('Enter')
  for(let i=0;i<55;i++){
    await w.waitForTimeout(320)
    if(fs.existsSync(ext+'/pkief.material-icon-theme-5.41.0/package.json'))break
    const modal=w.locator('.monaco-dialog-box:visible').first()
    if(await modal.isVisible()){
      const content=await modal.innerText()
      if(!/PKief|Material Icon Theme/i.test(content))throw Error('未预期的对话框 '+content.slice(0,140))
      await modal.locator('.monaco-button').filter({hasText:/信任并安装|^安装$|Trust Publisher & Install|^Install$/i}).first().click()
    }
  }
  assert.equal(JSON.parse(fs.readFileSync(ext+'/pkief.material-icon-theme-5.41.0/package.json')).version,'5.41.0')
  await panel.locator('#extensions').click()
  await w.locator('.extensions-viewlet').waitFor()
  await w.waitForTimeout(1400)
  await shot('vsix-installed')
  console.log('F1 → 砺石：从 VSIX 安装扩展 → 本机文件 → 已打开扩展视图')
  await app.close();app=undefined
  assert.match(cli('--list-extensions','--show-versions'),/pkief\.material-icon-theme@5\.41\.0/i)
  cli('--uninstall-extension','pkief.material-icon-theme')
  assert.doesNotMatch(cli('--list-extensions','--show-versions'),/pkief\.material-icon-theme/i)
  console.log('安装清单核对通过，已从临时配置卸载 Material Icon Theme 5.41.0。')
}
main().catch(async e=>{console.error(e.message);await shot('vsix-failure').catch(()=>{});process.exitCode=1}).finally(async()=>{
  await app?.close().catch(()=>{})
  fs.rmSync(base,{recursive:true,force:true})
})
