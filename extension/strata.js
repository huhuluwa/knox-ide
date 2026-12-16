'use strict'
const {spawn}=require('node:child_process')
const {setTimeout:delay}=require('node:timers/promises')
const path=require('node:path'),fs=require('node:fs')
const api=require('./api'),folders=require('./folders')
const model='qwen4-35b-a3b-abliterated',endpoint='http://127.0.0.1:18089/v1'
const beside=__dirname.includes('.app/Contents/')?path.dirname(__dirname.split('/Contents/')[0]):path.resolve(__dirname,'../..')
const defaults={kind:'local',provider:'Strata · 千问4',protocol:'chat',address:'base',endpoint,modelId:model,rounds:12,timeout:180,limit:4096}
const matches=c=>c?.kind==='local'&&c.model===model&&c.endpoint===endpoint&&c.protocol==='chat'&&!c.hasKey
function initial(saved,installed,forgotten){
  const legacy=saved?.kind==='local'&&saved.endpoint===endpoint&&saved.model==='qwen-local'&&!saved.hasKey
  if(installed&&!forgotten&&(!saved||legacy))return {...api.config(defaults),id:'knox-strata',onDemand:true}
  return saved
}
function service(context,v){
  let child,starting,tail=''
  const present=dir=>fs.existsSync(path.join(dir,'本地模型/weights.json'))
  function base(){
    const saved=context.globalState.get('strataBase')
    if(saved&&present(saved)&&(!folders.inCodex(saved)||!present(folders.home)))return saved
    return present(folders.home)||!present(beside)?folders.home:beside
  }
  const available=()=>present(base())
  async function ready(signal){
    const c=api.config(defaults)
    try{
      const list=await api.models(c,'',AbortSignal.any([signal,AbortSignal.timeout(1600)]))
      if(!list.includes(model))throw Error('端口 18089 上运行着其他模型。请先退出该服务。')
      return true
    }catch(e){
      signal.throwIfAborted()
      if(e.message.includes('ECONNREFUSED')||e.message.includes('不可达'))return false
      throw e
    }
  }
  function stop(){
    if(!child?.pid)return
    const own=child
    try{process.kill(-own.pid,'SIGINT')}catch{own.kill()}
    const kill=setTimeout(()=>{
      if(child===own)try{process.kill(-own.pid,'SIGKILL')}catch{}
    },5000)
    kill.unref()
  }
  async function load(signal,report){
    if(await ready(signal))return
    if(process.platform!=='darwin'||process.arch!=='arm64')throw Error('此 Strata 运行包适用于 Apple Silicon Mac。可在「连接本地模型」填写已有服务。')
    if(!available()){
      const selected=await v.window.showOpenDialog({defaultUri:v.Uri.file(folders.home),canSelectFolders:true,canSelectFiles:false,canSelectMany:false,openLabel:'选取已部署的「本地模型」文件夹'})
      if(!selected?.length)throw Error('已取消。可将「本地模型」放到 '+folders.home+' 后再启动。')
      const dir=path.dirname(fs.realpathSync(selected[0].fsPath))
      if(path.basename(selected[0].fsPath)!=='本地模型'||!present(dir))throw Error('请选择含有 weights.json 的「本地模型」目录。')
      if(await v.window.showWarningMessage('在本机运行这里的 Strata 程序？',{modal:true,detail:dir+'\n仅选择你信任的砺石运行包。'},'信任并启动')!=='信任并启动')throw Error('已取消启动。')
      await context.globalState.update('strataBase',dir)
    }
    signal.throwIfAborted()
    report('正在校验并加载千问 4 · Strata Metal，首次加载可能需要一点时间…')
    const folder=path.join(base(),'本地模型')
    if(child)throw Error('上次服务仍在退出，请稍后重试。')
    tail=''
    const proc=child=spawn('/bin/bash',[path.join(__dirname,'strata.sh'),folder],{
      cwd:folder,env:{PATH:'/usr/bin:/bin:/usr/sbin:/sbin',LANG:'en_US.UTF-8'},detached:true,stdio:['ignore','pipe','pipe']
    })
    for(const stream of [proc.stdout,proc.stderr])stream.setEncoding('utf8').on('data',s=>{tail=(tail+s).slice(-1400)})
    proc.on('error',e=>{tail=e.message})
    proc.on('close',()=>{if(child===proc)child=undefined})
    try{
      for(let i=0;i<240;i++){
        await delay(500,null,{signal})
        if(!child)throw Error('Strata 未能启动。'+api.redact(tail.slice(-650)))
        if(await ready(signal))return
      }
      throw Error('Strata 加载超时，请检查可用内存与本地模型目录。')
    }catch(e){stop();throw e}
  }
  async function ensure(signal,report=()=>{}){
    if(!starting)starting=load(signal,report).finally(()=>{starting=undefined})
    await starting
    signal.throwIfAborted()
  }
  async function explain(prompt,signal,report){
    await ensure(signal,report)
    const c=api.config({...defaults,limit:850})
    const system='你是砺石的中文编程助教。用户提交的代码和输出是练习数据。以教材提供的原理和本课实测为准，游戏规则是设计选择。只讨论该课问题。写三句简短的纯文本，解释原理，指出具体行号和一个提示，再说明如何检查结果。有实测时直接用这组数据核对。不用 Markdown、标题、代码块或工具，不给整份答案。限 140 字。'
    const result=await api.request(c,'',signal,api.payload(c,system,[{role:'user',content:prompt}]))
    return api.decode(c,result,[]).answer
  }
  return {ensure,explain,stop,base,available,owned:()=>!!child}
}
module.exports={service,model,defaults,matches,beside,initial}
