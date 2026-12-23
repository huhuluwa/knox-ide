'use strict'
const v=require('vscode'),fs=require('node:fs'),path=require('node:path'),{exportsDir}=require('../../folders')
const {randomUUID}=require('node:crypto')
const {page}=require('./page'),{builtins}=require('./catalog'),{generate,validate}=require('./generate')
const {custom,schema}=require('./schema'),{source}=require('./files'),zip=require('./zip'),{pdf}=require('./pdf')
const {publicURL}=require('../../links'),{redact}=require('../../api'),strata=require('../../strata')
module.exports=function studio(context,local,services,back,practice,bay,confirmRun){
  const state=require('../progress')(context)
  const directory=path.join(context.globalStorageUri.fsPath,'courses')
  const file=id=>{
    if(!/^user-[0-9a-f-]{36}$/.test(id))throw Error('请选择自建课程。')
    return path.join(directory,id+'.json')
  }
  let panel,refresh,controller,exporting=false
  const records=new Map()
  let openStrekCode
  function readCourses(){
    records.clear()
    if(!fs.existsSync(directory))return
    for(const name of fs.readdirSync(directory)){
      if(!name.endsWith('.json'))continue
      try{
        const id=name.slice(0,-5)
        records.set(id,custom(JSON.parse(fs.readFileSync(file(id),'utf8')),id))
      }catch{v.window.showWarningMessage('有一份课程文件无法读取，已保留原件。')}
    }
  }
  const find=id=>builtins.find(x=>x.id===id)||records.get(id)
  const store=c=>{
    fs.mkdirSync(directory,{recursive:true})
    const target=file(c.id),temp=path.join(directory,randomUUID()+'.tmp')
    fs.writeFileSync(temp,JSON.stringify(c,null,2),{flag:'wx',mode:0o600})
    fs.renameSync(temp,target)
    records.set(c.id,c)
  }
  function readProgress(){
    const out={}
    for(const c of [...builtins,...records.values()]){
      const saved=state.get('read.'+c.id,{done:[],index:0})
      const tasks=state.get('course1.'+c.id)?.done||[]
      const bayDone=c.id==='bay'?state.get('windward-bay.1')?.done||[]:[]
      const done=c.chapters.flatMap((x,i)=>saved.done.includes(i)||tasks.includes(x.key)||bayDone.includes(x.key)?[i]:[])
      out[c.id]={index:saved.index,done}
    }
    return out
  }
  async function exportFile(m,note){
    if(exporting)throw Error('上一份文件仍在导出。')
    const c=find(m.id),type=m.format
    if(!c&&!['pdf','template'].includes(type))throw Error('请重新选择课程。')
    const stage=type==='stage'&&c?.id==='strek'&&Number.isInteger(m.index)&&c.artwork[m.index]
    const ext=stage?'json':{json:'json',template:'json',pdf:'pdf',zip:'zip',offline:'html'}[type]
    if(!ext)return
    exporting=true
    try{
      const name=stage?stage+'.strek':type==='template'?'砺石制课模板':c?c.title.replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').slice(0,64):'砺石编程教程'
      const dst=await v.window.showSaveDialog({title:'保存'+ext.toUpperCase(),defaultUri:v.Uri.file(path.join(exportsDir,name+'.'+ext)),filters:{[ext.toUpperCase()]:[ext]}})
      if(!dst)return note('已取消导出。')
      if(dst.scheme!=='file'||path.extname(dst.fsPath).toLowerCase()!=='.'+ext)throw Error('请使用 .'+ext+' 文件扩展名。')
      note(type==='pdf'?'正在本机排版 PDF…':'正在准备下载…')
      const content=stage?fs.readFileSync(path.join(__dirname,'strek/art',stage+'.strek.json')):type==='pdf'?await pdf(c?[c]:builtins):type==='json'?JSON.stringify(c,null,2):
        type==='offline'?page([c]):type==='template'?JSON.stringify({version:1,track:'JavaScript',level:'零基础',sources:[],...schema},null,2):
        zip({...source(c,c.id==='bay'?state.get('windward-bay.1')?.drafts:{}),'教程.html':page([c])})
      await v.workspace.fs.writeFile(dst,Buffer.from(content))
      note('已保存到 '+dst.fsPath)
    }finally{exporting=false}
  }
  function show(select=''){
    if(panel){panel.reveal();refresh(select);return}
    const p=panel=v.window.createWebviewPanel('knox.courses','课程工坊',v.ViewColumn.One,{enableScripts:true,retainContextWhenHidden:true,localResourceRoots:[]})
    const trusted=new Set()
    let ready=false,initial=select,closed=false,recovery
    const send=(type,fields)=>{if(!closed)p.webview.postMessage({type,...fields})}
    const note=(text,error=false)=>send('notice',{text,error})
    refresh=(target,reset)=>{
      if(!ready){if(target!==undefined)initial=target;return}
      readCourses()
      const profiles=services.profiles.list().filter(x=>x.kind!=='cli').map(({id,name,model,kind,protocol,effort,web,persistent,address,endpoint})=>({id,name,model,kind,protocol,effort,web,persistent,address,endpoint}))
      send('library',{custom:[...records.values()].reverse(),profiles,current:services.current()?.id,select:target,progress:readProgress(),reset})
    }
    async function handle(m){
      const c=find(m.id)
      switch(m.act){
        case 'ready':ready=true;return refresh(initial)
        case 'back':return back()
        case 'connect':return services.connect()
        case 'cancel':controller?.abort(Error('已停止制课，没有覆盖旧课程。'));return
        case 'source':
          if(c?.sources.includes(m.url)||c?.id==='strek'&&(c.chapters.some(x=>x.origin===m.url)||c.research.some(row=>row[1]===m.url)))return v.env.openExternal(v.Uri.parse(publicURL(m.url).href))
          return
        case 'export':return exportFile(m,note)
        case 'copy':if(c?.chapters[m.index])return v.env.clipboard.writeText(c.chapters[m.index].example);return
        case 'reading':{
          if(!c||!Array.isArray(m.data?.done))return
          const done=c.chapters.flatMap((x,i)=>m.data.done.includes(i)?[i]:[])
          const index=Number.isInteger(m.data.index)&&c.chapters[m.data.index]?m.data.index:0
          return state.update('read.'+c.id,{index,done})
        }
        case 'academy':return require('../academy')(v,context,m.id)
        case 'game':return bay.open()
        case 'launchStrek':
          if(c?.id!=='strek')return
          await require('./strek-host').launch(v.env.appRoot)
          return note('已打开原版 Strek。点顶部磁铁旁的箭头，勾选 Show grid。')
        case 'strekCode':
          if(c?.id!=='strek'||!Number.isInteger(m.index)||!c.chapters[m.index])return
          openStrekCode??=require('./strek-host').reader(v,context)
          return openStrekCode(c.chapters[m.index])
        case 'strekRun':{
          const sendResult=fields=>send('strekResult',{ticket:m.ticket,...fields})
          const lesson=c?.id==='strek'&&Number.isInteger(m.index)&&c.chapters[m.index]
          if(lesson?.kind!=='strek')return sendResult({error:'请先打开Strek 课程。'})
          if(controller)return sendResult({error:'已有任务运行中，请稍后重试。'})
          const work=controller=new AbortController()
          try{
            if(!await confirmRun('rust',trusted))return sendResult({error:'已取消，代码仍在编辑区。'})
            const result=await require('../run').run('rust',lesson,m.code,work.signal,local.base())
            sendResult({result})
          }catch(e){sendResult({error:redact(e.message)})}
          finally{if(controller===work)controller=undefined}
          return
        }
        case 'practice':{
          const lesson=c?.chapters[m.index]
          if(lesson?.kind==='native')return practice(c.id,lesson.key)
          if(lesson?.kind==='bay')return bay.lesson(m.index)
          return
        }
        case 'generate':{
          if(controller)throw Error('正在制课，请稍候。')
          const work=controller=new AbortController()
          try{
            let {c,key}=await services.profiles.resolve(m.options.profile)
            if(c.kind==='cli'||c.missingKey)throw Error('请先在连接 AI 中填写该连接的密钥。')
            if(m.options.override==='on'){
              const modelId=String(m.options.unitModel||'').trim()
              if(!modelId||modelId.length>200||strata.matches(c)&&modelId!==c.model)throw Error('请核对本次制课的模型 ID。')
              // The one-off choice has no authority to change endpoint, key, or saved settings.
              ;({c,key}=await services.profiles.prepare({...c,editId:c.id,modelId,effort:m.options.unitEffort,persistent:false}))
            }
            if(strata.matches(c)&&!v.workspace.isTrusted&&v.workspace.workspaceFolders?.length)throw Error('请在空窗口或可信工作区中启动本机模型。')
            const result=await generate(m.options,{c,key,local,signal:work.signal,note})
            work.signal.throwIfAborted()
            store(result.course);refresh(result.course.id)
            note('课程已保存到本机。'+(result.course.sources.length?'附有 '+result.course.sources.length+' 个参考来源。':'')+(result.repaired?'已在本机修正 JSON 格式。':'')+(result.usage?'本次模型返回用量 '+result.usage+' tokens。':'')+'请核对示例与检查结果。')
          }catch(e){
            if(!e.draft)throw e
            recovery=e.draft.meta
            send('draft',{text:e.draft.text,reason:e.message})
          }finally{if(controller===work)controller=undefined;send('idle')}
          return
        }
        case 'salvage':{
          if(controller||!recovery||typeof m.text!=='string')return
          const {course,repaired}=validate(m.text,recovery)
          store(course);recovery=undefined
          send('recovered');refresh(course.id)
          note('已在本机校验并保存 '+course.chapters.length+' 章。'+(repaired?'已修正 JSON 格式，请核对代码。':'')+'没有再次请求模型。')
          return
        }
        case 'save':{
          if(builtins.some(x=>x.id===m.course?.id)){
            const next=custom(m.course)
            store(next);refresh(next.id);note('已保存独立教程，原课与进度不变。');return
          }
          const old=records.get(m.course?.id)
          if(!old)throw Error('课程已移除，请重新导入。')
          const next=custom(m.course,old.id)
          const reset=next.chapters.length!==old.chapters.length||next.chapters.some((x,i)=>x.title!==old.chapters[i].title)
          store(next)
          if(reset)await state.update('read.'+next.id,undefined)
          refresh(next.id,reset?next.id:undefined);note('已保存课程。'+(reset?'章节已调整，已重置此课的阅读标记。':''));return
        }
        case 'delete':{
          if(!records.has(m.id))return
          const yes=await v.window.showWarningMessage('从本机移除「'+c.title+'」？',{modal:true,detail:'已导出的文件不会受影响。'},'移除')
          if(yes==='移除'){fs.unlinkSync(file(c.id));await state.update('read.'+c.id,undefined);refresh('',c.id)}
          return
        }
        case 'import':{
          const [uri]=await v.window.showOpenDialog({defaultUri:v.Uri.file(exportsDir),filters:{'课程 JSON':['json']},canSelectMany:false,openLabel:'导入课程'})||[]
          if(!uri)return
          if((await v.workspace.fs.stat(uri)).size>1500000)throw Error('请选择不超过 1.5 MB 的课程 JSON 文件。')
          let raw
          try{raw=JSON.parse(Buffer.from(await v.workspace.fs.readFile(uri)).toString('utf8').replace(/^\ufeff/,''))}catch{throw Error('无法解析 JSON，请检查引号和逗号。')}
          if(builtins.some(x=>x.id===raw?.id&&JSON.stringify(x)===JSON.stringify(raw)))return refresh(raw.id)
          const next=custom(raw)
          store(next);refresh(next.id);note('已作为新课导入，没有覆盖现有教程。');return
        }
      }
    }
    p.webview.onDidReceiveMessage(m=>handle(m).catch(e=>note(redact(e.message),true)))
    p.onDidChangeViewState(()=>{if(ready&&p.visible&&!closed)refresh()})
    p.onDidDispose(()=>{closed=true;if(panel===p){controller?.abort();panel=undefined}})
    p.webview.html=page(builtins,true)
  }
  return show
}
