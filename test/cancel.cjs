const {agent}=require('../extension/cli')
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict')
const tool=process.argv[2]
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'砺石 取消 '))
const controller=new AbortController()
let started=false,exited=false
const timeout=setTimeout(()=>controller.abort(Error('握手超时')),45000)
;(async()=>{
 try{
  await agent({dir,c:{tool,name:tool,path:process.argv[3],model:['opencode','gemini'].includes(tool)?'':'qwen4-35b-a3b-abliterated'},signal:controller.signal,permission:'edit',
    prompt:'只写一段中文文字介绍番茄工作法，不要修改任何文件。',usage(){},answer(){},
    log(s){console.log(s);if(s.includes('进程退出'))exited=true},
    ask:async()=>false,session(id,model){
      started=true;console.log('会话已建立',model)
      setTimeout(()=>{console.log('请求停止');controller.abort(Error('用户停止'))},240)
    }})
  throw Error('停止前任务已结束，未验证取消')
 }catch(e){
  assert.equal(e.message,'用户停止')
  assert.ok(started&&exited)
  console.log('PASS · 实际收到进程退出事件')
 }finally{clearTimeout(timeout);fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e.message);process.exitCode=1})
