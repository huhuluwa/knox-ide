const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http')
const {run}=require('../extension/runner'),api=require('../extension/api')
const project=require('../extension/project'),store=require('../extension/store')
async function fixture(t,events){
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'砺石 中断 '))
  const root=path.join(tmp,'原项目'),dir=path.join(tmp,'副本')
  fs.mkdirSync(root);fs.mkdirSync(dir)
  const service=http.createServer((req,res)=>{
    req.resume()
    const message=events.shift()
    if(!message)return res.destroy()
    if(typeof message==='string'){
      res.writeHead(200,{'content-type':'text/event-stream'})
      return res.end(message)
    }
    res.end(JSON.stringify({choices:[{message:{role:'assistant',...message}}]}))
  })
  await new Promise(r=>service.listen(0,'127.0.0.1',r))
  t.after(()=>{service.close();service.closeAllConnections();fs.rmSync(tmp,{recursive:true,force:true})})
  const c=api.config({kind:'local',endpoint:'http://127.0.0.1:'+service.address().port+'/v1',protocol:'chat',modelId:'fixture'})
  return {c,dir,root,key:'',permission:'edit',prompt:'更新文件',signal:AbortSignal.timeout(5000),log(){},dirty:()=>false,checkpoint(){},answer(){}}
}
const write=(file,content)=>({id:file,function:{name:'write_file',arguments:JSON.stringify({path:file,content})}})
test('T12 副本写入及命令完成后，在等待审批、下一次请求前已保存可恢复差异',async t=>{
  const command={id:'cmd',function:{name:'run',arguments:JSON.stringify({program:'node',args:['save.js']})}}
  const ctx=await fixture(t,[{tool_calls:[write('a.txt','建议'),command]},{content:'已处理'}])
  project.write(ctx.root,'a.txt','原稿',null)
  project.write(ctx.root,'save.js',"require('node:fs').writeFileSync('b.txt','新增')",null)
  const dir=path.join(ctx.dir,'..','记录'),s=store.create(dir,ctx.root,ctx.dirty)
  const task=s.add(ctx.prompt,ctx.c,ctx.permission)
  task.status='执行中'
  ctx.checkpoint=changes=>{task.changes=changes;s.save(task)}
  const saved=()=>JSON.parse(fs.readFileSync(path.join(dir,task.id+'.json'),'utf8')).changes.map(c=>[c.path,c.before,c.after,c.status])
  let approval,request
  ctx.ask=async()=>{approval=saved();return true}
  ctx.log=text=>{if(text.endsWith('第 2 轮'))request=saved()}
  await run(ctx)
  const a=['a.txt','原稿','建议','待应用']
  assert.deepEqual(approval,[a])
  assert.deepEqual(request,[a,['b.txt',null,'新增','待应用']])
  assert.deepEqual(saved().map(row=>row[3]),['已应用','已应用'])
})
// 模拟 CLI 依次上报写入完成、下一项待审批，随后意外退出。
const approval={id:71,method:'item/commandExecution/requestApproval',params:{command:'node check.js'}}
for(const [tool,action,events] of [
  ['codex','补丁',[{method:'item/completed',params:{item:{type:'fileChange',status:'completed'}}},approval]],
  ['codex','命令',[{method:'item/completed',params:{item:{type:'commandExecution',command:'node save.js',exitCode:0}}},approval]],
  ['qwen','编辑',[
    {method:'session/update',params:{update:{sessionUpdate:'tool_call',toolCallId:'edit',kind:'edit',status:'completed'}}},
    {id:71,method:'session/request_permission',params:{toolCall:{title:'下一步'},options:[]}}]],
  ['claude','写入',[
    {type:'assistant',message:{content:[{type:'tool_use',id:'w',name:'Write',input:{}}]}},
    {type:'user',message:{content:[{type:'tool_result',tool_use_id:'w',content:'OK'}]}},
    {type:'control_request',request_id:'q',request:{subtype:'can_use_tool',tool_name:'Bash',input:{}}}]]
])test('T12 '+tool+' '+action+'结束，下一次审批前保留副本差异',{skip:process.platform==='win32'},async t=>{
  const ctx=await fixture(t,[]),bin=path.resolve(ctx.dir,'..',tool)
  fs.writeFileSync(bin,`#!/usr/bin/env node
    process.stdin.once('data',()=>{
      require('node:fs').writeFileSync('a.txt','待审')
      for(const event of ${JSON.stringify(events)})console.log(JSON.stringify(event))
      process.stdin.once('data',()=>process.exit())
    })
  `,{mode:0o700})
  ctx.c={kind:'cli',tool,name:tool,path:bin}
  let saved=[],atApproval
  ctx.checkpoint=changes=>{saved=changes.map(c=>[c.path,c.after,c.status])}
  ctx.ask=async()=>{atApproval=saved;return false}
  await assert.rejects(run(ctx),/意外退出/)
  assert.deepEqual(atApproval,[['a.txt','待审','待应用']])
  assert.equal(project.read(ctx.root,'a.txt'),null)
})
test('T12 macOS 审批中强退宿主，Claude 随即退出，不因 EOF 继续请求',{skip:process.platform!=='darwin'},async t=>{
  const {dir}=await fixture(t,[])
  const bin=path.join(dir,'claude')
  fs.writeFileSync(bin,`#!/usr/bin/env node
    const fs=require('node:fs')
    setTimeout(()=>process.exit(1),4000)
    process.stdin.once('data',()=>{
      fs.writeFileSync('pid',String(process.pid))
      console.log(JSON.stringify({type:'control_request',request_id:'q',request:{subtype:'can_use_tool',tool_name:'Bash',input:{}}}))
    })
    process.stdin.on('end',()=>{fs.writeFileSync('eof','extra request');process.exit()})
  `,{mode:0o700})
  const host=require('node:child_process').spawnSync(process.execPath,['-e',`
    require(process.argv[1]).agent({c:{tool:'claude',path:process.argv[2]},dir:process.cwd(),
      signal:AbortSignal.timeout(3500),permission:'edit',prompt:'test',log(){},
      ask(){process.kill(process.pid,'SIGKILL')}})
  `,require.resolve('../extension/cli'),bin],{cwd:dir,timeout:5000})
  assert.equal(host.signal,'SIGKILL')
  const pid=Number(fs.readFileSync(path.join(dir,'pid'),'utf8'))
  for(let i=0;i<40;i++){
    try{process.kill(pid,0)}catch(e){assert.equal(e.code,'ESRCH');break}
    await new Promise(r=>setTimeout(r,25))
  }
  assert.throws(()=>process.kill(pid,0),{code:'ESRCH'})
  assert(!fs.existsSync(path.join(dir,'eof')))
})
test('T10 模拟模型写入两个真实文件，撤销跳过用户后写内容，保留未保存编辑',async t=>{
  const ctx=await fixture(t,[{tool_calls:[write('a.txt','甲\n隔行\n乙'),write('b.txt','AI'),write('c.txt','AI')]},{content:'完成'}])
  const old='一\n隔行\n二'
  project.write(ctx.root,'a.txt',old,null)
  project.write(ctx.root,'b.txt','原稿',null)
  project.write(ctx.root,'c.txt','磁盘版本',null)
  ctx.dirty=file=>file==='c.txt'
  let changes
  ctx.checkpoint=items=>{changes=items}
  await assert.rejects(run(ctx),/部分改动/)
  const [a,b,c]=changes
  assert.equal(c.status,'冲突')
  assert.equal(project.read(ctx.root,'c.txt'),'磁盘版本')
  project.write(ctx.root,'b.txt','后续编辑','AI')
  project.review(ctx.root,a,'keep',0)
  project.review(ctx.root,a,'reject',1)
  assert.equal(project.read(ctx.root,'a.txt'),'甲\n隔行\n二')
  for(const item of [a,b])project.review(ctx.root,item,'reject')
  assert.equal(project.read(ctx.root,'a.txt'),old)
  assert.equal(b.status,'冲突')
  assert.equal(project.read(ctx.root,'b.txt'),'后续编辑')
})
test('T12 模拟工具写入后连接断开，重载仅恢复建议，不重放写入',async t=>{
  const ctx=await fixture(t,[{tool_calls:[write('项目.txt','建议内容')]}])
  const open=()=>store.create(path.join(ctx.dir,'..','记录'),ctx.root,ctx.dirty)
  const s=open(),task=s.add(ctx.prompt,ctx.c,ctx.permission)
  task.status='执行中'
  ctx.checkpoint=changes=>{task.changes=changes;s.save(task)}
  await assert.rejects(run(ctx),/中断/)
  const restored=open().tasks[0]
  assert.equal(restored.status,'失联')
  assert.equal(restored.changes[0].status,'待应用')
  assert.equal(restored.changes[0].after,'建议内容')
  assert.equal(project.read(ctx.root,'项目.txt'),null)
  assert.equal(open().tasks[0].events.length,1)
})
test('T12 模拟串流缺少结束帧，保留已到达的片段且不报成功',async t=>{
  const ctx=await fixture(t,['data: {"choices":[{"delta":{"content":"只到一半"}}]}\n\n'])
  let last
  await assert.rejects(api.request(ctx.c,'',ctx.signal,{stream:true},s=>{last=s}),/未完整/)
  assert.equal(last,'只到一半')
})
