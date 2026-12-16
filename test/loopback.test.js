'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {spawnSync}=require('node:child_process')
const sandbox='/usr/bin/sandbox-exec'
test('离线测试配置允许独立客户端，拒绝在外层沙盒里启动 Knox 桌面程序',{skip:process.platform!=='darwin'||!fs.existsSync(sandbox)},t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'knox-guard-'))
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
  const app=path.join(dir,'Knox IDE.app/Contents/MacOS/Knox')
  fs.mkdirSync(path.dirname(app),{recursive:true})
  // Use a harmless stand-in. Do not spawn Electron even if the guard regresses.
  fs.copyFileSync('/usr/bin/true',app)
  const run=bin=>spawnSync(sandbox,['-f',path.join(__dirname,'only-loopback.sb'),bin],{encoding:'utf8'})
  assert.equal(run('/usr/bin/true').status,0)
  const blocked=run(app)
  assert.notEqual(blocked.status,0)
  assert.match(blocked.stderr,/permitted|denied|不允许|权限/i)
})
