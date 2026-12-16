'use strict'
const v=require('vscode'),fs=require('node:fs'),path=require('node:path')
const {randomUUID}=require('node:crypto')
const {copyBay}=require('./site')
const routes=require('./bay/route')
const root=path.join(__dirname,'bay')
const key='windward-bay.1'
function safeSave(raw={}){
  const {all}=require('./bay/chapters')
  const data={index:0,done:[],drafts:{},scores:routes.scores(raw.scores)}
  if(raw.workshop){
    try{routes.workshop(raw.workshop);data.workshop=raw.workshop}catch{}
  }
  if(Number.isInteger(raw.stage)&&raw.stage>0&&raw.stage<=(data.workshop?7:6))data.stage=raw.stage
  if(Number.isInteger(raw.index)&&raw.index>=0&&raw.index<all.length)data.index=raw.index
  for(const {key} of all){
    const value=raw.drafts?.[key]
    if(typeof value==='string'&&value.length<=180)data.drafts[key]=value
    if(Array.isArray(raw.done)&&raw.done.includes(key))data.done.push(key)
  }
  if(Number.isSafeInteger(raw.best)&&raw.best>0&&Number.isFinite(raw.elapsed)&&raw.elapsed>0){
    data.best=raw.best;data.elapsed=raw.elapsed
  }
  return data
}
module.exports=function bayHost(context,local,back,report){
  const state=require('./progress')(context)
  const panels=new Map()
  let exporting=false
  async function exportGame(web){
    if(exporting)return
    exporting=true
    const tell=message=>web.postMessage({type:'exported',message})
    try{
      const [folder]=await v.window.showOpenDialog({defaultUri:v.Uri.file(require('../folders').exportsDir),
        canSelectFiles:false,canSelectFolders:true,canSelectMany:false,openLabel:'选择保存项目的上级目录'})||[]
      if(!folder)return tell('已取消，没有写入文件。')
      const saved=safeSave(state.get(key))
      const dir=copyBay(folder.fsPath,saved.stage===7?saved.workshop:undefined)
      tell('项目已保存到 '+dir+'。双击 index.html 游玩，打开「搭建指南.html」从零练习。')
      const action=await v.window.showInformationMessage('海湾源码和教程已导出。','打开项目','查看文件')
      if(action==='打开项目')return v.commands.executeCommand('vscode.openFolder',v.Uri.file(dir),{forceNewWindow:true})
      if(action==='查看文件')return v.commands.executeCommand('revealFileInOS',v.Uri.file(path.join(dir,'index.html')))
    }catch(e){tell('导出未完成。'+e.message)}
    finally{exporting=false}
  }
  function open(guide=false,course,index){
    if(panels.has(guide)){
      const p=panels.get(guide)
      p.reveal()
      if(course)p.webview.postMessage({type:'workshop',text:course})
      if(Number.isInteger(index))p.webview.postMessage({type:'lesson',index})
      return
    }
    const p=v.window.createWebviewPanel(guide?'knox.bayGuide':'knox.bay',guide?'搭建第一条栈道':'逐风海湾',v.ViewColumn.One,{
      enableScripts:true,retainContextWhenHidden:true,localResourceRoots:[v.Uri.file(root)]
    })
    panels.set(guide,p)
    const web=p.webview,nonce=randomUUID()
    const resource=name=>web.asWebviewUri(v.Uri.file(path.join(root,name))).toString()
    let tutor
    p.onDidDispose(()=>{tutor?.abort();panels.delete(guide)})
    web.onDidReceiveMessage(async m=>{
      if(m?.act==='lessonReady'&&Number.isInteger(index)){
        web.postMessage({type:'lesson',index})
      }else if(m?.act==='back'){
        if(guide)open();else back()
        p.dispose()
      }else if(!guide&&m?.act==='guide')open(true)
      else if(!guide&&m?.act==='cancel')tutor?.abort()
      else if(!guide&&m?.act==='tutor'){
        const chapter=require('./bay/chapters').all.find(c=>c.key===m.key)
        if(!chapter||typeof m.question!=='string'||typeof m.code!=='string')return
        tutor?.abort()
        const request=tutor=new AbortController()
        const send=(answer,done=false)=>{if(!request.signal.aborted)web.postMessage({type:'tutor',key:m.key,answer,done})}
        const {redact}=require('../api')
        const prompt=redact(JSON.stringify({语言:'JavaScript',题目:chapter.title,原理:chapter.why,任务:chapter.goal,提示:chapter.hint,
          练习代码:'1 | const '+chapter.key+' = '+chapter.params+' => '+m.code.slice(0,180),问题:m.question.slice(0,280)}))
        try{send(await local.explain(prompt,request.signal,info=>send(info)),true)}
        catch(e){send(redact(e.message),true)}
        finally{if(tutor===request)tutor=undefined}
      }
      else if(!guide&&m?.act==='export')await exportGame(web)
      else if(!guide&&m?.act==='save'&&m.data&&typeof m.data==='object'){
        const data=safeSave(m.data)
        await state.update(key,data)
        report(data.done.length)
      }
    })
    const save=encodeURIComponent(JSON.stringify(safeSave(state.get(key))))
    web.html=fs.readFileSync(path.join(root,guide?'搭建指南.html':'index.html'),'utf8')
      .replace("script-src 'self'; style-src 'self'",`script-src 'nonce-${nonce}'; style-src ${web.cspSource}`)
      .replace(/<script src="([\w.-]+)"/g,(_,name)=>`<script nonce="${nonce}" src="${resource(name)}"`)
      .replace(/href="([\w.-]+\.css)"/g,(_,name)=>`href="${resource(name)}"`)
      .replace('<body',`<body data-restore="${save}"${course?' data-playtest="1"':''}`)
  }
  async function play(text){
    routes.workshop(text)
    const save=safeSave(state.get(key))
    if(save.workshop!==text)delete save.scores[7]
    save.workshop=text;save.stage=7
    await state.update(key,save)
    open(false,text)
  }
  return {open:()=>open(),lesson:i=>open(false,undefined,i),play,count:()=>state.get(key)?.done?.length||0}
}
