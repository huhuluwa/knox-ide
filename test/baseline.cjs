// 在同机上对比同一个 Code-OSS 版本。使用全新的隔离配置，保留各自的默认启动界面。
const { _electron }=require('playwright')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict')
const {APP,UPSTREAM}=process.env
assert.ok(APP&&UPSTREAM,'请提供 APP 和 UPSTREAM 两个 .app 路径')
function product(dir){return require(path.join(dir,'Contents/Resources/app/product.json'))}
const upstream=product(UPSTREAM)
assert.equal(product(APP).commit,upstream.commit)
const targets=[{dir:UPSTREAM,name:'VSCodium'},{dir:APP,name:'Knox'}]
async function measure({dir,name}){
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'knox-benchmark-'))
  const args=['--user-data-dir='+tmp+'/profile','--extensions-dir='+tmp+'/extensions','--skip-release-notes','--disable-updates']
  fs.mkdirSync(tmp+'/profile/User',{recursive:true})
  fs.writeFileSync(tmp+'/profile/User/settings.json',JSON.stringify({'workbench.startupEditor':'none','window.restoreWindows':'none','editor.accessibilitySupport':'off','telemetry.telemetryLevel':'off'}))
  const exe=path.join(dir,'Contents/MacOS',name)
  const t=performance.now()
  const app=await _electron.launch({executablePath:exe,args})
  try{
    const w=await app.firstWindow()
    await w.locator('.monaco-workbench').waitFor()
    const boot=Math.round(performance.now()-t)
    let ready
    if(name==='Knox'){
      await w.frameLocator('iframe.webview').first().frameLocator('iframe#active-frame').locator('#draft').waitFor()
      ready=Math.round(performance.now()-t)
    }
    const remaining=boot+5000-(performance.now()-t)
    if(remaining>0)await w.waitForTimeout(remaining)
    const mb=Math.round(await app.evaluate(({app})=>app.getAppMetrics().reduce((s,x)=>s+x.memory.workingSetSize,0)/1024))
    assert.ok(mb>0)
    console.log(name,'工作台',boot,'ms',ready?'输入框 '+ready+' ms':'','进程工作集求和',mb,'MiB')
    return{boot,ready,mb}
  }finally{
    await app.close()
    fs.rmSync(tmp,{recursive:true,force:true})
  }
}
const median=(rows,key)=>rows.map(r=>r[key]).sort((a,b)=>a-b)[1]
;(async()=>{
  console.log('同版编辑器',upstream.version,upstream.commit)
  const runs=[[],[]]
  for(const i of [0,1,1,0,0,1])runs[i].push(await measure(targets[i]))
  for(const [i,rows] of runs.entries())console.log(targets[i].name,'中位数',median(rows,'boot'),'ms',median(rows,'mb'),'MiB',i?'输入框 '+median(rows,'ready')+' ms':'')
  console.log('Knox 相对上游工作台差值',median(runs[1],'boot')-median(runs[0],'boot'),'ms',median(runs[1],'mb')-median(runs[0],'mb'),'MiB')
})().catch(err=>{console.error(err.message.slice(0,340));process.exitCode=1})

