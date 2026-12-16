// Runs a separate installation profile and a throwaway Git fixture, never a user project.
const {_electron}=require('playwright')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process')
const {createHash}=require('node:crypto')
const dir=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'Knox-native-')))
const root=path.join(dir,'砺石 原生工程'),app=process.env.APP
const env={...process.env,HOME:dir,GIT_CONFIG_COUNT:'0',NOX_NODE:process.execPath}
const args=['--user-data-dir='+dir+'/user','--extensions-dir='+dir+'/ext']
const cli=(...cmd)=>execFileSync(app+'/Contents/Resources/app/bin/knox',[...args,...cmd],{env,encoding:'utf8'})
;(async()=>{
  fs.mkdirSync(root)
  fs.writeFileSync(root+'/fixture.knox-test','')
  fs.writeFileSync(root+'/中文测试.js','const n=12\nconsole.log("结果",n)\n')
  execFileSync('git',['init','-q',root],{env})
  const vsix=process.env.ICON_VSIX
  if(vsix){
    assert.equal(createHash('sha256').update(fs.readFileSync(vsix)).digest('hex'),'80dde1f393b9be78f372eab9056ade2333c675dee3f48d43d1dbd081236a97d2')
    cli('--install-extension',path.resolve(vsix))
  }
  if(process.env.NOX_TEST_OFFLINE)args.push('--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost')
  const desktop=await _electron.launch({executablePath:app+'/Contents/MacOS/Knox',env,args:[...args,'--extensionDevelopmentPath='+path.join(__dirname,'native'),'--disable-workspace-trust','--disable-updates','--skip-release-notes',root]})
  try{
    const w=await desktop.firstWindow()
    if(process.env.NOX_TEST_OFFLINE){
      const cdp=await w.context().newCDPSession(w)
      await cdp.send('Network.enable')
      await cdp.send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0})
      await w.waitForFunction(()=>!navigator.onLine,null,{timeout:5000})
      console.log('Chromium 模拟断网 · navigator.onLine = false')
    }
    const file=root+'/native.log'
    let log=''
    for(let i=0;i<100;i++){
      await w.waitForTimeout(600)
      if(fs.existsSync(file))log=fs.readFileSync(file,'utf8')
      if(/PASS|FAIL/.test(log))break
    }
    console.log(log)
    assert.match(log,/PASS/)
    if(vsix)assert.match(log,/图标扩展 5\.41\.0/)
  }finally{await desktop.close()}
  if(vsix){
    const list=cli('--list-extensions','--show-versions')
    assert.match(list,/pkief\.material-icon-theme@5\.41\.0/i)
    console.log(list.trim())
    cli('--uninstall-extension','pkief.material-icon-theme')
    assert.doesNotMatch(cli('--list-extensions','--show-versions'),/pkief\.material-icon-theme/i)
    console.log('隔离配置 · VSIX 已卸载并重新核对扩展清单')
  }
})().catch(e=>{console.error(e.message);process.exitCode=1}).finally(()=>fs.rmSync(dir,{recursive:true,force:true}))
