'use strict'
const v=require('vscode'),fs=require('node:fs'),path=require('node:path')
const {randomUUID}=require('node:crypto')
const {course,languages,shapes}=require('./lessons')
const {compiler,run,sandbox}=require('./run')
const {saveProject,theme}=require('./site')
const steps=require('./web')
const rust=require('./rust')
const {redact}=require('../api')
const tracks=Object.fromEntries(Object.keys(languages).map(k=>[k,course(k)]))
function classroom(context,local,open,services){
  const state=require('./progress')(context)
  let panel,studio,target
  function courses(id=''){
    studio??=require('./studio/host')(context,local,services,show,(lang,key)=>{
      if(panel){panel.reveal();return panel.webview.postMessage({type:'practice',lang,id:key})}
      target={lang,id:key}
      show()
    },bay,confirmRun)
    return studio(id)
  }
  const bay=require('./bay-host')(context,local,show,count=>panel?.webview.postMessage({type:'bayProgress',count}))
  async function confirmRun(lang,trusted){
    if(v.workspace.workspaceFolders?.length&&!v.workspace.isTrusted)throw Error('受限模式下暂停运行本机代码。请打开一个空窗口，或先确认工作区可信。')
    const tool=compiler(lang,local.base())
    if(!trusted.has(tool)&&!services?.yolo()){
      const prompt=sandbox?'代码在临时目录运行，限制联网与文件写入。只运行自己理解的代码。':'程序拥有当前用户的本机权限，可读写文件和访问网络。只运行自己理解的代码。'
      const yes=await v.window.showWarningMessage('运行自己检查过的 '+languages[lang].name+' 代码？',{modal:true,detail:tool+'\n'+prompt+' 本次教程窗口内，同一工具后续由你点击运行。'},'运行代码')
      if(yes!=='运行代码')return false
      trusted.add(tool)
    }
    return true
  }
  function show(){
    if(panel){panel.reveal();return}
    const buffer={}
    const progress=lang=>buffer[lang]??=state.get('course1.'+lang,{current:'hello',done:[],drafts:{}})
    const dir=v.Uri.joinPath(context.extensionUri,'learn')
    const p=panel=v.window.createWebviewPanel('knox.learn','编程教程',v.ViewColumn.One,{
      retainContextWhenHidden:true,enableScripts:true,localResourceRoots:[dir]})
    const web=p.webview
    const url=name=>web.asWebviewUri(v.Uri.joinPath(dir,name))
    const vars={nonce:randomUUID(),origin:web.cspSource,style:url('learn.css'),miniStyle:url('mini.css'),mini:url('mini.js'),cover:url('bay-cover.jpg'),particles:url('particles.js'),script:url('learn.js')}
    let pending,proof,closed=false
    const trusted=new Set()
    const send=(type,payload={})=>{if(!closed)web.postMessage({type,...payload})}
    const home=()=>send('home',{bayCount:bay.count(),cards:Object.entries(languages).map(([lang,info],i)=>{
      const shape=['ring','wave','sphere'][i]
      return {lang,...info,shape,points:shapes[shape]([460,23,620][i]),progress:progress(lang).done.length,count:tracks[lang].length}
    })})
    async function handle(m){
      if(m.act==='back')return open()
      if(m.act==='stop')return pending?.abort(Error('已停止。'))
      if(pending)return
      if(m.act==='academy')return require('./academy')(v,context,'web')
      if(m.act==='courses')return courses(m.course)
      if(m.act==='bay')return bay.open()
      if(m.act==='home'){
        proof=undefined
        if(target){const t=target;target=undefined;return handle({act:'choose',...t})}
        return home()
      }
      const lang=m.lang
      if(!Object.hasOwn(tracks,lang))return
      const list=tracks[lang],saved=progress(lang)
      const lesson=list.find(l=>l.id===(m.id||saved.current))||list[0]
      const {id}=lesson
      if(m.act==='choose'){
        proof=undefined
        saved.current=id
        await state.update('course1.'+lang,saved)
        const demo=lesson.shape|| (lesson.web?'ring':'')
        let tool
        if(!lesson.web)try{tool=compiler(lang,local.base())}catch(e){tool=e.message}
        const missing=lesson.final?rust.moduleIds.filter(k=>!saved.parts?.[k]):[]
        return send('lesson',{lang,info:languages[lang],lesson,list:list.map(({id,title,section})=>({id,title,section})),
          done:saved.done,code:saved.drafts[id]??lesson.starter,tool,
          missing,assembled:lesson.final&&!missing.length?rust.assemble(saved.parts):undefined,
          goal:demo?shapes[demo](lesson.tests[0]?.n||480):null,theme:theme(lesson,saved.drafts),
          steps:lesson.web||lesson.project?steps:undefined})
      }
      if(id!==m.id||typeof m.code!=='string'||m.code.length>24000)return
      const {code}=m
      if(m.act==='draft'){
        if(proof?.code!==code)proof=undefined
        saved.drafts[id]=code
        return state.update('course1.'+lang,saved)
      }
      if(!['run','export','explain','play'].includes(m.act))return
      pending=new AbortController()
      const {signal}=pending
      try{
        if(m.act==='export'||m.act==='play'){
          if(proof?.lesson!==lesson||proof.lang!==lang||proof.code!==code)throw Error('代码已变化，请重新运行检查。')
          if(m.act==='play'){
            if(!lesson.final||!proof.route)throw Error('请先完成并检查终极项目。')
            await bay.play(proof.route)
            return send('note',{message:'已载入你的 Rust 航线。修改后可以再次试跑。'})
          }
          const folder=(await v.window.showOpenDialog({defaultUri:v.Uri.file(require('../folders').exportsDir),
            canSelectFiles:false,canSelectFolders:true,canSelectMany:false,openLabel:'选择保存作品的文件夹'}))?.[0]
          if(!folder)return send('note',{message:'已取消导出。'})
          signal.throwIfAborted()
          const dir=saveProject(folder.fsPath,{...proof,drafts:saved.drafts})
          send('note',{message:'已导出到 '+dir+'。双击 index.html 即可打开。'})
          v.window.showInformationMessage(lesson.final?'游戏和 Rust 源码已导出。':'网页和生成程序已导出。','打开作品项目','查看文件').then(choice=>{
            if(choice==='打开作品项目')return v.commands.executeCommand('vscode.openFolder',v.Uri.file(dir),{forceNewWindow:true})
            if(choice==='查看文件')return v.commands.executeCommand('revealFileInOS',v.Uri.file(path.join(dir,'index.html')))
          })
          return
        }
        if(m.act==='explain'){
          const prompt=redact(JSON.stringify({语言:lesson.file||languages[lang].name,题目:lesson.title,原理:lesson.why,本课实测:lesson.checkpoint,目标:lesson.goal,本课提示:lesson.hint,
            练习代码:code.trimEnd().split('\n').map((line,i)=>(i+1)+' | '+line).join('\n').slice(0,12000),
            最近结果:String(m.feedback||'').slice(0,1200),问题:String(m.question||'请给我一个提示').slice(0,280)}))
          const answer=await local.explain(prompt,signal,message=>send('note',{message}))
          return send('help',{answer})
        }
        proof=undefined
        if(!lesson.web){
          if(!await confirmRun(lang,trusted))return send('note',{message:'已取消。代码仍在编辑区。'})
        }
        const result=await run(lang,lesson,code,signal,local.base())
        if(closed)return
        saved.drafts[id]=code
        if(result.passed){
          if(!saved.done.includes(id))saved.done.push(id)
          if(lesson.part){saved.parts??={};saved.parts[id]=code}
          if(lesson.project||lesson.app||lesson.final)proof={lang,lesson,code,points:result.points,table:result.table,route:result.route}
        }
        await state.update('course1.'+lang,saved)
        send('result',{result,done:saved.done,theme:theme(lesson,saved.drafts)})
      }finally{pending=undefined;send('idle')}
    }
    web.onDidReceiveMessage(m=>handle(m).catch(e=>send('error',{message:redact(e.message)})))
    p.onDidDispose(()=>{closed=true;pending?.abort();if(panel===p)panel=undefined})
    web.html=fs.readFileSync(path.join(__dirname,'learn.html'),'utf8').replace(/\{\{(\w+)\}\}/g,(_,k)=>vars[k])
  }
  return Object.assign(show,{bay:bay.open,courses})
}
module.exports=classroom
