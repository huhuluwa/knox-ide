'use strict'
const host=acquireVsCodeApi(), $=id=>document.getElementById(id)
const send=(act,data={})=>host.postMessage({act,...data})
const show=(node,on)=>{node.hidden=!on}
const visible=(id,on)=>show($(id),on)
const action=name=>document.querySelector(`[data-act="${name}"]`)
const text=(id,value)=>{$(id).textContent=value??''}
const el=(name,value,cls)=>{
  const e=document.createElement(name)
  if(value!=null)e.textContent=value
  if(cls)e.className=cls
  return e
}
function button(label,handler,title){
  const b=el('button',label)
  b.onclick=handler
  if(title)b.title=title
  return b
}
const time=n=>new Date(n).toLocaleTimeString('zh-CN',{hour12:false})
const example='帮我做一个中文番茄钟，默认专注 25 分钟、休息 5 分钟。可以开始、暂停、继续和重置。切换深浅色以后，刷新页面还记得。做好后直接打开预览，并告诉我你测试了什么。'
let state={},route='',tab='preview',ctrlEnter=false,historyOpen=innerWidth>1000,resultsOpen=innerWidth>1000
let soloLayout={history:true,results:true}
let composing=false,submitting=false,first=true,lastTask='',lastSeq=0,lastFiles='',lastChannel='',lastMode='',lastUrl=''
const draft=$('draft')
function edit(value){
  draft.value=value
  send('draft',{value})
  draft.focus()
}
function submit(){
  if(composing||submitting||state.busy)return
  if(!draft.value.trim()){draft.focus();return}
  if(!state.connection||state.connection.missingKey){connect();return}
  if(!state.root && $('destination').hidden){destination();return}
  submitting=true
  send('send',{prompt:draft.value,permission:$('permission').value,name:$('name').value})
}
draft.addEventListener('compositionstart',()=>{composing=true})
draft.addEventListener('compositionend',()=>{composing=false})
draft.onkeydown=e=>{
  if(e.key!=='Enter'||e.isComposing||composing||e.keyCode===229||e.shiftKey||e.repeat)return
  if(ctrlEnter&&!e.ctrlKey&&!e.metaKey)return
  e.preventDefault()
  submit()
}
draft.oninput=()=>send('draft',{value:draft.value})
$('name').oninput=()=>send('name',{value:$('name').value})
function destination(){
  if(state.root){send('new',{draft:draft.value});return}
  visible('destination',true)
  if(draft.value.includes('番茄钟')&&$('name').value==='我的项目')$('name').value='专注计时器'

  $('send').firstChild.textContent='创建项目 '
  $('name').select()
  $('destination').scrollIntoView({block:'nearest'})
}
function selectTab(id){
  tab=id
  for(const b of document.querySelectorAll('[data-tab]')){
    b.classList.toggle('active',b.dataset.tab===tab)
    visible(b.dataset.tab,b.dataset.tab===tab)
  }
}
function columns(){
  const home=state.mode==='home'
  document.body.classList.toggle('home',home)
  for(const id of ['welcome','launch'])visible(id,home)
  visible('activity',!home)
  visible('history',!home&&historyOpen)
  visible('results',!home&&resultsOpen)
  show(action('example'),home)
  show(action('resume'),!!state.task?.external&&state.connection?.tool==='codex'&&state.task.connection===state.connection.id&&!home&&!state.busy)
  show(action('retry'),!!state.task&&!home&&!state.busy)
  for(const id of ['solo','ide'])action(id).classList.toggle('active',state.mode===id)
  visible('send',!state.busy)
  visible('stop',state.busy)
  if(state.role==='审查')$('permission').value='read'
  $('permission').disabled=!!state.busy||state.role==='审查'
  $('stop').disabled=state.task?.status==='正在停止'
  text('stop',$('stop').disabled?'正在停止':'停止')
}
function tasks(){
  $('tasks').replaceChildren()
  for(const t of state.tasks||[]){
    if(!t.prompt.includes($('query').value))continue
    const b=button(t.prompt.slice(0,40),()=>{
      if(innerWidth<=1000)historyOpen=false
      send('select',{id:t.id})
    },t.prompt.slice(0,300))
    b.append(el('small',(t.role||'开发')+' · '+t.status+' · '+new Date(t.start).toLocaleDateString('zh-CN')))
    b.classList.toggle('active',state.task?.id===t.id)
    $('tasks').append(b)
  }
  if(!$('tasks').childElementCount)$('tasks').append(el('p','暂无匹配的任务','empty'))
}
$('query').oninput=tasks
function eventNode(e){
  const node=el(e.detail?'details':'div',null,'event')
  const line=e.detail?el('summary'):node
  line.append(el('time',time(e.at)),document.createTextNode(e.text))
  if(e.detail)node.append(line,el('pre',e.detail))
  return node
}
function files(t){
  const changes=t?.changes||[]
  const version=JSON.stringify([state.busy,t?.id,changes.map(c=>[c.path,c.status,c.rejected,c.kept])])
  if(version===lastFiles)return
  lastFiles=version
  text('fileCount',changes.length+' 个文件')
  $('files').replaceChildren()
  action('undo').disabled=!changes.length||state.busy||!changes.some(c=>c.status==='已应用')
  for(const [i,c] of changes.entries()){
    const d=el('details'), controls=el('div',null,'row')
    d.open=changes.length<4
    d.append(el('summary',c.path+' · '+c.status))
    const operate=(act,hunk)=>send(act,{id:t.id,i,hunk})
    controls.append(button('查看差异',()=>operate('diff')))
    if(c.status==='冲突')controls.append(button('三方对比',()=>operate('compare')))
    if(c.status==='待应用')controls.append(button('应用到项目',()=>operate('apply')))
    if(c.status==='已应用'){
      controls.append(button('保留文件',()=>operate('keep')),button('拒绝文件',()=>operate('reject')))
    }
    d.append(controls)
    for(const [h,block] of c.hunks.entries()){
      const pre=el('pre')
      pre.append(el('span','@@ 第 '+block.line+' 行 @@\n','subtle'))
      if(block.old)pre.append(el('span','− '+block.old.trimEnd().split('\n').join('\n− ')+'\n','del'))
      if(block.new)pre.append(el('span','+ '+block.new.trimEnd().split('\n').join('\n+ '),'add'))
      d.append(pre)
      if(c.rejected.includes(h)||c.kept.includes(h))d.append(el('small',c.rejected.includes(h)?'已拒绝':'已保留'))
      else if(c.status==='已应用')d.append(button('保留此处',()=>operate('keep',h)),button('拒绝此处',()=>operate('reject',h)))
    }
    $('files').append(d)
  }
}
function activity(t){
  const thread=$('thread'),follow=thread.scrollHeight-thread.clientHeight-thread.scrollTop<52
  const changed=lastTask!==t?.id
  if(changed){
    lastTask=t?.id
    $('events').replaceChildren()
    $('tests').replaceChildren()
    lastSeq=0
  }
  text('prompt',t?.prompt||'开始一项新任务')
  showReceipt(t?.receipt)
  text('meta',t?`${t.status} · ${time(t.last)} · ${t.source} · ${t.usage||'用量暂无数据'}`:'可以添加文件或选区，再描述你的需求。')
  for(const e of t?.events||[]){
    if(e.seq<=lastSeq)continue
    lastSeq=e.seq
    $('events').append(eventNode(e))
    if(e.test){
      $('tests').querySelector('.empty')?.remove()
      const item=eventNode(e)
      item.open=true
      $('tests').append(item)
    }
  }
  if(!$('tests').childElementCount)$('tests').append(el('p','本轮尚无命令或测试结果。','empty'))
  text('answerSource',t?.answer?'模型回复 · '+(t.events.some(e=>e.test)?'请核对「测试」中的命令结果':'本轮没有命令测试记录'):'')
  text('answer',t?.answer)
  if(changed||follow)thread.scrollTop=thread.scrollHeight
  visible('approval',!!state.approval)
  text('impact',state.approval?.message)
  files(t)
}
function render(s){
  state=s
  if(first){
    draft.value=s.draft||''
    $('name').value=s.name||'我的项目'
    ctrlEnter=s.ctrlEnter
    text('shortcut',ctrlEnter?'Ctrl / ⌘ + Enter 发送':'Enter 发送 · Shift + Enter 换行')
    first=false
    draft.focus()
  }
  if(s.mode!==lastMode){
    if(lastMode==='solo'&&innerWidth>1000)soloLayout={history:historyOpen,results:resultsOpen}
    if(s.mode==='ide'||innerWidth<=1000){historyOpen=false;resultsOpen=false}
    else if(s.mode==='solo'){historyOpen=soloLayout.history;resultsOpen=soloLayout.results}
    lastMode=s.mode
  }
  columns()
  const c=s.connection
  text('crumb',s.project)
  text('lab',s.role==='开发'&&!s.skill?'项目工具':s.role+(s.skill?' · '+s.skill:''))
  const codex=c?.kind==='cli'&&c.tool==='codex'
  const title=c?.name||'选择信源'
  text('sourceName',s.strataSelected?'Strata':title)
  text('model',c?c.modelLabel||modelName(c.model):'选择模型')
  text('intensity',c&&chosenLevel(c)!=='auto'?effortName(chosenLevel(c)):c?'默认强度':'思考强度')
  for(const [name,caption,value] of [['pickSource','信源',title],['pickModel','对话模型',c?.model||'默认模型'],['pickEffort','思考强度',effortName(chosenLevel(c))]]){
    const b=action(name)
    b.disabled=s.busy
    b.title=caption+' · '+value
    b.setAttribute('aria-label',b.title)
  }
  action('connect').disabled=s.busy
  visible('longTask',c?.persistent||codex&&c.effort==='persistent')
  text('longHint',codex?'Persistent · 请保持窗口打开，可能消耗大量额度。':'Persistent · 最长 24 小时，可能消耗大量额度。')
  visible('pendingRequest',!!s.task?.pending&&!s.busy)
  const unknown=c?.kind==='cli'&&c.source?.includes('状态未知')
  text('channel',c?.missingKey?'需要重填密钥':unknown?'信源 · 状态未知':c?'管理信源':'连接 AI')
  action('connect').classList.toggle('online',!!c&&!c.missingKey&&!unknown)
  if(s.yolo&&s.role!=='审查')$('permission').value='yolo'
  else if($('permission').value==='yolo')$('permission').value='edit'
  visible('yolo',s.yolo)
  action('disarm').disabled=s.busy
  $('permission').classList.toggle('armed',s.yolo)
  action('connect').title=c?.source||'添加 AI 信源'
  if(s.strataSelected&&!s.strataOwned){
    text('channel','Strata · 按需连接')
    action('connect').classList.remove('online')
  }
  if(route==='local')show(action('unload'),s.strataOwned)
  $('permission').querySelector('[value=auto]').disabled=c?.kind==='cli'
  if(c?.kind==='cli'&&$('permission').value==='auto')$('permission').value='edit'
  if(c?.source!==lastChannel||$('settings').open){
    profiles()
    lastChannel=c?.source
    $('existing').querySelector('small').textContent=c?.source||''
    visible('existing',!!c&&!route)
  }
  text('currentPath',s.root?'当前项目 · …/'+s.root.split(/[\\/]/).slice(-2).join('/'):'')
  $('currentPath').title=s.root
  if(s.root&&!s.trusted)$('currentPath').append(button('管理工作区信任',()=>send('trust')))
  text('parent',s.parent||'选择保存位置')
  $('parent').title=s.parent||''
  if(s.root)visible('destination',false)
  if(!s.root&&!$('destination').hidden)$('send').firstChild.textContent='创建项目 '
  $('recent').replaceChildren()
  for(const item of s.recent||[]){
    const b=button(item.name,()=>send('recent',{path:item.path}),item.path)
    b.prepend(el('small','最近打开'))
    $('recent').append(b)
  }
  $('attachments').replaceChildren(...(s.attachments||[]).map((a,index)=>button(a+' ×',()=>send('remove',{index}))))
  tasks()
  activity(s.task)
  if(lastUrl!==s.url){
    lastUrl=s.url
    const frame=document.querySelector('iframe')
    if(s.url)frame.src=s.url
    else frame.removeAttribute('src')
    show(frame,!!s.url)
    show($('preview').querySelector('.empty'),!s.url)
    text('url',s.url||'尚未启动预览')
    action('external').disabled=!s.url
  }
  if(s.tools)tools(s.tools)
}
const cliNames={codex:'Codex CLI',claude:'Claude Code',qwen:'Qwen Code',gemini:'Gemini CLI',opencode:'OpenCode'}
function tools(list){
  text('found',list.length?'发现 '+list.length+' 个安装位置 · 点击核对状态':'暂未发现，可手动选择程序')
  if(route!=='cli')return
  $('detected').replaceChildren()
  for(const [kind,label] of Object.entries(cliNames)){
    const item=el('article'),row=el('div',null,'row')
    row.append(el('strong',label),button('手动定位',()=>send('locate',{kind})))
    item.append(row)
    const options=list.filter(x=>x.kind===kind)
    if(!options.length)item.append(el('small','未发现 '),button('官方安装说明',()=>send('docs',{kind})))
    for(const x of options){
      const bar=el('div',null,'row')
      const last=state.profiles?.find(c=>c.tool===kind&&c.path===x.path)?.version
      const version=x.version||(last&&'上次检测 '+last)
      bar.append(el('small',[version,x.status||'已安装'].filter(Boolean).join(' · ')),button('检测并选择',()=>send('cli',{path:x.path,kind,model:$('cliModel').value.trim()})))
      if(x.status==='待登录')bar.append(button('登录',()=>send('login',{path:x.path})))
      item.append(el('code',x.path),bar)
    }
    $('detected').append(item)
  }
}
function profiles(){
  $('profiles').replaceChildren()
  for(const item of state.profiles||[]){
    const row=el('div',null,'row profile')
    const current=state.connection?.id===item.id
    const link=button((current?'● ':'')+item.name+' · '+(item.model||'默认'),()=>send('switch',{id:item.id}),item.source)
    link.append(el('small',[item.device&&'本机钥匙串',item.persistent?'Persistent · 24h':item.effort!=='auto'&&item.effort,item.web&&'联网',item.endpoint||item.tool].filter(Boolean).join(' · ')))
    row.append(link)
    if(item.tool==='codex')row.append(button('编辑',()=>send('editCodex',{id:item.id})))
    else if(item.kind!=='cli')row.append(button('编辑',()=>page(item.kind,item)))
    if(!current)row.append(button('删除',()=>send('removeProfile',{id:item.id})))
    $('profiles').append(row)
  }
}
function connect(){
  if(state.busy){notice('任务正在执行，停止或完成后再切换连接。');return}
  page('')
  profiles()
  $('settings').showModal()
  send('scan')
}
let editId,personal,priorModel
const {astra,levels,official,daily}=KnoxModels
const effortName=s=>s==='xhigh'?'XHigh':s&&s!=='auto'?s[0].toUpperCase()+s.slice(1):'默认'
const chosenLevel=c=>c?.persistent?'persistent':c?.effort||'auto'
const names={'gpt-6.3-astra':'GPT-6.3 Astra','gpt-6.2-sol':'GPT-6.2 Sol','qwen4-35b-a3b-abliterated':'千问 4 · 35B-A3B'}
const modelName=id=>Object.hasOwn(names,id)?names[id]:id||'默认模型'
const descriptions={auto:'不指定强度，沿用模型或会话设置',none:'关闭可选推理',minimal:'极少推理，适合简单转换',low:'快速问答与小改动',medium:'日常编程与调试',high:'复杂逻辑与跨文件修改',xhigh:'耗时更长，适合多步推理',max:'最高固定推理强度，可能增加额度消耗',ultra:'允许 Codex 主动分派子任务。单次推理可能显示 xhigh。',persistent:'Codex 持续推进任务。disabled 表示不设固定强度。'}
const modelLists=new Map()
const cacheKey=c=>[c.id,c.protocol,c.endpoint].join('\n')
let quick
function receiptText(r){
  const cli=fromCli(r)
  const persistent=r.field==='reasoning.experimental.persistent'
  const setting=persistent?r.field+'.deadline = 24h · clock':r.effort?r.field+' = '+r.effort:'未指定强度'
  return ['本轮请求　'+(r.model||'沿用默认')+' · '+setting,
    (cli?'CLI 会话　':'服务返回　')+(r.returnedModel||'模型未回传')+' · '+(r.returnedEffort||'强度未回传'),
    r.routedModel&&'本轮改用　'+r.routedModel,
    r.field==='turn/start.effort'&&['persistent','ultra'].includes(r.returnedEffort)&&descriptions[r.returnedEffort]+' 已读取 CLI 会话，未单独核实服务端强度。',
    persistent&&(r.deadline?'服务端截止时间　'+r.deadline:'服务端未回传有效截止时间，持续模式未确认。')].filter(Boolean).join('\n')
}
const fromCli=r=>['turn/start.effort','--effort','ACP · thought_level'].includes(r.field)
function showReceipt(r){
  const detail=$('receipt')
  show(detail,!!r)
  if(!r)return
  if(detail.last!==state.task.id){detail.open=false;detail.last=state.task.id}
  detail.dataset.status=r.status
  const origin=fromCli(r)?'CLI 会话':'服务返回'
  const label=r.status==='mismatch'?'与请求不同':r.status==='match'?'已核对':'未完整回传'
  detail.querySelector('summary').textContent=r.routedModel?'本轮已改用 '+r.routedModel+' · 请核对模型':
    origin+' · '+label+'　'+[r.returnedModel,r.returnedEffort].filter(Boolean).join(' · ')
  detail.querySelector('div').textContent=receiptText(r)
}
function quickBusy(busy){
  $('quickSelect').setAttribute('aria-busy',String(busy))
  for(const b of $('quickSelect').querySelectorAll('button,input'))b.disabled=busy
}
function quickFail(message){
  quickBusy(false)
  text('feedback',message)
}
function loadOptions(){
  quickBusy(true)
  text('feedback',quick.c.kind==='cli'?'正在从 '+quick.c.name+' 读取支持的模型和强度…':'正在读取模型列表，不发送对话。')
  send('quickModels',{id:quick.c.id,quick:quick.id})
}
function pick(kind){
  if(state.busy||submitting)return
  const c=state.connection
  if(!c||kind!=='source'&&c.missingKey)return connect()
  page('quick')
  quick={c,kind,id:crypto.randomUUID(),ids:modelLists.get(cacheKey(c))}
  text('dialogTitle',{source:'切换信源',model:'切换对话模型',effort:'切换思考强度'}[kind])
  $('findModel').value=''
  visible('findModel',kind==='model'&&!state.strataSelected)
  show(action('reload'),kind==='model'&&!state.strataSelected&&c.tool!=='claude')
  show(action('adjustSource'),c.kind!=='cli'||c.tool==='codex')
  $('options').replaceChildren()
  $('settings').showModal()
  if(kind!=='source'&&c.kind==='cli'&&c.tool!=='claude'){
    text('quickHint','只读取本机工具的能力。不会发送对话。')
    return loadOptions()
  }
  drawOptions()
}
function quickApply(model,level){
  const {c,id,token}=quick
  quickBusy(true)
  send('quickSave',{id:c.id,quick:id,token,model,effort:c.kind==='cli'&&level==='auto'?'':level})
}
function drawOptions(filtering=false){
  const {c,kind,rows,ids,warning,acp}=quick
  const cli=c.kind==='cli',codex=c.tool==='codex'
  const manual=cli&&['claude','qwen'].includes(c.tool)
  const list=$('options'),level=chosenLevel(c)
  list.replaceChildren()
  text('feedback','')
  quickBusy(false)
  const item=(value,title,subtitle,current,choose)=>{
    const b=button('',choose)
    b.dataset.value=value
    b.setAttribute('aria-pressed',String(!!current))
    const copy=el('span',title)
    if(subtitle)copy.append(el('small',subtitle))
    b.append(copy)
    list.append(b)
  }
  if(kind==='source'){
    text('quickHint','每条信源单独记住模型和强度。切换后保留草稿。')
    for(const x of state.profiles)item(x.id,x.name,[modelName(x.model),effortName(chosenLevel(x)),x.tool||x.protocol].join(' · '),c.id===x.id,
      ()=>{quickBusy(true);send('switch',{id:x.id})})
    const tool=state.tools.find(t=>t.kind==='codex')
    if(tool&&!state.profiles.some(x=>x.tool==='codex'))item('new-codex','连接 Codex CLI','已在本机发现 · 读取可用模型和强度',false,
      ()=>send('cli',{path:tool.path,kind:'codex',model:''}))
    item('new-api','添加 API 信源','Responses、Chat Completions 或 Messages',false,()=>page('api',{}))
    if(!state.profiles.some(x=>x.kind==='local'))item('new-local','连接本地模型',state.strataMac?'Strata 或本机服务':'本机服务',false,()=>page('local',{}))
  }else if(kind==='effort'){
    const row=rows?.find(x=>c.model?x.model===c.model:x.isDefault)
    const choices=codex?row?.efforts||[]:acp?acp.efforts.choices.map(x=>x.value):levels(c)
    const id=c.model||row?.model
    text('quickHint',warning||(!choices.length?'当前模型或工具未提供可选强度。可以切换模型或信源。':
      (codex&&!c.model?'选择档位也会指定 ':'')+(c.modelLabel||modelName(id))+' · '+(cli?'来自 '+c.name:KnoxModels.field({...c,persistent:false}))))
    for(const v of ['auto',...choices]){
      const title=(acp?.efforts.choices.find(x=>x.value===v)?.name||effortName(v))+(row?.defaultEffort===v?' · 模型默认':'')
      const subtitle=v==='persistent'&&!cli?'最长 24 小时，服务端保存回复，可能大量计费。':descriptions[v]
      item(v,title,subtitle,v===level,()=>v===level?$('settings').close():quickApply(v==='auto'?c.model:id,v))
    }
  }else{
    const locked=state.strataSelected||cli&&!manual&&!codex&&!acp?.models.choices.length
    visible('findModel',!locked)
    const query=$('findModel').value.trim()
    const available=ids?(query?ids:KnoxModels.conversation(c,ids)):rows?.map(row=>row.model)||acp?.models.choices.map(x=>x.value)||(official(c)?daily:c.tool==='claude'?['sonnet','opus','haiku']:[])
    const options=[...new Set([c.model,...available].filter(Boolean))]
    const hint=state.strataSelected?'这条 Strata 信源只加载千问 4。其他本地服务可在管理信源中添加。':
      locked?'此工具使用 CLI 自己配置的模型。':codex?'从当前 Codex CLI 读取模型。':acp&&!manual?'来自当前工具的 ACP 会话。':manual?'手填的模型 ID 会通过 --model 传给工具。':
      ids?'已读取 '+ids.length+' 个模型。'+(ids.length!==available.length?'先显示对话候选，可搜索全部 ID。':'服务商决定模型权限。'):official(c)?'常用型号，仅供选择。刷新可查看账户实际列表。':'可刷新服务列表，也可输入完整模型 ID。'
    text('quickHint',warning||hint)
    if(cli&&!locked&&!query)item('','沿用 CLI 配置','由当前工具或原会话决定',!c.model,()=>quickApply('','auto'))
    const add=(id,custom=false)=>{
      const row=rows?.find(x=>x.model===id)
      const supported=codex?row?.efforts||[]:acp?[]:levels({...c,model:id,modelId:id})
      const next=supported.includes(level)?level:'auto'
      const info=[custom?'手动输入':modelName(id)!==id?id:'',next!==level?'切换后使用默认强度':row?.isDefault?'CLI 推荐':'',
        ids&&id===c.model&&!ids.includes(id)?'当前 ID 未出现在服务列表':''].filter(Boolean)
      item(id,acp?.models.choices.find(x=>x.value===id)?.name||modelName(id),info.join(' · '),id===c.model,()=>id===c.model?$('settings').close():quickApply(id,next))
    }
    for(const id of options)if((id+' '+modelName(id)).toLowerCase().includes(query.toLowerCase()))add(id)
    if(query&&!options.includes(query)&&!locked&&(!cli||(manual||codex)&&/^[\w.:/+@-]{1,160}$/.test(query)))add(query,true)
  }
  if(!filtering){
    const active=list.querySelector('[aria-pressed=true]')||list.firstElementChild
    if(!$('findModel').hidden)$('findModel').focus()
    else active?.focus()
    active?.scrollIntoView({block:'nearest'})
  }
}
$('findModel').oninput=()=>drawOptions(true)
$('quickSelect').onkeydown=e=>{
  if(e.isComposing)return
  const items=[...$('options').children]
  if(e.key==='Enter'&&e.target===$('findModel')){e.preventDefault();items[0]?.click();return}
  if(!['ArrowUp','ArrowDown'].includes(e.key)||!items.length)return
  e.preventDefault()
  const i=items.indexOf(document.activeElement)
  items[e.key==='ArrowDown'?(i+1)%items.length:i<=0?items.length-1:i-1].focus()
}

