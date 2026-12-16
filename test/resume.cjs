const {agent}=require('../extension/cli')
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict')
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'砺石 续接 '))
const c={tool:'codex',name:'Codex',model:'qwen4-35b-a3b-abliterated',path:process.argv[2]}
const ctx={c,dir,permission:'read',signal:AbortSignal.timeout(90000),log:console.log,usage(){},answer:s=>console.log(s.slice(0,120)),ask:async()=>false}
;(async()=>{
 let first,second
 try{
  await agent({...ctx,prompt:'只回复数字 25，不调用任何工具。',session:id=>{first=id}})
  await agent({...ctx,resume:first,prompt:'请重复上一条回复的数字，不使用任何工具。',session:id=>{second=id}})
  assert.ok(first);assert.equal(first,second)
  console.log('PASS · 两次真实会话 ID 相同')
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e.message);process.exitCode=1})
