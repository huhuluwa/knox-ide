'use strict'
const fs=require('node:fs'),path=require('node:path')
const {spawn}=require('node:child_process')
const {createInterface}=require('node:readline')
const {createHash}=require('node:crypto')
const {terminate}=require('./runner')
function skills(root){
  const result=[]
  if(!root)return result
  const base=path.join(root,'.agents','skills')
  if(!fs.existsSync(base)||fs.realpathSync(base)!==base)return result
  for(const entry of fs.readdirSync(base,{withFileTypes:true})){
    if(!entry.isDirectory())continue
    const file=path.join(base,entry.name,'SKILL.md')
    const stat=fs.lstatSync(file,{throwIfNoEntry:false})
    if(!stat?.isFile()||stat.nlink!==1||stat.size>65536)continue
    const content=fs.readFileSync(file,'utf8')
    result.push({name:entry.name,file,content,hash:createHash('sha256').update(content).digest('hex')})
  }
  return result
}
function projectId(root){return createHash('sha256').update(root).digest('hex')}
function recentTasks(storage,recent){
  const rows=[]
  for(const project of recent){
    const dir=path.join(storage,'history',projectId(project.path))
    if(!fs.existsSync(dir))continue
    for(const file of fs.readdirSync(dir).filter(f=>/^[a-f0-9-]{36}\.json$/.test(f))){
      try{
        const t=JSON.parse(fs.readFileSync(path.join(dir,file),'utf8'))
        if(t.root!==project.path)continue
        rows.push({label:project.name+' · '+t.prompt.slice(0,58),description:t.status+' · '+(t.role||'开发')+' · '+(t.usage||'无用量'),
          detail:t.source+' · '+new Date(t.last).toLocaleString('zh-CN')+' · '+project.path,root:t.root,id:t.id,last:t.last})
      }catch{}
    }
  }
  return rows.sort((a,b)=>b.last-a.last)
}
// Only an explicitly chosen local JS server is started. A readOnlyHint is not a sandbox.
async function mcp(file,cwd,select){
  const proc=spawn(process.execPath,[file],{cwd,env:{PATH:process.env.PATH,SystemRoot:process.env.SystemRoot,ELECTRON_RUN_AS_NODE:'1'},
    windowsHide:true,detached:process.platform!=='win32',stdio:['pipe','pipe','ignore']})
  const lines=createInterface({input:proc.stdout})
  let serial=0,pending
  const send=data=>proc.stdin.write(JSON.stringify({jsonrpc:'2.0',...data})+'\n')
  const failed=e=>pending?.reject(e)
  proc.on('error',failed)
  proc.stdin.on('error',failed)
  proc.on('close',()=>failed(Error('MCP 服务已退出。')))
  lines.on('line',s=>{
    let msg
    try{msg=JSON.parse(s)}catch{return}
    if(!pending||msg.id!==pending.id)return
    if(msg.error)pending.reject(Error(msg.error.message))
    else pending.resolve(msg.result)
  })
  function request(method,params){
    return new Promise((resolve,reject)=>{
      if(proc.exitCode!==null||!proc.stdin.writable)return reject(Error('MCP 服务未运行。'))
      pending={id:++serial,resolve,reject,timer:setTimeout(()=>reject(Error('MCP 请求超时。')),10000)}
      send({id:serial,method,params})
    }).finally(()=>{clearTimeout(pending?.timer);pending=undefined})
  }
  try{
    const hello=await request('initialize',{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'knox',version:'0.2.0'}})
    if(!hello?.capabilities?.tools)throw Error('服务没有提供工具列表。')
    send({method:'notifications/initialized'})
    const list=(await request('tools/list',{})).tools.filter(x=>x.annotations?.readOnlyHint===true&&!x.inputSchema?.required?.length)
    if(!list.length)throw Error('仅支持声明只读且不需要参数的工具。')
    const choice=await select(list)
    if(!choice||!list.includes(choice))return
    const result=await request('tools/call',{name:choice.name,arguments:{}})
    if(result.isError)throw Error('MCP 工具返回错误。')
    return {path:'MCP · '+choice.name,content:result.content.filter(x=>x.type==='text').map(x=>x.text).join('\n').slice(0,10000)}
  }finally{
    lines.close();proc.stdin.end();terminate(proc)
    const force=setTimeout(()=>terminate(proc,true),1200)
    proc.once('close',()=>clearTimeout(force))
  }
}
module.exports={skills,mcp,recentTasks,projectId}