let codexEditor
function openCodex(data){
  if(!$('settings').open)return
  page('codex')
  codexEditor=data
  text('codexVersion',data.c.version)
  text('codexPath',data.c.path)
  text('codexHint','正在从此 CLI 读取模型与强度…')
  text('codexStatus','')
  visible('codexManual',false)
  $('codexId').value=''
  for(const id of ['codexModel','codexEffort']){
    $(id).disabled=true
    $(id).replaceChildren(new Option('读取中…',''))
  }
  action('saveCodex').disabled=true
}
function loadCodex({token,rows,warning}){
  if(route!=='codex'||codexEditor?.token!==token)return
  const {c,fresh}=codexEditor
  codexEditor.rows=rows
  const model=c.model||(fresh&&(rows.find(x=>x.model===astra)||rows.find(x=>x.isDefault))?.model)||''
  const known=rows.find(x=>x.model===model)
  const list=$('codexModel')
  list.replaceChildren(new Option('沿用 CLI 配置',''),...rows.map(x=>new Option(
    (x.model===astra?'GPT-6.3 Astra':x.name)+(x.isDefault?' · 推荐':''),x.model)),new Option('手动输入模型 ID…','*'))
  list.value=model&&!known?'*':model
  list.disabled=false
  $('codexId').value=known?'':model
  text('codexStatus',warning||(rows.length?'已从 CLI 读取 '+rows.length+' 个模型。':'CLI 未返回可选模型。')+' 仅影响这条连接后续的新对话与续聊。')
  codexOptions(fresh?undefined:c.effort||'')
}
function chosenModel(){return $('codexModel').value==='*'?$('codexId').value.trim():$('codexModel').value}
function codexOptions(previous){
  const manual=$('codexModel').value==='*'
  visible('codexManual',manual)
  const row=codexEditor.rows.find(x=>chosenModel()?x.model===chosenModel():!manual&&x.isDefault)
  const levels=row?.efforts||[],list=$('codexEffort')
  list.replaceChildren(new Option('沿用 CLI 或原会话设置',''),...levels.map(x=>new Option(effortName(x)+(x===row.defaultEffort?' · 默认':''),x)))
  list.disabled=!levels.length
  if(previous&&!levels.includes(previous)){
    list.add(new Option(effortName(previous)+' · 当前不可用','*'))
    list.value='*'
    list.disabled=false
  }else list.value=previous??(chosenModel()?row?.defaultEffort||'':'')
  codexHint()
}
function saveCodex(){
  const effort=$('codexEffort').value
  const model=chosenModel()||(effort?codexEditor.rows.find(x=>x.isDefault)?.model:'')
  send('saveCodex',{token:codexEditor.token,model,effort})
}
function codexHint(){
  const effort=$('codexEffort').value
  const missing=$('codexModel').value==='*'&&!chosenModel()
  const hints={
    max:'Max 用于高难度推理，可能需要更多时间和额度。',
    ultra:descriptions.ultra+' 若要最高固定强度，请选 Max。',
    persistent:descriptions.persistent+' 可能消耗大量额度，请保持砺石打开。',
    '*':'原强度当前不可用。请明确选择新的强度，或沿用 CLI 配置。'
  }
  text('codexHint',!missing&&effort&&!chosenModel()?'选择强度时也会指定 '+codexEditor.rows.find(x=>x.isDefault)?.model+'。':missing?'请输入此 CLI 后端支持的模型 ID。':hints[effort]||
    (effort?'每次发送任务都会把所选模型和强度交给 Codex CLI。':'不覆盖推理强度。选择列表中的模型可以查看它支持的强度。'))
  action('saveCodex').disabled=missing||effort==='*'
}
$('codexModel').onchange=$('codexId').oninput=()=>codexOptions()
$('codexEffort').onchange=codexHint
let availableModels
function quickList(models){
  availableModels=models
  const c=config()
  const ids=[...new Set([...(models?KnoxModels.conversation(c,models):official(c)?daily:[]),c.modelId].filter(Boolean))]
  $('quickModel').replaceChildren(new Option('手填 ID 或拉取列表',''),...ids.map(m=>new Option(m+(m===astra?' · 日常':''),m)))
  visible('quickRow',ids.length>0)
}
const fields=['provider','protocol','address','endpoint','modelId','rounds','timeout','limit','key','effort']
function config(){return {kind:route,editId,device:$('device').checked,persistent:$('persistent').checked,web:$('web').checked,...Object.fromEntries(fields.map(k=>[k,$(k).value.trim()]))}}
function protocolHint(){
  const c=config(),gpt=route==='api'&&c.protocol==='responses'&&official(c)
  const device=gpt&&c.endpoint==='https://api.openai.com/v1'&&c.address==='base'&&state.deviceAvailable&&(personal||(!editId&&!state.profiles?.some(c=>c.device)))
  visible('deviceRow',device)
  visible('gptOptions',gpt)
  if(!device)$('device').checked=false
  if($('device').checked)$('key').placeholder=personal?'本机已保存，留空沿用，填入可替换':'保存到本机钥匙串'
  else $('key').placeholder=$('key').dataset.hint||''
  $('quickModel').value=[...$('quickModel').options].some(o=>o.value===c.modelId)?c.modelId:''
  if(!gpt||c.modelId!==astra)$('persistent').checked=false
  const persistent=$('persistent').checked
  const choices=levels(c)
  for(const o of $('effort').options){
    o.disabled=o.value!=='auto'&&!choices.includes(o.value)
    o.hidden=o.disabled
  }
  if(persistent||$('effort').selectedOptions[0]?.disabled)$('effort').value='auto'
  $('effort').disabled=persistent||!choices.length
  action('sample').disabled=!c.modelId
  action('sample').textContent=persistent?'短测 Persistent':'短测模型'
  text('persistentInfo',persistent?'已选 Astra。正式任务不设固定强度，最长 24 小时，服务端保存回复，可能大量计费。':'开启后切到 GPT-6.3 Astra。普通任务建议保持关闭。')
  const cap=KnoxModels.sampleLimit(c)
  action('sample').title='只发一次，最多输出 '+cap+' 个 token'
  text('charge',(official(c)?'测试连接只查模型列表。':'测试连接会发送多次短请求。')+(persistent?'短测不启动后台任务，只核对截止时间。':'')+'短测只发一次，最多输出 '+cap+' 个 token。'+(KnoxModels.strata(c)?'使用本机计算资源。':'生成回复可能计费。')+'不上传项目。')
  text('webHint',(c.modelId&&!choices.length?'该模型未提供可选强度。':!official(c)&&!KnoxModels.strata(c)?'自定义接口的支持情况以服务返回为准。':'')+(c.protocol==='responses'?'联网可使用服务商搜索和公开链接，搜索可能额外计费。':'联网可读取公开 HTTPS 链接。'))
}

