'use strict'
const vscode=acquireVsCodeApi()
const $=id=>document.getElementById(id)
const text=(id,value)=>{$(id).textContent=value||''}
const show=(id,yes)=>{$(id).hidden=!yes}
const el=(name,value,cls)=>{
  const e=document.createElement(name)
  if(value)e.textContent=value
  if(cls)e.className=cls
  return e
}
const source=$('source'),dialog=$('dialog')
let data,view,busy='',timer,previews=[],feedback='',modified=false
function send(act,payload={}){vscode.postMessage({act,lang:data?.lang,id:data?.lesson.id,...payload})}
function flush(){
  clearTimeout(timer)
  if(!modified)return
  send('draft',{code:source.value});modified=false
}
function go(act,id){
  if(busy)return
  flush();$('side').classList.remove('show')
  send(act,{id})
}
function destroy(){
  view?.destroy();view=null
  previews.forEach(p=>p.destroy());previews=[]
}
function landing(cards){
  destroy();data=null
  show('studio',false);show('landing',true);show('menu',false)
  show('roadmap',false)
  text('crumb','');$('cards').replaceChildren()
  for(const [i,c] of cards.entries()){
    const card=el('button',null,'card'),art=el('div',null,'art'),info=el('div',null,'info')
    const canvas=el('canvas')
    canvas.setAttribute('aria-hidden','true')
    art.append(canvas,el('small','0'+(i+1)+' / '+c.tag))
    card.dataset.lang=c.lang
    const start=el('span',c.progress?'继续学习':'开始学习','start')
    start.append(el('em','→'))
    const bar=el('progress')
    bar.max=c.count;bar.value=c.progress;bar.setAttribute('aria-label',c.name+'进度')
    info.append(el('strong',c.name),el('span',c.intro,'desc'),el('small','已完成 '+c.progress+' / '+c.count+' 课'),bar,start)
    card.append(art,info)
    card.onclick=()=>send('choose',{lang:c.lang})
    $('cards').append(card)
    previews.push(particles(canvas,c.points,c.shape,{color:['#75bbff','#68f5cd','#cea6ff'][i],still:true}))
  }
}
function nav(){
  const {list,done,lesson}=data
  text('count',done.length+' / '+list.length)
  $('progress').value=done.length;$('progress').max=list.length
  $('progress').setAttribute('aria-label',data.info.name+'完成进度')
  $('lessons').replaceChildren()
  let section=''
  for(const [i,l] of list.entries()){
    if(section!==l.section){section=l.section;$('lessons').append(el('small',section))}
    const button=el('button'),passed=done.includes(l.id)
    button.dataset.lesson=l.id
    button.append(el('i',passed?'✓':String(i+1).padStart(2,'0')),el('span',l.title))
    if(passed)button.className='done'
    if(l.id===lesson.id)button.setAttribute('aria-current','step')
    button.disabled=!!busy
    button.onclick=()=>go('choose',l.id)
    $('lessons').append(button)
  }
  const active=$('lessons').querySelector('[aria-current]')
  if(active&&$('side').offsetWidth)active.scrollIntoView({block:'nearest'})
}
function paint(points,theme,actual){
  view?.destroy();view=null
  const visible=!!points?.length
  for(const id of ['view','pause','recenter'])show(id,visible)
  text('outputTitle',visible?actual?'我的画布':'目标预览':'运行结果')
  if(!visible)return
  view=particles($('canvas'),points,data.lesson.shape||'ring',theme)
  text('caption',(data.lesson.web?'网页练习 · ':'')+theme.title)
  text('pause',view.paused?'播放':'暂停')
  $('canvas').ondblclick=view.reset
}
function scrollCode(){
  for(const id of ['ink','lines'])$(id).scrollTop=source.scrollTop
  $('ink').scrollLeft=source.scrollLeft
}
function highlight(){
  const content=source.value
  text('lines',content.split('\n').map((_,i)=>i+1).join('\n')+'\n ')
  const ink=$('ink')
  ink.replaceChildren()
  const tokens=/(\/\/[^\n]*|#[^!\n][^\n]*)|("[^"\n]*(?:"|$)|'[^'\n]*(?:'|$))|(\b(?:int|void|char|double|return|for|in|let|const|mut|fn|if|else|as|def|import|from|use|i32|u32|usize|f64|str|struct|impl|self|enum|match|print|puts|printf|println|range|canvas|h1|root)\b)|(\b\d+(?:\.\d+)?\b)/g
  let pos=0
  for(const m of content.matchAll(tokens)){
    ink.append(content.slice(pos,m.index),el('span',m[0],m[1]?'comment':m[2]?'literal':m[3]?'word':'num'))
    pos=m.index+m[0].length
  }
  ink.append(content.slice(pos)+'\n ')
  scrollCode()
}
function feedbackOf(title,detail,state){
  text('summary',title);$('summary').className=state||''
  text('report',detail)
  feedback=title+'\n'+detail
  $('summary').parentElement.scrollTop=0
}
function render(m){
  destroy();data=m;busy='';modified=false
  show('studio',true);show('landing',false);show('menu',true);show('export',false);show('more',false)
  show('walk',!!m.steps)
  const {lesson:l,list,info,lang}=m
  show('roadmap',lang==='rust');show('assemble',!!l.final)
  show('rules',!!l.final);show('entry',!!l.entry)
  show('review',false)
  show('mini',false);show('play',false);show('concept',!!l.read)
  text('export',l.final?'导出游戏':l.app?'导出应用':'导出网站')
  $('mini').replaceChildren()
  if(l.read){
    text('guess',l.read[0]);text('snippet',l.read[1]);text('explain',l.read[2])
    $('reason').open=false
  }
  const index=list.findIndex(x=>x.id===l.id)
  text('track',info.name);text('crumb',' / '+info.name)
  text('number','第 '+(index+1)+' 课　/　'+l.section)
  text('title',l.title);text('why',l.why);text('goal',l.goal)
  text('engine',l.web?'网页片段检查':m.tool?.includes('未找到')?'缺少工具':info.tag)
  $('engine').title=m.tool||'仅检查本课的指定片段格式'
  text('file',l.file||info.file)
  text('status',m.tool?.includes('未找到')?m.tool:'草稿自动保存到本机')
  source.value=m.code;source.scrollTop=0;source.scrollLeft=0
  $('previous').onclick=()=>go('choose',list[index-1]?.id)
  $('next').onclick=()=>list[index+1]?go('choose',list[index+1].id):go('home')
  text('next',index===list.length-1?'返回课程 →':'下一课 →')
  text('run',l.web?'检查并应用':'运行并检查')
  $('workspace').scrollTop=0
  paint(m.goal,m.theme,false)
  feedbackOf(m.done.includes(l.id)?'本课已通过，可以继续练习':l.read?'轮到你了':'先试一试',l.final?'在左边写完主函数，再检查并试玩。':l.web?'编辑左侧片段，点击「检查并应用」。':l.tests[0].n!==undefined?'传入 n = '+l.tests.map(t=>t.n).join('、')+'。画布或输出展示第一组。':'点击「运行并检查」，这里会显示你的输出。')
  setBusy('');highlight()
}
function setBusy(act){
  busy=act
  show('run',!act);show('stop',!!act)
  for(const id of ['previous','next','solution','hint','tutor','reset','export','back','home','menu','walk','roadmap','entry','rules','play','assemble'])$(id).disabled=!!act
  $('previous').disabled=!!act||data.lesson.id===data.list[0].id
  source.readOnly=!!act
  $('confirm').disabled=!!act
  nav()
}
function perform(act,payload={}){
  if(busy)return
  flush();setBusy(act)
  const status={run:'正在检查…',play:'正在打开你的游戏…',export:'请选择保存位置…',explain:'正在请本地千问讲解…'}[act]
  text('status',status)
  if(act==='run'){
    feedbackOf(status,'');show('export',false);show('more',false);show('play',false);show('mini',false);show('concept',false)
    show('review',!!data.lesson.read)
  }
  if(act==='explain')text('reply',status)
  send(act,{code:source.value,...payload})
}
function change(){
  modified=true
  clearTimeout(timer);timer=setTimeout(flush,240)
  show('export',false);show('more',false);show('play',false)
  if(!$('mini').hidden)text('outputTitle','上次运行的结果')
  text('status','已改动 · 再次运行以更新结果')
  if(view&&$('outputTitle').textContent==='我的画布')text('outputTitle','上次画布')
  if($('summary').className==='ok')feedbackOf('代码已改动','请重新检查。')
  highlight()
}
function detail(title,description,example,action,callback,question=false){
  $('milestones')?.remove()
  text('detailTitle',title);text('description',description);text('example',example);text('confirm',action)
  text('reply','');show('question',question);show('confirm',!!action)
  $('confirm').onclick=callback
  if(!dialog.open)dialog.showModal()
  $('detail').scrollTop=0
  if(question)$('ask').focus()
}
function replace(code){
  dialog.close();source.value=code;source.scrollTop=0;source.scrollLeft=0
  change();source.focus()
}
$('reset').onclick=()=>detail('恢复起始代码','会覆盖本课当前草稿，其他课不受影响。','','恢复',()=>replace(data.lesson.starter))
$('hint').onclick=()=>detail('提示 · '+data.lesson.title,data.lesson.hint)
$('review').onclick=()=>{
  const [question,code,answer]=data.lesson.read
  detail(question,answer,code)
}
$('roadmap').onclick=()=>{
  detail('从零学 Rust','先读例子和讲解，再写代码。每一站都可以直接打开，完成情况保留在本机。')
  const milestones=el('section')
  milestones.id='milestones'
  for(const [start,end,name,desc] of [
    ['hello','array','第一行程序','输出、变量、条件、循环、函数和数组'],
    ['mutable','speedometer','读懂速度','可变变量、浮点数和航速表'],
    ['borrow','option','管理数据','所有权、借用、列表、结构体、枚举和解析错误'],
    ['combo','jumpLab','游戏里的数学','连击计分板和跳跃实验室'],
    ['line','free','做出 3D 网站','坐标、相机、网页交互、三件粒子作品和独立创作'],
    ['setup','gates','设计海湾','设置动力、配置计分，制作航线预览'],
    ['finalBay','finalBay','终极项目','把三个函数装进 main，试跑并导出完整游戏']
  ]){
    const first=data.list.findIndex(l=>l.id===start),last=data.list.findIndex(l=>l.id===end)
    const lessons=data.list.slice(first,last+1)
    const next=lessons.find(l=>!data.done.includes(l.id))?.id||start
    const button=el('button')
    button.append(el('b',String(first+1).padStart(2,'0')+(first===last?'':'–'+String(last+1).padStart(2,'0'))+'　'+name),
      el('span',desc),el('small',lessons.filter(l=>data.done.includes(l.id)).length+' / '+lessons.length+' →'))
    button.onclick=()=>{dialog.close();go('choose',next)}
    milestones.append(button)
  }
  $('detail').append(milestones)
}
$('entry').onclick=()=>detail('运行入口','砺石会把下面的入口附在你写的函数后面编译。编辑区只需要保留本课的函数。',data.lesson.entry)
$('rules').onclick=()=>detail('设计规则','Rust 程序每行输出一项设置。先试跑，再修改。','BAY　长度 240–750 米，速度 14–23 m/s，光照 1–6\n1 晴空　2 青潮　3 落霞　4 暮蓝　5 星夜　6 日出\n\nJUMP　起跳速度 8–10，下落加速度 38–54\nSCORE　10 个整数奖励，每个 10–500，不递减且末项大于首项\n\n障碍　类型、里程、横向位置（−3 至 3）\nbar 矮栏　wall 高货箱　beam 长栏（位置 0）　sweep 移动栏（最后一项是相位）\n\n放置至少 3 个障碍，涵盖 2 种。起点留 42 米、终点留 14 米，相邻至少 32 米。\n断桥位于 184–196、411–424 和 615–630 米。障碍避开桥前 24 米、桥后 33 米。终点避开桥前 20 米、桥后 30 米。')
$('assemble').onclick=()=>{
  const missing=data.missing.map(k=>data.list.find(l=>l.id===k))
  if(missing.length){
    detail('先完成三个函数','还没有通过检查的模块如下。',missing.map(m=>m.title).join('\n'),'去写第一个',()=>{dialog.close();go('choose',missing[0].id)})
  }else{
    detail('组装我的代码','下面是前三课最近通过的函数。替换当前草稿后，你还需要在 main 里按顺序调用它们。',data.assembled,'替换当前草稿',()=>replace(data.assembled))
  }
}
$('walk').onclick=()=>{
  const step=i=>{
    const [title,description,example]=data.steps[i]
    const last=i===data.steps.length-1
    detail((i+1)+' / '+data.steps.length+' · '+title,description,example,last?'从头看':'下一步',()=>step(last?0:i+1))
  }
  step(0)
}
$('solution').onclick=()=>detail('参考解法','先找出与你的做法不同的地方。点「替换草稿」会覆盖当前代码，不会自动运行。',data.lesson.solution,'替换草稿',()=>replace(data.lesson.solution))
$('tutor').onclick=()=>detail('问本地千问',data.lesson.checkpoint||'','','发送给本机',()=>perform('explain',{question:$('ask').value,feedback}),true)
$('close').onclick=$('cancel').onclick=()=>dialog.close()
dialog.onclose=()=>{if(busy==='explain')send('stop');text('reply','')}
$('run').onclick=()=>perform('run')
$('export').onclick=()=>perform('export')
$('play').onclick=()=>perform('play')
$('stop').onclick=()=>send('stop')
$('home').onclick=()=>go('home')
$('courses').onclick=()=>go('courses')
$('academy').onclick=()=>go('academy')
for(const b of document.querySelectorAll('[data-course]'))b.onclick=()=>send('courses',{course:b.dataset.course})
$('bay').onclick=()=>go('bay')
$('back').onclick=()=>go('back')
$('menu').onclick=()=>{$('side').classList.toggle('show');nav()}
$('workspace').onpointerdown=()=>$('side').classList.remove('show')
$('pause').onclick=()=>text('pause',view.toggle()?'播放':'暂停')
$('recenter').onclick=()=>view.reset()
source.onscroll=scrollCode
source.oninput=change
source.onkeydown=e=>{
  if(e.isComposing||source.readOnly)return
  if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)){e.preventDefault();perform('run');return}
  if(e.key==='Tab'&&!e.shiftKey&&!e.ctrlKey&&!e.metaKey){
    e.preventDefault();source.setRangeText('    ',source.selectionStart,source.selectionEnd,'end');change()
  }
}
window.addEventListener('blur',flush)
window.addEventListener('message',({data:m})=>{
  if(m.type==='practice'&&!busy){flush();return send('choose',{lang:m.lang,id:m.id})}
  if(m.type==='bayProgress')return text('bayCount',m.count+' / 14 课')
  if(m.type==='home')text('bayCount',m.bayCount+' / 14 课')
  if(m.type==='home')return landing(m.cards)
  if(m.type==='lesson'){$('ask').value='';render(m);return}
  if(!data)return
  if(m.type==='result'){
    data.done=m.done;data.theme=m.theme
    const r=m.result,l=data.lesson
    show('export',!!(l.project||l.app||l.final)&&r.passed)
    show('play',!!l.final&&r.passed)
    if(l.web)paint(data.goal,m.theme,r.passed)
    else paint(r.points,m.theme,true)
    const mini=(l.app||l.final)&&r.passed
    if(mini){
      text('outputTitle',l.app||'我的赛道');show('mini',true)
      miniApp($('mini'),l.id,r.table||r.route,l.compare)
    }
    const details=r.passed?l.web?'已保留本课的网页设置。':r.points?'拖动检查形状，双击复位。':l.final?'青色段表示断桥，拖动查看每处障碍。':l.compare?'实线取自你的程序，虚线按 21 计算。试试拖到 883 毫秒。':mini?'拖动滑块查看程序的输出。':r.output:''
    feedbackOf(r.summary,details,r.passed?'ok':'fail')
    const more=(mini?r.table||r.route:r.points?r.output||'':'')+(r.warnings?'\n'+r.warnings:'')
    text('output',more);show('more',!!more)
    text('status',r.passed?l.final?'航线已生成 · 可以试玩或导出':l.project||l.app?'通过 · 可以导出离线网页':'已通过 · 进度已保存':'调整后再试，或点「给我提示」')
    $('more').open=false
  }
  if(m.type==='idle')setBusy('')
  if(m.type==='help'){text('reply',m.answer);text('status','本地讲解已返回')}
  if(m.type==='note'||m.type==='error'){
    const message=m.message||'操作未完成。'
    if(dialog.open)text('reply',message)
    text('status',message)
    if(m.type==='error'&&!dialog.open){text('status','请查看运行结果');feedbackOf('本次操作未完成',message,'fail');setBusy('')}
  }
})
send('home')
