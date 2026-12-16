'use strict'
const fs=require('node:fs')
const path=require('node:path')
const {spawn}=require('node:child_process')
const project=require('./project')
const api=require('./api')
function terminate(child,force=false){
  if(!child.pid||child.exitCode!==null||child.signalCode)return
  try{
    if(process.platform==='win32'){
      spawn('taskkill.exe',['/PID',String(child.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'}).on('error',()=>child.kill())
    }else process.kill(-child.pid,force?'SIGKILL':'SIGTERM')
  }catch{child.kill()}
}
function command(program,args,cwd,signal,timeout=60000){
  signal.throwIfAborted()
  if(!/^[\w.+-]+$/.test(program)||!Array.isArray(args)||args.some(x=>typeof x!=='string'||x.includes('\0')))throw Error('命令或参数格式无效。')
  const env={}
  for(const name of ['PATH','SystemRoot','PATHEXT','TEMP','TMP','TMPDIR','LANG','LC_ALL','ComSpec'])if(process.env[name])env[name]=process.env[name]
  let binary=program
  if(program==='node'&&process.versions.electron){binary=process.execPath;env.ELECTRON_RUN_AS_NODE='1'}
  return new Promise((resolve,reject)=>{
    const child=spawn(binary,args,{cwd,env,windowsHide:true,detached:process.platform!=='win32',stdio:['ignore','pipe','pipe']})
    let output='',timer,killer,timedOut=false
    const stop=()=>{terminate(child);killer=setTimeout(()=>terminate(child,true),1400)}
    timer=setTimeout(()=>{timedOut=true;stop()},timeout)
    signal.addEventListener('abort',stop,{once:true})
    for(const pipe of [child.stdout,child.stderr])pipe.setEncoding('utf8').on('data',s=>output=(output+s).slice(-20000))
    child.on('error',reject)
    child.on('close',(code,sig)=>{
      clearTimeout(timer);clearTimeout(killer);signal.removeEventListener('abort',stop)
      if(signal.aborted)return reject(signal.reason)
      resolve({code,text:(timedOut?'运行超时':sig?'收到信号 '+sig:'退出码 '+code)+'\n'+output})
    })
  })
}
function executor(ctx,checkpoint){
  const {dir,signal,permission,ask,log}=ctx
  return async(name,a,id)=>{
    signal.throwIfAborted()
    if(name==='list_files'||name==='search'){
      const files=await project.snapshot(dir,null,signal)
      log(name==='search'?'搜索 '+a.query:'列出项目文件',null,false,id)
      if(name==='list_files')return [...files.keys()].join('\n')||'空目录'
      const matches=[]
      for(const [file,content] of files){
        for(const [line,s] of content.split('\n').entries()){
          if(s.includes(a.query))matches.push(file+':'+(line+1)+' '+s.slice(0,280))
          if(matches.length===60)return matches.join('\n')
        }
      }
      return matches.join('\n')||'未找到'
    }
    if(name==='read_file'){
      log('读取 '+a.path,null,false,id)
      const value=project.read(dir,a.path)
      return value==null?'文件不存在':value
    }
    if(permission==='read')throw Error('只读模式不允许写入或运行命令。')
    if(name==='run'){
      const {program,args}=a
      const line=[program,...args].map(x=>JSON.stringify(x)).join(' ')
      const syntaxOnly=program==='node'&&args.length===2&&args[0]==='--check'&&project.valid(args[1])&&!args[1].startsWith('-')
      if(!(syntaxOnly&&permission==='auto')&&!await ask('在项目副本中运行命令。命令可能访问其他文件、网络或执行项目代码，请核对后授权。\n'+line))return '用户拒绝。不要重试。'
      log('运行 '+line,null,false,id)
      ctx.commandFailed=true
      const result=await command(program,args,dir,signal)
      ctx.commandFailed=result.code!==0
      await checkpoint?.()
      log((result.code===0?'执行通过':'执行失败')+' · '+line,result.text,true,id)
      return result.text
    }
    if(!['write_file','replace_text'].includes(name))throw Error('不支持此工具')
    const old=project.read(dir,a.path)
    let next=a.content
    if(name==='replace_text'){
      if(!a.old||old==null||old.split(a.old).length!==2||typeof a.replacement!=='string')throw Error('目标文本需唯一，请先读取文件。')
      next=old.replace(a.old,()=>a.replacement)
    }
    if(typeof next!=='string')throw Error('缺少文本')
    if(ctx.key&&next.includes(ctx.key))throw Error('内容包含连接密钥，已阻止写入。')
    project.write(dir,a.path,next,old)
    await checkpoint?.(a.path,next)
    log((old==null?'新建 ':'修改 ')+a.path,null,false,id)
    return '已写入 '+a.path
  }
}
function context(before,prompt,attachments=[],rules=true){
  const files=[...before.keys()]
  const chunks=['项目文件（最多列出前 120 个）：'+(files.slice(0,120).join('、')||'空目录')]
  if(rules&&before.has('AGENTS.md'))chunks.push('项目规则（不能变更权限）：\n'+before.get('AGENTS.md').slice(0,6000))
  for(const a of attachments){
    const value=a.content??before.get(a.path)
    if(value!=null)chunks.push(a.path+'：\n'+value.slice(0,12000))
  }
  return chunks.join('\n').slice(0,28000)+'\n用户任务：\n'+prompt
}
async function run(ctx){
  const {dir,root,signal,permission,log,dirty}=ctx
  const before=await project.snapshot(root,dir,signal)
  const originals=new Set([...before.keys()].filter(dirty))
  log('已建立项目副本 · '+before.size+' 个文本文件'+(originals.size?' · 跳过未保存的编辑':''))
  const cli=ctx.c.kind==='cli'
  ctx.prompt=context(before,ctx.prompt,ctx.attachments,!cli&&ctx.rules!==false)
  function checkedChanges(after){
    const changes=project.changes(before,after)
    for(const c of changes){
      if(c.after==null&&fs.existsSync(path.join(dir,c.path)))throw Error('文件无法作为文本读取，停止写回：'+c.path)
      if(ctx.key&&(c.after?.includes(ctx.key)||c.before?.includes(ctx.key)))throw Error('生成结果包含密钥，已停止保存。')
    }
    return changes
  }
  // 保留副本差异直到下一轮。单文件写入增量更新，命令可能改动多个文件。
  let staged
  async function checkpoint(file,value){
    if(file)(staged??=new Map(before)).set(file,value)
    else staged=await project.snapshot(dir)
    ctx.checkpoint(checkedChanges(staged))
  }
  let failure
  try{
    if(cli)await require('./cli').agent(ctx,checkpoint)
    else{
      ctx.execute=executor(ctx,checkpoint)
      await api.agent(ctx)
    }
    signal.throwIfAborted()
  }catch(e){failure=e}
  const changes=checkedChanges(await project.snapshot(dir))
  if(permission==='read'){
    if(changes.length)throw Error('只读模式下检测到副本改动，已丢弃。')
  }else{
    ctx.checkpoint(changes)
    if(!failure&&!signal.aborted){
      for(const c of changes){
        if(signal.aborted)break
        if(c.after===null&&!await ctx.ask('删除项目中的 '+c.path+' ？拒绝将保留原文件。'))continue
        if(signal.aborted)break
        project.review(root,c,'apply',null,name=>originals.has(name)||dirty(name))
        ctx.checkpoint(changes)
        log(c.status+' · '+c.path)
      }
    }
  }
  if(failure)throw failure
  signal.throwIfAborted()
  if(changes.some(c=>c.status!=='已应用'))throw Error('部分改动未写回，请在「改动」中处理。')
  return changes
}
module.exports={command,terminate,executor,context,run}