$('api').addEventListener('input',()=>text('feedback',''))
$('quickModel').onchange=()=>{$('modelId').value=$('quickModel').value;protocolHint();if(!$('modelId').value)$('modelId').focus()}
$('persistent').onchange=()=>{
  if($('persistent').checked){priorModel=$('modelId').value;$('modelId').value=astra}
  else if(priorModel)$('modelId').value=priorModel
  protocolHint()
}
$('device').onchange=$('limit').oninput=$('modelId').oninput=protocolHint
function page(id,preset){
  $('settings').scrollTop=0
  route=id
  quick=undefined
  $('settings').classList.toggle('compact',id==='quick')
  visible('quickSelect',id==='quick')
  visible('existing',!!state.connection&&!id)
  text('dialogTitle',({api:'API 信源',local:'本地信源',cli:'已安装的工具',codex:'Codex CLI 设置'})[id]||'管理信源')
  editId=undefined
  $('key').value=''
  $('models').replaceChildren()
  visible('routes',!id)
  show(action('back'),!!id&&id!=='quick')
  visible('cli',id==='cli')
  visible('codex',id==='codex')
  visible('api',id==='api'||id==='local')
  visible('strata',id==='local'&&state.strataMac)
  show(action('unload'),state.strataOwned)
  text('feedback','')
  if(id==='cli')tools(state.tools||[])
  if(id==='api'||id==='local'){
    const local=id==='local',saved=preset??(state.connection?.kind===id?state.connection:{})
    editId=saved.id
    personal=!!saved.device
    visible('endpointRows',!personal)
    priorModel=''
    $('persistent').checked=!!saved.persistent
    $('device').checked=personal
    for(const k of ['device','endpoint','protocol','address'])$(k).disabled=personal
    $('web').checked=!!saved.web
    const defaults={provider:local?'本地模型':'',address:'base',endpoint:local?'http://127.0.0.1:18089/v1':'',protocol:'chat',timeout:120,rounds:12,effort:'auto'}
    for(const k of fields)$(k).value=saved[k]??defaults[k]??''
    quickList(modelLists.get(cacheKey(saved)))
    $('api').querySelector('details').open=false
    $('key').dataset.hint=saved.hasKey&&!saved.missingKey?'已保存，留空沿用相同地址的密钥':'仅存入系统凭据存储'
    protocolHint()
    send('resolve',{config:config()})
    if(local&&!saved.id)send('local')
  }
}
for(const k of ['endpoint','protocol','address'])$(k).oninput=()=>{$('models').replaceChildren();quickList();protocolHint();send('resolve',{config:config()})}
$('permission').onchange=()=>send('yolo',{enabled:$('permission').value==='yolo'})
let noticeTimer
function notice(value,temporary=false){
  clearTimeout(noticeTimer)
  $('notice').querySelector('span').textContent=value
  visible('notice',!!value)
  if(temporary)noticeTimer=setTimeout(()=>visible('notice',false),3600)
}
$('settings').onclose=()=>{$('key').value='';send('cancelTest');route='';quick=undefined;draft.focus()}
const handlers={
  pickSource:()=>pick('source'),pickModel:()=>pick('model'),pickEffort:()=>pick('effort'),
  reload:loadOptions,
  manage:()=>{page('');profiles();send('scan')},
  adjust:()=>pick('effort'),
  adjustSource:()=>{
    const c=state.connection
    if(c.tool==='codex')send('editCodex',{id:c.id})
    else page(c.kind,c)
  },
  backCodex:()=>{send('cancelTest');page(codexEditor?.fresh?'cli':'')},
  saveCodex,
  disarm:()=>send('yolo',{enabled:false}),
  gpt:()=>page('api',{provider:'OpenAI · GPT',endpoint:'https://api.openai.com/v1',protocol:'responses',modelId:astra,rounds:6,limit:4096,timeout:180}),
  addApi:()=>page('api',{}),addLocal:()=>page('local',{}),
  resume:()=>{
    if(!draft.value.trim())return notice('请先输入要续做的内容，原操作不会自动重放。')
    if(submitting||state.busy)return
    submitting=true
    send('send',{prompt:draft.value,permission:$('permission').value,resume:state.task.id})
  },
  send:submit,connect,new:destination,example:()=>edit(example),dismiss:()=>notice(''),
  shortcut:()=>{ctrlEnter=!ctrlEnter;text('shortcut',ctrlEnter?'Ctrl / ⌘ + Enter 发送':'Enter 发送 · Shift + Enter 换行');send('shortcut',{value:ctrlEnter})},
  close:()=>$('settings').close(),back:()=>{send('cancelTest');page('')},
  toggleHistory:()=>{historyOpen=!historyOpen;columns()},
  timeline:()=>{historyOpen=true;send('solo')},
  results:()=>{resultsOpen=!resultsOpen;columns()},
  approve:()=>send('decide',{id:state.approval?.id,allow:true}),
  deny:()=>send('decide',{id:state.approval?.id,allow:false}),
  create:()=>send('create',{name:$('name').value,draft:draft.value}),
  open:()=>send('open',{draft:draft.value}),
  undo:()=>send('undo',{id:state.task?.id})
}
for(const act of ['models','test','sample','save'])handlers[act]=()=>send(act,{config:config()})
document.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!b||b.disabled)return
  if(b.dataset.route)page(b.dataset.route)
  if(b.dataset.tab)selectTab(b.dataset.tab)
  const act=b.dataset.act
  if(act)(handlers[act]||(()=>send(act)))()
})
window.addEventListener('message',({data:m,origin})=>{
  if(origin!==location.origin||!m)return
  if(m.type==='refill')page(m.value.kind,m.value)
  if(m.type==='state')render(m.value)
  if(m.type==='draft')edit(m.value)
  if(m.type==='ready'){submitting=false;if(m.clear)edit('')}
  if(m.type==='connect')connect()
  if(m.type==='codexLoading'&&!m.value.quick)openCodex(m.value)
  if(m.type==='codexReady'){
    if(!m.value.quick)loadCodex(m.value)
    else if(quick?.id===m.value.quick){Object.assign(quick,m.value);drawOptions()}
  }
  if(m.type==='quickModels'&&quick?.id===m.value.quick){
    quick.ids=m.value.ids
    quick.acp=m.value.acp
    if(quick.ids)modelLists.set(cacheKey(quick.c),quick.ids)
    drawOptions()
  }
  if(m.type==='quickError'&&quick?.id===m.value.quick){
    if(!$('options').childElementCount)drawOptions()
    quickFail(m.value.message)
  }
  if(m.type==='sample'){
    const {answer,usage,receipt,truncated}=m.value
    const result=truncated?'短测未完成，回复被截断，未自动重试。':'短测回复　'+answer
    text('feedback',receiptText(receipt)+'\n'+result+(usage?' · '+usage+' tokens':'')+(receipt.status==='mismatch'?'\n注意，回传值与请求不同。':''))
    $('feedback').scrollIntoView({block:'nearest'})
  }
  if(m.type==='notice'){submitting=false;quick?quickFail(m.value):$('settings').open?text('feedback',m.value):notice(m.value)}
  if(m.type==='resolved')text('resolved',m.value)
  if(m.type==='local'&&route==='local'&&document.activeElement!==$('endpoint')&&$('endpoint').value==='http://127.0.0.1:18089/v1'){$('endpoint').value=m.value;$('endpoint').oninput()}
  if(m.type==='models'&&['api','local'].includes(route)){
    $('models').replaceChildren(...m.value.map(x=>new Option(x,x)))
    quickList(m.value)
    if(m.value.length&&(!$('modelId').value||(!editId&&$('modelId').value===astra&&!m.value.includes(astra))))$('modelId').value=m.value.includes(astra)?astra:KnoxModels.conversation(config(),m.value)[0]
    protocolHint()
  }
  if(m.type==='testing'){
    show(action('cancelTest'),m.value)
    for(const act of ['test','models','sample','save','strata','unload'])action(act).disabled=m.value
    for(const node of $('api').querySelectorAll('input,select'))node.inert=m.value
    if(!m.value&&['api','local'].includes(route))protocolHint()
  }
  if(m.type==='testing')action('strata').textContent=m.loadingStrata?'正在连接千问 4…':'启动并使用千问 4'
  if(m.type==='unloading')show(action('unload'),false)
  if(m.type==='connected'){
    if(['api','local'].includes(route)&&availableModels&&state.connection)modelLists.set(cacheKey(state.connection),availableModels)
    $('settings').close()
    notice(quick?'已切换 · '+state.connection.source:'连接已保存，任务尚未发送。',true)
  }
  if(m.type==='tab'&&state.mode!=='home'){resultsOpen=true;columns();selectTab(m.value)}
  if(m.type==='focus')draft.focus()
})
matchMedia('(max-width:1000px)').addEventListener('change',e=>{
  if(state.mode!=='solo')return
  historyOpen=!e.matches&&soloLayout.history
  resultsOpen=!e.matches&&soloLayout.results
  columns()
})
window.onblur=()=>document.body.classList.add('inactive')
window.onfocus=()=>document.body.classList.remove('inactive')
// Draw a stationary contour map once. Only the glints and entrance use CSS motion.
function drawRidge(){
  const ns='http://www.w3.org/2000/svg',group=$('mesh')
  const gauss=t=>Math.exp(-t*t)
  const point=(i,j)=>{
    const x=i*9.5,t=j/20,k=x-32*t
    const z=66*gauss((k-404+26*t)/54)*gauss((t-.26)/.51)+
      35*gauss((k-301-22*t)/62)*gauss((t-.55)/.55)+
      31*gauss((k-508+15*t)/42)*gauss((t-.46)/.48)+9*Math.sin(k/39+t*3)*gauss((k-364)/240)
    return x+','+(74+38*t-z).toFixed(1)
  }
  const line=(d,alpha,cls)=>{
    const path=document.createElementNS(ns,'path')
    path.setAttribute('d','M'+d.join('L'));path.setAttribute('opacity',alpha)
    if(cls)path.setAttribute('class',cls)
    group.append(path)
  }
  for(let j=0;j<=20;j++){
    const strip=Array.from({length:81},(_,i)=>point(i,j))
    line(strip,(1-j/22)*.8)
    if(j===3||j===12)line(strip,.95,j===3?'glint':'glint second')
  }
  for(let i=0;i<=80;i+=2)line(Array.from({length:21},(_,j)=>point(i+.08*j,j)),.18)
}
drawRidge()

selectTab(tab)
send('ready')
