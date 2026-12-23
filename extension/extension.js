'use strict'
const v=require('vscode')
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {randomUUID}=require('node:crypto')
const project=require('./project'),store=require('./store'),runner=require('./runner')
const api=require('./api'),cli=require('./discovery')
const workbench=require('./workbench')
const folders=require('./folders')
const strata=require('./strata'),classroom=require('./learn/host')
const {projectId}=require('./tools')
const cmd=v.commands.executeCommand
const main='knox.main'
let shutdown

async function activate(context){
  const {globalState:g,workspaceState:ws,secrets,subscriptions:subs}=context
  try{
    folders.prepare()
  }catch(e){
    v.window.showWarningMessage('无法创建 Knox 目录。请检查 '+(e.path||folders.home)+' 的写入权限或是否有同名文件。现有项目仍可打开。')
  }
  if(v.env.appName==='Knox IDE'&&!g.get('folderDefaults')&&fs.existsSync(folders.projects)){
    const dialog=v.workspace.getConfiguration('files.dialog')
    try{
      if(dialog.inspect('defaultPath')?.globalValue===undefined)
        await dialog.update('defaultPath',folders.projects,v.ConfigurationTarget.Global)
      await g.update('folderDefaults',true)
    }catch{v.window.showWarningMessage('未能设置编辑器的默认打开位置。仍可在砺石中创建项目。')}
  }
  const local=strata.service(context,v)
  const folder=v.workspace.workspaceFolders?.[0]
  const root=folder?.uri.scheme==='file'?fs.realpathSync(folder.uri.fsPath):''
  const dirty=name=>v.workspace.textDocuments.some(d=>d.isDirty&&d.uri.scheme==='file'&&
    path.normalize(d.uri.fsPath).toLowerCase()===path.join(root,name).toLowerCase())
  let currentKey=""
  const id=projectId(root)
  const dir=path.join(context.globalStorageUri.fsPath,'history',id)
  const history=store.create(dir,root,dirty)
  let task=history.tasks[0],panel,server,controller,test,approval,execution,working=false,closed=false
  let connection=strata.initial(g.get('connection'),local.available(),g.get('forgotten')),tools=[],attachments=[],ready=false,connectOnReady=false
  const profiles=require('./profiles')(context,connection)
  connection=await profiles.init()
  if(connection)({c:connection,key:currentKey}=await profiles.resolve(connection.id))
  let yolo=process.env.KNOX_YOLO==='1'&&v.workspace.isTrusted
  const learned={profiles,current:()=>connection,connect:()=>cmd('knox.connection'),yolo:()=>yolo&&v.workspace.isTrusted&&ws.get('role')!=='审查'}
  const learn=classroom(context,local,open,learned)
  let mode=root?ws.get('mode',task?'solo':'home'):'home'
  const incoming=g.get('incoming')
  let parentTask
  let draft=ws.get('draft','')
  if(incoming?.root===root&&Date.now()-incoming.time<90000){
    if(typeof incoming.yolo==='boolean')yolo=incoming.yolo&&v.workspace.isTrusted
    draft=incoming.draft
    await g.update('incoming',undefined)
    await ws.update('draft',draft)
  }
  let recent=g.get('recent',[])
  if(root){
    recent=[{name:path.basename(root),path:root},...recent.filter(x=>x.path!==root)].slice(0,6)
    await g.update('recent',recent)
  }
  let parent=folders.projectParent(g.get('parent'))
  const post=(type,value,other)=>{if(ready)panel?.webview.postMessage({type,value,...other})}
  const notice=s=>post('notice',s)
  const sync=()=>{if(ready)post('state',{root,trusted:v.workspace.isTrusted,role:ws.get("role","开发"),skill:ws.get("skill")?.name,project:root?path.basename(root):'',mode,parent,draft,name:g.get('name'),
    recent:recent.filter(x=>x.path!==root),tasks:history.tasks.map(t=>({id:t.id,role:t.role,start:t.start,status:t.status,prompt:t.prompt.slice(0,300)})),
    task:store.view(task),connection,profiles:profiles.list(),yolo:learned.yolo(),tools,ctrlEnter:g.get('ctrlEnter',false),busy:!!controller,approval:approval&&{id:approval.id,message:approval.message},
    deviceAvailable:require('./openai-device').available,strataMac:process.platform==='darwin'&&process.arch==='arm64',strataOwned:local.owned(),strataSelected:strata.matches(connection),
    attachments:attachments.map(a=>a.path),url:server?.url||''})}
  const persist=()=>{if(task)history.save(task);sync()}
  const log=(text,detail,test,tool)=>{store.record(task,api.redact(text,currentKey),api.redact(detail,currentKey),test,tool);persist()}
  const ok=async(message,detail,yes='继续')=>await v.window.showWarningMessage(message,{modal:true,detail},yes)===yes
  const authorize=async(...args)=>learned.yolo()||ok(...args)
  async function scan(){
    tools=await cli.scan(g.get('manual',[]))
    sync()
  }
  function stop(){
    if(!controller||controller.signal.aborted)return
    task.status='正在停止'
    log('已请求停止，等待后端退出。')
    controller.abort(new Error('用户已停止'))
    approval?.resolve(false)
  }
  function ask(message){
    message=api.redact(message,currentKey)
    if(controller.signal.aborted||approval)return Promise.resolve(false)
    return new Promise(resolve=>{
      const token=randomUUID()
      approval={id:token,message,resolve:allow=>{
        if(approval?.id!==token)return
        approval=undefined
        task.status=controller.signal.aborted?'正在停止':'执行中'
        if(!allow)task.denied=true
        log(allow?'批准一次':'已拒绝',message,false,token)
        resolve(allow)
      }}
      task.status='等待确认'
      log('等待确认',message,false,token)
    })
  }
  async function preview(auto=false){
    if(!root||!v.workspace.isTrusted){if(!auto)throw Error('请先打开并信任项目。');return}
    if(auto&&!fs.existsSync(path.join(root,'index.html')))return
    if(!server)server=await project.preview(root)
    else server.url=server.url.split('?')[0]+'?v='+Date.now()
    sync()
    if(!auto||mode!=='ide')post('tab','preview')
  }
  const documents=new Map()
  const virtual=(name,content)=>{
    const uri=v.Uri.from({scheme:'knox',path:'/'+randomUUID()+'/'+name})
    documents.set(uri.toString(),content??'')
    return uri
  }
  subs.push(v.workspace.registerTextDocumentContentProvider('knox',{provideTextDocumentContent:u=>documents.get(u.toString())||''}))
  async function review(m){
    if(!task||m.id!==task.id||controller||!root)throw Error('请先等待当前任务结束或刷新任务。')
    const c=task.changes[m.i]
    if(m.act==='diff'||m.act==='compare'){
      const left=virtual(c.path,c.before)
      if(m.act==='compare'){
        await cmd('vscode.diff',left,v.Uri.file(project.safe(root,c.path)),c.path+' · 原始 ↔ 当前',{preview:false})
      }
      return cmd('vscode.diff',left,virtual(c.path,c.after),c.path+' · 原始 ↔ AI 建议',{preview:false})
    }
    if(!v.workspace.isTrusted)throw Error('请先信任当前项目。')
    if(m.act==='undo'){
      if(!await ok('撤销本轮已应用的全部改动？','也会撤销已保留的部分。后续编辑和冲突文件会跳过。','撤销本轮'))return
      for(const change of task.changes)if(change.status==='已应用')project.review(root,change,'reject',null,dirty)
    }else project.review(root,c,m.act,m.hunk,dirty)
    const conflicts=task.changes.filter(x=>x.status==='冲突').length
    log(({apply:'应用建议',keep:'保留改动',reject:'拒绝改动',undo:'撤销本轮'})[m.act]+' · '+(c?.path||task.changes.length+' 个文件')+(conflicts?' · '+conflicts+' 个冲突':''))
    if(conflicts)notice('检测到后续编辑，已保留当前内容。请打开「三方对比」。')
    if(server){
      if(fs.existsSync(path.join(root,'index.html')))server.url=server.url.split('?')[0]+'?v='+Date.now()
      else{server.close();server=undefined}
      sync()
    }
  }
  async function layout(next){
    if(!panel)return
    mode=next
    await ws.update('mode',mode)
    sync()
    if(mode==='ide'){
      const editors=v.window.visibleTextEditors
      const existing=editors.find(e=>e.viewColumn===1)
      if(panel.viewColumn!==2)panel.reveal(v.ViewColumn.Two,true)
      if(!existing&&root){
        const file=[...(task?.changes||[]).map(c=>c.path),'index.html','README.md','package.json',
          ...fs.readdirSync(root).filter(x=>/\.(js|ts|py|md|txt|html|css)$/.test(x))].find(n=>project.valid(n)&&fs.existsSync(path.join(root,n)))
        if(file)await v.window.showTextDocument(v.Uri.file(project.safe(root,file)),{viewColumn:1,preserveFocus:true,preview:false})
      }
      await cmd('workbench.view.explorer')
      if(v.window.tabGroups.all.length===2)await cmd('vscode.setEditorLayout',{orientation:0,groups:[{size:0.61},{size:0.39}]})
      panel?.reveal(v.ViewColumn.Two)
    }else{
      panel.reveal(v.ViewColumn.One)
      await cmd('workbench.action.closeSidebar')
    }
    post('focus')
  }
  async function start(m){
    if(working||controller||!connection)return
    if(test)throw Error('请先完成信源设置。')
    if(!root||!v.workspace.isTrusted||v.workspace.workspaceFolders?.length!==1)throw Error('请先打开并信任一个本地项目文件夹。')
    if(!m.prompt.trim()||!['read','edit','auto','yolo'].includes(m.permission))throw Error('请检查任务与权限。')
    if(m.permission==='yolo'&&!yolo)throw Error('请先在本窗口主动选择 YOLO 模式。')
    working=true
    const c=connection
    const resume=m.resume&&task?.id===m.resume&&c.tool==='codex'&&task.connection===c.id?task.external:undefined
    const role=ws.get('role','开发')
    if(role==='审查')m.permission='read'
    let temp
    try{
      if(m.resume&&!resume)throw Error('原会话不可用，请带摘要继续。')
      if(c.kind!=='local'&&m.permission!=='yolo'){
        const dest=c.kind==='cli'?c.path:api.endpoint(c).url
        const note=c.kind==='cli'?'外部 CLI 沿用自己的登录、工具与权限，可能访问其他文件或网络。':'模型按需读取项目文件、规则和命令输出。'+(c.web?' 已开启联网，搜索可能额外计费。':'')
        const cost=c.persistent?'Persistent 最长 24 小时，OpenAI 会保存回复，可能消耗大量额度。':
          c.tool==='codex'&&c.effort==='persistent'?'Persistent 会持续处理任务，请保持窗口打开，可能消耗大量额度。':'可能消耗对应额度。'
        if(!await ok(resume?'核验并续接所选 Codex 会话？':'向所选工具发送本次任务？',c.source+'\n'+dest+'\n'+note+' '+cost,'发送任务')){post('ready');return}
      }
      if(c.kind==='cli'&&m.permission==='auto')throw Error('CLI 不能使用内置自动执行权限。')
      const key=c.hasKey?await secrets.get(c.id):''
      if(c.hasKey&&!key)throw Error('无法读取密钥，请重新连接。')
      if(key&&m.prompt.includes(key))throw Error('任务包含当前连接的密钥，请先移除。')
      const extra=workbench.instructions(ws,root)
      temp=fs.mkdtempSync(path.join(os.tmpdir(),'knox-'))
      task=history.add(m.prompt,c,m.permission)
      task.role=role;task.parent=parentTask;parentTask=undefined
      controller=new AbortController()
      task.status='执行中'
      draft=''
      await ws.update('draft','')
      post('ready',null,{clear:true})
      if(mode==='home')await layout(ws.get('lastMode','solo'))
      const files=[...extra,...attachments]
      attachments=[]
      const clean=s=>api.redact(s,key).replaceAll(temp,'〈项目副本〉')
      log('准备项目 → 执行任务 → 核对差异')
      const approve=m.permission==='yolo'?async message=>{
        controller.signal.throwIfAborted()
        log('YOLO · 自动批准',message)
        return true
      }:ask
      if(m.permission==='yolo')log('YOLO · 将自动批准本轮操作',c.source)
      const ctx={dir:temp,root,c,key,resume,permission:m.permission,prompt:m.prompt,attachments:files,dirty,ask:approve,rules:ws.get('rules',true),
        signal:controller.signal,log:(s,d,test,id)=>log(clean(s),clean(d),test,id),
        answer:s=>{task.answer=clean(s).slice(-50000);task.last=Date.now();persist()},
        usage:u=>{task.usage=u;persist()},session:(id,model)=>{task.external=id;task.model=model;persist()},
        receipt:r=>{
          task.receipt=r
          if(r.status==='mismatch')log('请核对模型或强度 · 返回值与请求不同',[r.model,r.effort,'→',r.routedModel||r.returnedModel,r.routedModel?'':r.returnedEffort].join(' '))
          else persist()
        },
        pending:id=>{task.pending=id;persist()},
        checkpoint:changes=>{task.changes=changes;persist()}}
      if(strata.matches(c))await local.ensure(controller.signal,log)
      execution=runner.run(ctx)
      const changes=await execution
      controller.signal.throwIfAborted()
      task.status=task.denied?'已结束（有拒绝项）':ctx.commandFailed?'已结束（最后一条命令失败）':
        !changes.length&&!task.events.some(e=>e.test)?'仅回复':'成功'
      if(task.denied)log('存在未授权操作，仅以上方真实记录与文件为准。')
      log('执行结束 · '+changes.length+' 个文件改动')
      if(changes.length&&mode!=='ide')post('tab','changes')
      if(!closed)await preview(true).catch(e=>notice(e.message))
    }catch(e){
      if(!controller)throw e
      task.status=controller.signal.aborted?'已停止':/超时|中断|失联|意外退出/.test(e.message)?'失联':'失败'
      log(task.status+' · '+api.redact(e.message,currentKey))
      if(task.changes.length)post('tab','changes')
      if(!draft&&!closed){draft=task.prompt;await ws.update('draft',draft);post('draft',draft)}
    }finally{
      if(temp)try{fs.rmSync(temp,{recursive:true,force:true,maxRetries:2})}catch{notice('临时副本仍被占用，请在关闭相关程序后清理：'+temp)}
      working=false;controller=undefined;approval=undefined;execution=undefined
      persist()
      post('ready')
    }
  }
  async function selectRoot(target,value){
    if(controller||working)throw Error('请先停止当前任务。')
    const real=fs.realpathSync(target)
    if(!fs.statSync(real).isDirectory())throw Error('请选择项目文件夹。')
    if(real===root)return
    await g.update('incoming',{draft:api.redact(value,currentKey),root:real,time:Date.now(),yolo:learned.yolo()})
    await cmd('vscode.openFolder',v.Uri.file(real),{forceReuseWindow:true})
  }
  async function pick(directory,label){
    return (await v.window.showOpenDialog({canSelectFiles:!directory,canSelectFolders:directory,canSelectMany:false,
      defaultUri:directory?v.Uri.file(parent):undefined,openLabel:label}))?.[0]?.fsPath
  }
  async function create(m){
    const name=m.name.trim()
    if(!project.valid(name)||/[\/<>*?"|]/.test(name)||name.length>70)throw Error('请填写有效的项目名称。')
    const folder=path.join(parent,name)
    if(fs.existsSync(folder))throw Error('同名路径已存在，请改名或选择「打开项目」。')
    fs.mkdirSync(parent,{recursive:true})
    fs.mkdirSync(folder)
    await selectRoot(folder,m.draft??m.prompt)
  }
  async function save(c,key){
    connection=await profiles.save(c,key)
    currentKey=c.device?'':key||''
    sync()
    post('connected')
  }
  let codexDraft,acpDraft
  async function editCodex(c,fresh=false,quick){
    if(working||controller||test)throw Error('请先停止当前操作。')
    if(c?.kind!=='cli'||c.tool!=='codex')throw Error('请重新选择 Codex CLI 连接。')
    const token=randomUUID(),op=new AbortController()
    test=op
    codexDraft=undefined
    post('codexLoading',{token,c,fresh,quick})
    try{
      let rows=[],warning=''
      try{rows=await require('./cli').codexModels(c,op.signal)}
      catch{warning='无法读取模型列表。请检查 CLI 版本与登录状态，或使用默认配置、手填模型 ID。'}
      if(op.signal.aborted)return
      codexDraft={token,c,rows,quick}
      post('codexReady',{token,rows,warning,quick})
    }finally{if(test===op)test=undefined}
  }
  async function quickChange(m){
    const c=connection
    if(working||controller||test||!c||m.id!==c.id||c.missingKey)throw Error('请重新选择当前信源。')
    if(m.act==='quickModels'&&c.tool==='codex')return editCodex(c,false,m.quick)
    const op=test=new AbortController()
    try{
      if(m.act==='quickModels'){
        if(require('./cli').isAcp(c)){
          const acp=await require('./cli').acpModels(c,op.signal)
          if(!op.signal.aborted){
            acpDraft={c,acp,quick:m.quick}
            post('quickModels',{quick:m.quick,acp})
          }
          return
        }
        if(c.kind==='cli')throw Error('此工具使用自己的模型列表。')
        const ids=await api.models(c,currentKey,op.signal)
        if(!op.signal.aborted)post('quickModels',{quick:m.quick,ids})
      }else if(c.kind!=='cli'){
        if(strata.matches(c)&&c.model!==m.model)throw Error('请另设本地模型信源。')
        connection=await profiles.tune(c.id,m.model,m.effort)
        sync();post('connected')
      }else if(c.tool==='codex'){
        if(!codexDraft||codexDraft.c!==c||!m.quick||codexDraft.quick!==m.quick||codexDraft.token!==m.token)
          throw Error('模型列表已过期，请重新选择。')
        await save(require('./cli').codexSelection(c,codexDraft.rows,m.model,m.effort))
        codexDraft=undefined
      }else{
        const acp=acpDraft?.c===c&&acpDraft.quick===m.quick?acpDraft.acp:undefined
        await save(require('./cli').toolSelection(c,m.model,m.effort,acp))
        acpDraft=undefined
      }
    }catch(e){
      if(!op.signal.aborted)post('quickError',{quick:m.quick,message:api.redact(e.message,currentKey)})
    }finally{if(test===op)test=undefined}
  }
  async function switchProfile(m){
    if(working||controller||test)throw Error('请先停止当前操作。')
    if(m.act==='switch'){
      const selected=await profiles.resolve(m.id)
      await profiles.select(m.id)
      connection=selected.c;currentKey=selected.key
      sync()
      if(connection.missingKey)post('refill',connection)
      else post('connected')
    }else{
      const id=m.act==='forget'?connection?.id:m.id
      if(profiles.list().find(c=>c.id===id)?.device&&!await ok('移除个人 GPT 连接？','将删除本机钥匙串中的 OpenAI 密钥。使用同一密钥的旧版应用也会失去该连接。','移除连接'))return
      if(!id)return
      await profiles.remove(id)
      if(id===connection?.id){connection=undefined;currentKey=''}
      sync();notice('已删除这条连接，其余连接与项目记录不受影响。')
    }
  }
  async function connectionAction(m){
    if(working||controller||test)throw Error('请等待正在进行的操作结束。')
    const {c,key}=await profiles.prepare(m.config)
    if(m.act!=='models'&&!c.model)throw Error('请填写模型 ID。')
    if(m.act==='save'){
      if(c.device&&key&&m.config.editId&&!await ok('替换本机的个人 GPT 密钥？','原来的钥匙串项目会被更新。其他连接不受影响。','替换密钥'))return
      return save(c,key)
    }
    test=new AbortController()
    post('testing',true)
    notice(c.device&&!key?'正在请求 OpenAI。若 macOS 弹出授权提示，请核对访问程序为 KnoxOpenAI。':'正在连接…')
    try{
      if(m.act==='sample'){
        if(strata.matches(c)&&!key)await local.ensure(test.signal,notice)
        const result=await api.sample(c,key,test.signal)
        post('sample',result)
      }else if(m.act==='models'){
        const list=await api.models(c,key,test.signal)
        post('models',list);notice('已读取 '+list.length+' 个模型。')
      }else{
        const lines=[]
        if(strata.matches(c)&&!key)await local.ensure(test.signal,notice)
        await api.probe(c,key,test.signal,s=>{lines.push(s);notice(api.redact(lines.join('\n'),key))})
      }
    }catch(e){notice(test.signal.aborted?'测试已停止。':api.redact(e.message,key))}
    finally{test=undefined;post('testing',false)}
  }
  async function handle(m){
    switch(m.act){
      case 'ready':
        ready=true;sync()
        if(mode==='solo'&&task&&!controller&&!server&&v.workspace.isTrusted&&root&&fs.existsSync(path.join(root,'index.html')))preview(true).catch(e=>notice(e.message))
        if(connectOnReady){connectOnReady=false;post('connect')}
        if(history.broken)notice('有 '+history.broken+' 条记录无法解析，原文件已保留。')
        return
      case 'draft':draft=m.value.slice(0,50000);return ws.update('draft',api.redact(draft,currentKey))
      case 'trust':return cmd('workbench.trust.manage')
      case 'yolo':
        if(working||controller)throw Error('任务结束后才能切换模式。')
        if(m.enabled&&!v.workspace.isTrusted){sync();throw Error('请先信任当前项目，或使用独立 YOLO 启动器。')}
        yolo=m.enabled===true;sync();return
      case 'extensions':return cmd('workbench.view.extensions')
      case 'vsix':{
        const files=await v.window.showOpenDialog({filters:{'VS Code 扩展':['vsix']},canSelectMany:false,openLabel:'安装扩展'})
        if(files?.length)await cmd('workbench.extensions.installExtension',files[0])
        return
      }
      case 'name':return g.update('name',m.value)
      case 'shortcut':return g.update('ctrlEnter',m.value)
      case 'new':return selectNew(m)
      case 'choose':{const path=await pick(true,'选择保存位置');if(path){parent=path;await g.update('parent',path);sync()}return}
      case 'open':{const path=await pick(true,'打开项目');if(path)await selectRoot(path,m.draft);return}
      case 'recent':if(recent.some(r=>r.path===m.path))await selectRoot(m.path,draft);return
      case 'create':return create(m)
      case 'learn':return learn()
      case 'courses':return learn.courses()
      case 'strata':{
        if(working||test)throw Error('请等待当前操作结束。')
        test=new AbortController()
        post('testing',true,{loadingStrata:true})
        try{
          await local.ensure(test.signal,notice)
          const saved=profiles.list().find(x=>x.id==='knox-strata'&&strata.matches(x))
          await save(saved||{...api.config(strata.defaults),id:'knox-strata'},'')
        }catch(e){notice(test.signal.aborted?'已取消连接。':e.message)}
        finally{test=undefined;post('testing',false);sync()}
        return
      }
      case 'unload':
        if(working||test)throw Error('请等待当前操作结束。')
        if(local.owned()){local.stop();post('unloading');notice('已请求退出本窗口启动的 Strata，下次发送任务时会按需启动。')}
        else notice('请在启动 Strata 的窗口关闭服务。')
        return
      case 'tools':
        if(working)throw Error('请先停止当前任务。')
        return workbench.menu({root,context,task,recent,changed:()=>{if(ws.get('role')==='审查')yolo=false;sync()},ok:authorize,
          select:async id=>{await handle({act:'select',id});await layout('solo')},
          attach:x=>{attachments.push(x);sync()},subtask:(id,value)=>{parentTask=id;post('draft',value)}})
      case 'home':return layout('home')
      case 'solo':case 'ide':await ws.update('lastMode',m.act);return layout(m.act)
      case 'send':if(!root){if(folder)throw Error('仅支持本地项目。');return create(m)}return start(m)
      case 'stop':return stop()
      case 'cancelPending':{
        if(working||!task?.pending)return
        const saved=task
        const {c,key}=await profiles.resolve(saved.connection)
        if(c.missingKey)throw Error('请先在原来的连接中补填密钥。')
        const status=await api.stopPending(c,key,saved.pending)
        saved.pending=undefined
        store.record(saved,'已确认上次后台请求结束 · '+status,'未重新执行任务。')
        history.save(saved);sync();notice('已确认后台请求结束 · '+status)
        return
      }
      case 'decide':if(m.id===approval?.id)approval?.resolve(m.allow===true);return
      case 'diff':case 'compare':case 'reject':case 'apply':case 'keep':case 'undo':return review(m)
      case 'preview':return preview()
      case 'external':if(server)await v.env.openExternal(v.Uri.parse(server.url));return
      case 'copy':if(task){await v.env.clipboard.writeText(store.summary(task));notice('已复制任务摘要。')}return
      case 'retry':if(task&&!controller)post('draft',store.summary(task)+'\n请先核对当前文件，再继续未完成的步骤。');return
      case 'select':
        if(controller)throw Error('当前有任务执行中。')
        task=history.tasks.find(t=>t.id===m.id)||task
        for(const c of task?.changes||[])project.reconcile(root,c,dirty)
        sync();return
      case 'clear':
        if(!controller&&await ok('清除本项目历史？','会清除本地任务和撤销记录，保留项目文件。','清除')){
          history.clear();task=undefined;documents.clear();sync()
        }return
      case 'attach':{
        if(!root)throw Error('请先打开项目。')
        const file=await pick(false,'添加到任务')
        if(file){
          const name=path.relative(root,file).split(path.sep).join('/')
          project.read(root,name);attachments.push({path:name});sync()
        }return
      }
      case 'remove':attachments.splice(m.index,1);sync();return
      case 'scan':return scan()
      case 'docs':if(Object.hasOwn(cli.docs,m.kind))await v.env.openExternal(v.Uri.parse(cli.docs[m.kind]));return
      case 'locate':{
        const path=await pick(false,'选择可信程序')
        if(path){await g.update('manual',[{kind:m.kind,path},...g.get('manual',[])]);await scan()}
        return
      }
      case 'login':{
        const item=tools.find(t=>t.path===m.path&&t.status==='待登录')
        if(!item||!['codex','claude'].includes(item.kind)||working)return
        if(!await authorize('在终端中运行官方登录流程？',item.path,'打开'))return
        const [program,args]=cli.invocation(item.path,item.kind==='codex'?['login']:['auth','login'])
        v.window.createTerminal({name:cli.names[item.kind]+' 登录',cwd:os.homedir(),shellPath:program,shellArgs:args}).show()
        return
      }
      case 'editCodex':return editCodex(profiles.list().find(c=>c.id===m.id))
      case 'saveCodex':{
        if(working||controller||test||!codexDraft||codexDraft.quick||m.token!==codexDraft.token)throw Error('请重新打开 Codex CLI 设置。')
        const {c,rows}=codexDraft
        const entry=require('./cli').codexSelection(c,rows,m.model,m.effort)
        await save(entry)
        codexDraft=undefined
        return
      }
      case 'cli':{
        const item=tools.find(x=>x.path===m.path&&x.kind===m.kind)
        if(!item||controller||working||test)return
        if(!await authorize('运行所选程序来检查版本和登录状态？',item.path+'\n请确认来源可信。'+(item.kind==='codex'?'将读取可用模型和强度。':'')+'不会发送对话内容。','检测'))return
        notice('正在检查…')
        try{
          const c={...await cli.check(item,m.model),id:randomUUID()}
          if(c.tool==='codex')return editCodex(c,true)
          await save(c)
        }finally{sync()}
        return
      }
      case 'local':
        for(const port of [18089,11434,1234,8080]){
          const url='http://127.0.0.1:'+port+'/v1'
          try{if((await fetch(url+'/models',{signal:AbortSignal.timeout(650),redirect:'error'})).ok){post('local',url);return}}catch{}
        }return
      case 'resolve':try{post('resolved',api.endpoint(m.config).url)}catch(e){post('resolved',e.message)}return
      case 'quickModels':case 'quickSave':return quickChange(m)
      case 'models':case 'test':case 'sample':case 'save':return connectionAction(m)
      case 'switch':case 'forget':case 'removeProfile':return switchProfile(m)
      case 'cancelTest':codexDraft=acpDraft=undefined;test?.abort();return
    }
  }
  async function selectNew(m){
    if(working)throw Error('请先停止当前任务。')
    const location=await pick(true,'选择新项目的上级目录')
    if(!location)return
    const name=await v.window.showInputBox({title:'新建项目',prompt:'项目名',value:'我的项目'})
    if(name){parent=location;await create({name,draft:m.draft})}
  }
  function bind(p){
    if(panel&&panel!==p)panel.dispose()
    panel=p
    ready=false
    const web=p.webview
    const asset=name=>v.Uri.joinPath(context.extensionUri,name)
    web.options={enableScripts:true,localResourceRoots:[context.extensionUri]}
    const vars={nonce:randomUUID(),origin:web.cspSource,choices:web.asWebviewUri(asset('model-options.js')),script:web.asWebviewUri(asset('ui.js')),style:web.asWebviewUri(asset('ui.css'))}
    web.onDidReceiveMessage(m=>handle(m).catch(e=>{notice(api.redact(e.message));post('ready')}))
    p.onDidDispose(()=>{if(panel===p){panel=undefined;ready=false;test?.abort()}})
    web.html=fs.readFileSync(asset('ui.html').fsPath,'utf8').replace(/\{\{(\w+)\}\}/g,(_,k)=>vars[k])
    scan().catch(e=>notice(e.message))
  }
  function open(){
    if(panel){panel.reveal(panel.viewColumn);post('focus');return}
    bind(v.window.createWebviewPanel(main,'Knox IDE',mode==='ide'?2:1,{retainContextWhenHidden:true,enableScripts:true}))
  }
  const register=(name,fn)=>subs.push(v.commands.registerCommand('knox.'+name,fn))
  register('open',open)
  register('learn',learn)
  register('courses',()=>learn.courses())
  register('vsix',()=>handle({act:'vsix'}))
  const academy=require('./learn/academy')
  register('academy',()=>academy(v,context,'web'))
  register('classic',()=>academy(v,context,'book'))
  register('yunxiu',()=>academy(v,context,'game'))
  register('bay',learn.bay)
  register('stop',stop)
  register('connection',()=>{open();if(ready)post('connect');else connectOnReady=true})
  register('attach',()=>{
    const e=v.window.activeTextEditor
    if(!e||e.selection.isEmpty)return
    const name=path.relative(root,e.document.fileName).split(path.sep).join('/')
    if(!root||!project.valid(name))return v.window.showErrorMessage('只能添加当前项目中的非私密文本。')
    attachments.push({path:name+' · 选区',content:e.document.getText(e.selection).slice(0,12000)})
    open();sync()
  })
  subs.push(v.workspace.onDidGrantWorkspaceTrust(sync))
  const status=v.window.createStatusBarItem(v.StatusBarAlignment.Left,1000)
  status.text='$(sparkle) 砺石';status.command='knox.open';status.tooltip='打开砺石工作台';status.show()
  subs.push(status,v.window.registerWebviewPanelSerializer(main,{deserializeWebviewPanel:async p=>bind(p)}))
  const restored=v.window.tabGroups.all.some(g=>g.tabs.some(t=>t.input instanceof v.TabInputWebview&&t.input.viewType.includes(main)))
  if(!restored)open()
  shutdown=()=>{closed=true;stop();test?.abort();local.stop();server?.close();return execution?.catch(()=>{})}
}
module.exports={activate,deactivate:()=>shutdown?.()}
