'use strict'
const {esc,num,art,diagram,code,steps,chips,sources}=Visual
const host=Data.desktop?acquireVsCodeApi():null
const $=id=>document.getElementById(id),root=$('root')
const post=(act,extra={})=>host?.postMessage({act,...extra})
const get=id=>courses.find(c=>c.id===id)
const button=(action,label,id='',cls='')=>`<button class="${cls}" data-do="${action}" data-id="${esc(id)}">${esc(label)}</button>`
const options=(list,current)=>list.map(([id,name])=>`<option value="${esc(id)}" ${id===current?'selected':''}>${esc(name)}</option>`).join('')
const ls={
  get(name,def){try{return JSON.parse(localStorage.getItem('nox-study-'+name))??def}catch{return def}},
  set(name,value){try{localStorage.setItem('nox-study-'+name,JSON.stringify(value))}catch{}}
}
let courses=Data.courses.slice(),profiles=[],current='',selected,chapter=-1,stage='',waiting=false,running=false,editing,formDraft={}
let progress=ls.get('reading',{}),drafts=ls.get('exercises',{}),recovery
const level=c=>progress[c.id]??={done:[],index:0}
const nDone=c=>level(c).done.length
let messageTimer
const message=(s,bad=false)=>{
  clearTimeout(messageTimer)
  $('message').classList.toggle('bad',bad)
  $('messageText').textContent=s||'';$('message').hidden=!s
  if(s&&!bad)messageTimer=setTimeout(()=>message(''),8500)
}
$('dismiss').onclick=()=>message('')
function nav(state,html){
  stage=state
  root.innerHTML=html
  message('')
  window.scrollTo(0,0)
  for(const b of document.querySelectorAll('.top button'))b.setAttribute('aria-current',b.dataset.do===state?'page':'false')
  if(!host&&['home','view'].includes(stage)){
    const hash=stage==='home'?'':selected.id+(chapter>=0?'/'+(chapter+1):'')
    try{history.replaceState(null,'',location.pathname+'#'+hash)}catch{}
  }
}
const save=()=>{
  ls.set('reading',progress)
  if(selected)post('reading',{id:selected.id,data:level(selected)})
}
function summary(c){
  const n=nDone(c)
  return `<div class="progress"><progress max="${c.chapters.length}" value="${n}"></progress><small>${n} / ${c.chapters.length} 章</small></div>`
}
function card(c,i){
  return `<button class="course" data-id="${esc(c.id)}" data-do="view">${art(c,'home'+i,innerWidth>590)}
   <span class="course-body"><span class="muted">${esc(c.level)}　/　${c.chapters.length} 章</span>
   <strong>${esc(c.title)}</strong><span class="desc">${esc(c.summary)}</span>${summary(c)}</span></button>`
}
function home(){
  selected=undefined;chapter=-1
  const builtin=courses.filter(c=>!c.id.startsWith('user-')),custom=courses.filter(c=>c.id.startsWith('user-'))
  const total=builtin.reduce((n,c)=>n+c.chapters.length,0)
  const focus=get(ls.get('recent',''))||get('rust')||courses[0]
  const list=builtin.filter(c=>c!==focus)
  const remaining=custom.filter(c=>c!==focus)
  nav('home',`<div class="library">
  <div class="between section-title"><div><div class="kicker">KNOX　 /　STUDIO</div><h1>教程总览</h1></div>
  <div class="tools"><span class="muted">${builtin.length?builtin.length+' 条内置路线　·　'+total+' 章':''}${custom.length?'　'+custom.length+' 门自定课程':''}</span>
  ${host&&builtin.length?button('pdfAll','下载合订 PDF'):''}</div></div>
  ${host?`<section class="academy" aria-label="焚天诀分篇书架">
    <div><h2>焚天诀 · 分篇书架</h2>
    <p>每篇都能单独学。点击篇名，用本机浏览器打开离线课程。</p></div>
    <div class="tools">${button('academy','打开书架 ↗','web','primary')}${button('academy','六卷原典 ↗','book')}</div>
    <nav aria-label="分篇直达" class="chapters">${Data.volumes.map(([key,label],i)=>
      `<button data-do="academy" data-id="volume-${esc(key)}"><span>${String(i+1).padStart(2,'0')}</span>${esc(label)}</button>`).join('')}</nav>
  </section>`:''}
  ${focus?`<section class="feature">${art(focus,'feature',true)}<div>
    <div class="kicker">${nDone(focus)?'继续学习':focus.id==='rust'?'推荐路线':'已选课程'}　 /　${esc(focus.level)}　·　${focus.chapters.length} 章</div>
    <h2>${esc(focus.title)}</h2><p>${esc(focus.project)}</p>
    <div class="tools">${button('continue',nDone(focus)?'继续学习　→':'开始学习　→',focus.id,'primary')}${button('view','查看目录',focus.id)}
    ${focus.id==='strek'?openStrek(focus):''}${Data.demos[focus.id]?button('demo','体验成品',focus.id):''}</div>
  </div></section>`:''}
  ${remaining.length?'<h2>我的教程</h2><div class="cards">'+remaining.map((c,i)=>card(c,i+100)).join('')+'</div>':''}
  ${list.length?`<div class="between section-title"><h2>全部路线</h2><input id="filter" type="search" placeholder="搜索语言、项目或知识点" aria-label="搜索课程"></div>
  <div class="cards" id="courseList">${list.map(card).join('')}</div>`:''}
  <div class="tip">${host?'输入想学的主题，Knox 会查阅资料并使用你选择的模型生成教程。内置课程、图解和本地练习无需请求 API。':'当前为离线阅读版。点击章节做练习，或通过打印保存 PDF。需要编译或创建课程时，请打开砺石桌面版。'}</div></div>`)
  if($('filter'))$('filter').oninput=()=>{
    const q=$('filter').value.toLowerCase().trim()
    const result=q?courses.filter(c=>[c.title,c.summary,c.track,...c.chapters.map(x=>x.title+' '+x.knowledge.join(' '))].join(' ').toLowerCase().includes(q)):list
    $('courseList').innerHTML=result.map(card).join('')||'<p>未找到匹配课程。</p>'
  }
}
function toc(c,idx){
  let group=''
  const p=level(c)
  return c.chapters.map((x,i)=>{
    const label=x.section&&group!==x.section?'<h4>'+esc(x.section)+'</h4>':''
    group=x.section
    return label+`<button data-do="chapter" data-id="${i}" class="toc-link ${idx===i?'active':''}"><span class="${p.done.includes(i)?'done':''}">${p.done.includes(i)?'✓':num(i)}</span>${esc(x.title)}</button>`
  }).join('')
}
function downloads(c){
  return `<div class="tools downloads">${button('pdf',host?'下载 PDF':'打印 / PDF')+button('zip','下载源码')+button('json','课程 JSON')+(host?button('offline','离线网页')+button('edit',c.id.startsWith('user-')?'编辑教程':'复制并定制'):'')}</div>`
}
const link=(url,text)=>`<a class="strek-link" target="_blank" rel="noopener noreferrer" href="${esc(url)}">${esc(text)} ↗</a>`
const openStrek=c=>host?button('launchStrek','打开原版 Strek ↗',c.id):link(c.sources[1],'获取官方原版')
function followAlong(){
  return `<details class="follow"><summary>跟画潮汐 · 三个可编辑进度</summary>
  <p>点下方图片保存原生文档，再用 Strek 的 File → Open Document 打开。开始前先另存一份副本。</p>
  <div class="stages">${Data.strek.map(({image,name},i)=>`<button data-do="stage" data-id="${i}" title="下载 ${name}.strek.json"><img src="${image}" alt="${name}"><span>${name.replace('-',' · ')} ↓</span></button>`).join('')}</div>
  <p>画布原点取夜空左上角，向右为 x 正方向，向下为 y 正方向。每格 20，坐标按格数记录。括号后的 → 数字表示在该点按住鼠标，沿水平向右拖动的格数。</p>
  <ol>${get('strek').follow.map(s=>'<li>'+esc(s)+'</li>').join('')}</ol>
  <p>每一道浪都要再点 (16,16)、(0,16)，点回起点闭合，去掉描边。按 V 调整图形，缩小检查轮廓后分别保存工程、SVG 和 PNG。</p></details>`
}
function strekIntro(c){
  return `<div class="strek-note"><b>原版 v0.2.4　·　Rust + GPUI</b>
    <p>原版在独立窗口中运行。新建文档后，点磁铁旁的箭头，开启 Show grid 和 Snapping 下的 Grid。按 P 点击连线，按住拖动拉出曲线。钢笔按实际位置落点。</p>
    <div class="tools">${openStrek(c)}${host?link(c.sources[1],'官方发布页'):''}</div>
    </div>
    <details class="showcase"><summary>查看 Strek 原作者的界面演示</summary>
    <img width="960" height="621" alt="Strek 原版图层、设计面板和矢量画布"></details>${followAlong()}
    <details class="research"><summary>GitHub 调研 · 从网格工具到 Figma 同类项目</summary>
    ${c.research.map(([name,url,detail])=>`<p>${link(url,name)}　${esc(detail)}</p>`).join('')}
    </details>`
}
function original(x,i){
  const rows=x.snippet.split('\n')
  const indent=Math.min(...rows.filter(s=>s.trim()).map(s=>s.match(/^ */)[0].length))
  return `<section class="source-view">
    <div class="between"><h2>读原码</h2><div class="tools">${host?button('strekCode','在旁边打开原文件',i):''}${link(x.origin,'GitHub')}</div></div>
    <div class="file-path">v0.2.4　/　${esc(x.file)}</div>
    <pre><code>${rows.map((s,j)=>`<span class="src-line"><i>${x.first+j}</i>${esc(s.slice(indent))}</span>`).join('\n')}</code></pre>
    <small>这段代码来自原仓库。下面的示例和练习可单独运行，不改原文件。</small>
  </section>`
}
function view(c,index=-1){
  if(!c)return home()
  selected=c;chapter=index
  ls.set('recent',c.id)
  const p=level(c),x=c.chapters[index]
  if(x){p.index=index;save()}
  const intro=()=>`<div class="overview">
    ${art(c,'detail')}<div class="kicker">${esc(c.track)}　/　${esc(c.level)}　 /　${c.chapters.length} 章</div>
    <h1>${esc(c.title)}</h1><p>${esc(c.summary)}</p><h3>结课作品</h3><p>${esc(c.project)}</p>
    ${c.id==='strek'?strekIntro(c):''}
    <div class="tools">${button('chapter',nDone(c)?'继续学习　→':'开始学习　→',p.index,'primary')}
    ${Data.demos[c.id]?button('demo','体验成品',c.id):''}${host&&c.id==='bay'?button('game','进入海湾'):''}</div>
    </div><div class="overview-list"><h2>课程目录</h2>${toc(c,-1)}</div>${sources(c)}
    ${c.id.startsWith('user-')?'<div class="tip">自定义课程 · 运行示例前请先核对代码。'+(host?button('delete','移除这门课'):'')+'</div>':''}`
  const exercise=()=>{
    if(x.kind==='js'||x.kind==='html'||host&&x.kind==='strek')return `<div class="editor">
      <div class="between"><b>动手练习</b><div class="tools">${button('reset','还原起始代码')}${button('run','运行并检查','','primary')}</div></div>
      <textarea autocomplete="off" autocapitalize="off" id="draft" spellcheck="false" aria-label="练习代码">${esc(drafts[c.id+'/'+index]??x.starter)}</textarea>
      <div id="results" role="status">${x.kind==='strek'?'在本机用 rustc 编译，检查 '+x.tests.length+' 组输入。':x.kind==='js'?'用你写的函数检查 '+x.cases.length+' 组输入，限时 2 秒。':'仅预览本地标签、样式和星图。脚本和表单提交已关闭。'}</div>
      <iframe title="HTML 练习预览" sandbox="" id="preview" hidden></iframe></div>`
    if(host&&['native','bay'].includes(x.kind))return button('practice','打开本章实操与判题　↗','','primary')
    return '<div class="tip">'+(x.kind==='native'||x.kind==='bay'?'下载源码可以离线练习。砺石桌面版可直接打开本章实操与判题。':'下载源码，按步骤修改本地项目，完成后回到这里核对结果。')+'</div>'
  }
  const lesson=()=>`<div class="lesson">
    <div class="kicker">${esc(x.section||c.track)}　 /　${num(index)} · ${c.chapters.length}</div>
    <h1>${esc(x.title)}</h1>
    ${c.id==='strek'?'<div class="tools">'+openStrek(c)+'<small>'+esc(x.location)+'</small></div>':''}
    <div class="chips"><b>本章知识</b>${chips(x)}</div><p>${esc(x.why)}</p>${diagram(c,x,index)}${Figures.figure(c,x,true)}
    ${c.id==='strek'?original(x,index):''}
    <h2>动手步骤</h2>${steps(x)}
    ${c.id==='strek'&&index>=8?followAlong():''}
    <div class="between"><h2>${x.example===x.starter?'起始代码':'读懂示例'}</h2>${button('copy','复制示例')}</div>${code(x.example)}
    <div class="task"><h3>自己来写</h3><p>${esc(x.exercise)}</p><b>检查结果</b><p>${esc(x.check)}</p></div>
    ${exercise()}
    <details id="solution"><summary>查看参考解</summary>${code(x.solution)}</details>
    ${c.id.startsWith('user-')?sources(c):''}
    <div class="between lesson-nav">${button('chapter',index>0?'←　上一章':'←　总览',index-1)}
      ${button('complete',p.done.includes(index)?'已学完 ✓':'标为已读',index)}
      ${button('chapter',index+1<c.chapters.length?'下一章　→':'回顾课程　→',index+1<c.chapters.length?index+1:-1,'primary')}</div>
    </div>`
  nav('view',`<div class="reader">
    <aside class="contents"><button data-do="home" class="plain">←　全部课程</button>
    <button class="book-label" data-do="view" data-id="${esc(c.id)}">${esc(c.title)}</button>
    ${summary(c)}<div class="toc">${toc(c,index)}</div></aside>
    <article class="content"><div class="reader-top between">${button('view','☰　课程目录',c.id,'toc-btn')}${downloads(c)}</div>
    ${x?lesson():intro()}</article></div>`)
  if($('vary'))$('vary').oninput=()=>{$('plot').innerHTML=Figures.draw(c,x,Number($('vary').value))}
  const showcase=root.querySelector('.showcase')
  if(showcase)showcase.ontoggle=()=>{
    const image=showcase.querySelector('img')
    if(showcase.open)image.src=Data.showcase
    else image.removeAttribute('src')
  }
  const list=document.querySelector('.contents .toc')
  const active=list.querySelector('.active')
  if(active)list.scrollTop=Math.max(0,active.offsetTop-list.offsetTop-list.clientHeight/2)
  if($('draft')){
    $('draft').oninput=saveDraft
    $('draft').onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'&&!e.isComposing){e.preventDefault();run()}}
  }
}
function saveDraft(){
  drafts[selected.id+'/'+chapter]=$('draft').value.slice(0,24000);ls.set('exercises',drafts)
}
function done(manual=false){
  const p=level(selected)
  if(!p.done.includes(chapter))p.done.push(chapter)
  else if(manual)p.done=p.done.filter(n=>n!==chapter)
  save()
  const b=root.querySelector('[data-do=complete]')
  if(b)b.textContent=p.done.includes(chapter)?'已学完 ✓':'标为已读'
  const aside=root.querySelector('.contents')
  const list=aside.querySelector('.toc')
  list.innerHTML=toc(selected,chapter)
  aside.querySelector('.progress').outerHTML=summary(selected)
}
let pendingRust
function runRust(source){
  return new Promise((resolve,reject)=>{
    const ticket=crypto.randomUUID()
    pendingRust={ticket,resolve,reject}
    post('strekRun',{ticket,id:selected.id,index:chapter,code:source})
  })
}
async function run(){
  if(running||!$('draft'))return
  const area=$('draft'),x=selected.chapters[chapter],source=area.value,r=$('results')
  if(source.length>24000)throw Error('练习代码请限制在 24,000 字内。')
  saveDraft();running=true;r.textContent='正在检查…'
  try{
    const results=x.kind==='strek'?await runRust(source):x.kind==='js'?await Practice.javascript(x,source):Practice.html(x,source,Data.stars,$('preview'))
    if(!area.isConnected||area.value!==source){r.textContent='代码已变化，请重新运行。';return}
    const count=results.filter(t=>t.ok).length,pass=count===results.length
    if(x.kind==='strek'){
      const t=results[0]
      r.innerHTML='<b class="'+(pass?'done':'')+'">'+esc(t.label)+'</b>'+(t.note?'<div>首次输出　'+esc(t.note)+'</div>':'')
      if(pass)done()
      return
    }
    r.innerHTML='<b class="'+(pass?'done':'')+'">通过 '+count+' / '+results.length+' 项</b>'+results.map(t=>'<div>'+ (t.ok?'✓ ':'× ')+esc(t.label)+(t.ok?'':'　'+esc(t.note))+'</div>').join('')
    if(pass)done()
  }catch(e){r.textContent=e.message}finally{running=false}
}
function spec(){
  nav('spec',`<div class="form-page"><div class="kicker">KNOX　 /　COURSE JSON　1</div><h1>制课规范</h1>
    <p>一门课程围绕一个能演示、能复查的作品展开。从第一步如何运行环境讲起，每章只推进一段逻辑。</p>
    <div class="task"><h3>课程层</h3><p>只写一个主题即可，默认联网查资料。也可以补充公开链接、笔记、学习起点和作品要求。不要填令牌、登录信息或私密材料。</p></div>
    <h2>每章的顺序</h2><ol><li>先列出本章会用到的知识点，解释术语和原因。</li><li>用三段图解表达输入、处理和结果。接着给出至少两步可操作的说明。</li>
    <li>放一个小示例，再布置需要自己动手的不同练习。</li><li>写清检查方法和预期结果，参考解单独折叠。</li></ol>
    <p>Three.js 课程备好引擎和画面素材。交互、运动、计分与判断逻辑留给学生完成。自动制课每次 2 至 10 章，手工导入可包含 1 至 48 章。</p>
    <h2>可导入的 JSON 模板</h2>${code(JSON.stringify(template(),null,2))}
    <div class="tools">${button('template','下载模板','','primary')}${host?button('generate','开始制课'):''}${button('home','返回总览')}</div></div>`)
}
function template(){
  return {version:1,track:'JavaScript',level:'零基础',sources:[],...Data.schema}
}
const model=id=>profiles.find(p=>p.id===id)
let updateForm
function generate(){
  const m=formDraft
  const id=m.profile&&model(m.profile)?m.profile:model(current)?.id||profiles[0]?.id
  nav('generate',`<div class="form-page"><div class="kicker">KNOX　 /　CREATE</div>
    <h1>今天想学什么？</h1>
    <p>写一个主题就能开始。Knox 会查阅资料，按你的起点安排图解、练习和最终项目。</p>
    <form id="builder">
    <label for="topic">课程主题</label>
    <input name="topic" id="topic" maxlength="600" value="${esc(m.topic)}" placeholder="例如，用 Rust 从零做一个命令行待办清单">
    <label class="check"><input type="checkbox" name="search" id="search" ${m.search!==false?'checked':''}>联网搜索主题并附上参考资料</label>
    <div class="form-row"><label>编程语言<input name="track" list="tracks" placeholder="根据主题自动选择" maxlength="45" value="${esc(m.track)}"><datalist id="tracks">${['C','Python','Rust','HTML','JavaScript','Three.js'].map(n=>'<option>'+n+'</option>').join('')}</datalist></label>
    <label>起点<select name="level">${options(['零基础','已懂基本语法','做过小项目'].map(n=>[n,n]),m.level)}</select></label>
    <label>章节数<input name="count" type="number" min="2" max="10" value="${esc(m.count||4)}" required></label></div>
    <details id="extras" ${m.url||m.material||m.goal?'open':''}><summary>添加链接、材料或项目要求（可选）</summary>
      <label>公开网页<input id="link" type="url" name="url" placeholder="https://…" value="${esc(m.url)}" maxlength="2400"></label>
      <small>填了链接就会读取该网页。只填链接或材料时直接按资料制课，不额外搜索。</small>
      <label>补充材料<textarea name="material" rows="3" maxlength="14000" placeholder="自己的笔记或讲稿">${esc(m.material)}</textarea></label>
      <label>最终项目和要求<textarea name="goal" rows="2" maxlength="600" placeholder="想完成什么作品？怎样检查结果？">${esc(m.goal)}</textarea></label>
    </details>
    <label>制课信源<select name="profile" id="profile">${options(profiles.map(p=>[p.id,p.name+' / '+p.model+(p.persistent?' / Persistent':p.effort&&p.effort!=='auto'?' / '+p.effort:'')]),id)}</select></label>
    <label class="check"><input type="checkbox" name="override" id="override" ${m.override?'checked':''}>仅本次更换模型或思考强度</label>
    <div class="form-row" id="oneTime" hidden>
      <label>模型 ID<input name="unitModel" id="unitModel" list="unitModels" maxlength="200" spellcheck="false"><datalist id="unitModels"></datalist></label>
      <label>思考强度<select id="unitEffort" name="unitEffort"></select></label>
    </div>
    <small id="billing" aria-live="polite"></small>
    <div class="tools"><button id="make" class="primary" type="submit">生成并保存课程</button>${button('cancel','停止生成')}${button('connect','管理连接')}${button('spec','查看规范')}</div>
    </form><div id="generation" role="status"></div>
    <section id="repair" hidden>
      <label for="repairInput">待修订的课程 JSON</label>
      <small>草稿只保留在当前面板，关闭前请复制或保存。可补全缺失字段，或只保留完整章节。校验不会再次调用模型。</small>
      <textarea spellcheck="false" id="repairInput" maxlength="400000" rows="13"></textarea>
      <div class="tools"><button class="primary" id="salvage">校验并保存草稿</button><button id="discard">放弃草稿</button></div>
    </section></div>`)
  const form=$('builder')
  const remember=()=>{formDraft={...Object.fromEntries(new FormData(form)),search:$('search').checked}}
  function strength(old){
    const p=model($('profile').value)
    if(!p)return
    const levels=KnoxModels.levels({...p,model:$('unitModel').value.trim()}).filter(s=>s!=='persistent')
    $('unitEffort').innerHTML=options([['auto','模型默认'],...levels.map(v=>[v,v])],old)
  }
  function resetChoice(draft={}){
    const p=model($('profile').value)
    if(!p)return
    $('unitModel').value=draft.unitModel||p.model
    $('unitModel').readOnly=KnoxModels.strata(p)
    const ids=[...new Set([p.model,...(KnoxModels.official(p)?KnoxModels.daily:[])])]
    $('unitModels').replaceChildren(...ids.map(v=>new Option(v,v)))
    strength(draft.unitEffort||p.effort)
  }
  resetChoice(m.override&&m.profile===id?m:{})
  const toggle=()=>{
    const p=model($('profile').value),search=$('search').checked
    const once=$('override').checked&&!!p
    $('oneTime').hidden=!once
    $('unitModel').required=once
    $('override').disabled=!p||waiting
    for(const k of ['profile','unitModel','unitEffort'])$(k).disabled=waiting
    $('search').disabled=waiting
    $('make').disabled=!p||waiting||!!recovery
    form.querySelector('[data-do="cancel"]').hidden=!waiting
    const network=search?(p?.protocol==='responses'?'有主题时由服务商搜索，搜索可能另计费。':'有主题时由 Knox 联网读取编程文档，在本机匹配章节。'):'已关闭主题搜索。'
    $('billing').textContent=p?(p.kind==='local'?'本地模型制课。':'主题和材料会发给所选 API，按用量计费。')+network+(p.persistent&&!once?'本次使用普通请求，对话仍保留 Persistent。':''):'请先添加本地模型或 API。'
  }
  updateForm=toggle
  toggle()
  if(recovery){
    $('repair').hidden=false
    $('generation').classList.add('bad')
    $('generation').textContent=recovery.reason
    $('repairInput').value=recovery.text
    $('repairInput').oninput=e=>{recovery.text=e.target.value}
    $('salvage').onclick=()=>post('salvage',{text:recovery.text})
    $('discard').onclick=()=>{recovery=undefined;$('repair').hidden=true;$('generation').textContent='';$('generation').classList.remove('bad');toggle()}
    $('generation').scrollIntoView({block:'start'})
  }
  form.oninput=()=>{if(!waiting)remember()}
  $('search').onchange=()=>{toggle();remember()}
  $('link').oninvalid=()=>{$('extras').open=true}
  $('profile').onchange=()=>{resetChoice();toggle();remember()}
  $('override').onchange=()=>{toggle();remember()}
  $('unitModel').oninput=()=>strength($('unitEffort').value)
  form.onsubmit=e=>{
    e.preventDefault()
    if(waiting||recovery)return
    remember()
    if(!formDraft.topic.trim()&&!formDraft.material.trim()&&!formDraft.url.trim()){
      $('topic').focus()
      return message('写下想学的主题就能开始，也可以提供链接或材料。',true)
    }
    message('')
    waiting=true;toggle()
    $('generation').textContent='正在准备课程…'
    post('generate',{options:formDraft})
  }
  form.querySelectorAll('button[data-do]').forEach(b=>b.type='button')
}
function edit(c){
  editing=JSON.parse(JSON.stringify(c))
  const field=(title,k,value,rows=1)=>`<label>${title}${rows>1?`<textarea data-field="${k}" rows="${rows}">${esc(value)}</textarea>`:`<input data-field="${k}" value="${esc(value)}">`}</label>`
  const draw=idx=>{
    nav('edit',`<div class="form-page"><div class="kicker">EDIT　 /　编辑课程</div><h1>编辑教程</h1>
    <p>${c.id.startsWith('user-')?'调整章节标题或顺序会重置本课的阅读标记。':'将保存为单独的图文教程，原课、判题器和素材包继续保留在原位置。'}</p>
    ${field('课程名','title',editing.title)}<div class="form-row">${field('语言','track',editing.track)}${field('起点','level',editing.level)}</div>
    ${field('总览','summary',editing.summary,3)}${field('最终项目','project',editing.project,3)}${field('参考资料 · 每行一个公开网址','sources',editing.sources.join('\n'),2)}
    <div id="editList">${editing.chapters.map((x,i)=>`<details data-index="${i}" ${idx===i?'open':''}><summary>${num(i)}　${esc(x.title)}</summary>
      <div class="tools">${button('up','上移',i)+button('down','下移',i)+button('remove','移除本章',i)}</div>
      ${field('章节名','title',x.title)}${field('本章知识 · 每行一项','knowledge',x.knowledge.join('\n'),3)}
      ${field('讲解','why',x.why,3)}${field('图解 · 每行一项，共三项','diagram',x.diagram.join('\n'),3)}${field('步骤 · 每行一步','steps',x.steps.join('\n'),4)}
      ${field('示例代码','example',x.example,6)}${field('独立练习','exercise',x.exercise,3)}${field('验收方法','check',x.check,3)}${field('参考解','solution',x.solution,6)}</details>`).join('')}</div>
      <div class="tools">${button('add','＋ 新增章节')+button('saveEdit','保存修改','','primary')+button('view','取消',c.id)}</div></div>`)
    root.oninput=e=>{
      const k=e.target.dataset.field
      if(stage!=='edit'||!k)return
      const i=e.target.closest('details')?.dataset.index
      const obj=i===undefined?editing:editing.chapters[+i]
      obj[k]=Array.isArray(obj[k])?e.target.value.split('\n').map(s=>s.trim()).filter(Boolean):e.target.value
    }
    if(idx>=0)root.querySelector('details[open]')?.scrollIntoView({block:'center'})
  }
  editingAction=(act,i)=>{
    const arr=editing.chapters
    if(act==='add'){if(arr.length>=48)return message('每门课最多 48 章。',true);arr.push(structuredClone(Data.schema.chapters[0]));return draw(arr.length-1)}
    if(act==='remove'){if(arr.length===1)return message('请至少保留一章。',true);arr.splice(i,1);return draw(Math.max(0,i-1))}
    const j=act==='up'?i-1:i+1
    if(j>=0&&j<arr.length){[arr[i],arr[j]]=[arr[j],arr[i]];draw(j)}
  }
  draw(-1)
}
let editingAction
function download(filename,data,mime){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([data],{type:mime}))
  a.download=filename;a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),4000)
}
function saveFile(type,c){
  if(host)return post('export',{format:type,id:c?.id})
  if(type==='template')return download('course-template.json',JSON.stringify(template(),null,2),'application/json')
  if(type==='json')return download('course.json',JSON.stringify(c,null,2),'application/json')
  if(type==='zip')return download(c.id+'-project.zip',Uint8Array.from(atob(Data.extra[c.id]),s=>s.charCodeAt(0)),'application/zip')
  $('printRoot').innerHTML=Book.render(c?[c]:courses)
  window.print()
}
window.addEventListener('afterprint',()=>{$('printRoot').replaceChildren()})
async function action(act,id){
  switch(act){
    case 'home':return home()
    case 'back':case 'import':case 'connect':case 'cancel':return post(act)
    case 'view':return view(get(id))
    case 'chapter':return view(selected,+id)
    case 'continue':return view(get(id),level(get(id)).index)
    case 'spec':return spec()
    case 'generate':return generate()
    case 'practice':return post('practice',{id:selected.id,index:chapter})
    case 'academy':return post('academy',{id})
    case 'game':return post('game')
    case 'launchStrek':return post(act,{id:'strek'})
    case 'strekCode':return post(act,{id:'strek',index:+id})
    case 'stage':{
      if(host)return post('export',{format:'stage',id:'strek',index:+id})
      const {name,native}=Data.strek[+id]
      return download(name+'.strek.json',native,'application/json')
    }
    case 'demo':{
      const c=get(id)
      $('demoTitle').textContent=c.title+'　·　成品预览'
      $('app').dataset.course=id
      $('app').srcdoc=Data.demos[id]
      $('demo').showModal();return
    }
    case 'close':return $('demo').close()
    case 'complete':return done(true)
    case 'run':return run()
    case 'reset':$('draft').value=selected.chapters[chapter].starter;saveDraft();$('results').textContent='已还原起始代码。';if($('preview'))$('preview').hidden=true;return
    case 'copy':{
      const text=selected.chapters[chapter].example
      if(host)post('copy',{id:selected.id,index:chapter})
      else await navigator.clipboard.writeText(text)
      return message('已复制示例。')
    }
    case 'edit':return edit(selected)
    case 'up':case 'down':case 'remove':case 'add':return editingAction(act,+id)
    case 'delete':return post('delete',{id:selected.id})
    case 'saveEdit':return post('save',{course:editing})
    case 'printAll':case 'pdfAll':return saveFile('pdf')
    case 'template':case 'pdf':case 'zip':case 'offline':case 'json':return saveFile(act,selected)
  }
}
$('demo').onclose=()=>{$('app').removeAttribute('srcdoc')}
document.addEventListener('click',e=>{
  const link=e.target.closest('.refs a,a.strek-link')
  if(link&&host){e.preventDefault();post('source',{id:selected.id,url:link.getAttribute('href')});return}
  const b=e.target.closest('button[data-do]')
  if(!b||b.disabled)return
  e.preventDefault()
  action(b.dataset.do,b.dataset.id).catch(err=>message(err.message,true))
})
function initial(id){
  const [cid,ix]=(id||'').split('/')
  if(cid==='generate'&&host)generate()
  else if(get(cid))view(get(cid),Number(ix)>0&&Number(ix)<=get(cid).chapters.length?Number(ix)-1:-1)
  else if(courses.length===1)view(courses[0])
  else home()
}
if(host){
  addEventListener('message',({data:m,origin})=>{
    if(origin!==location.origin||!m)return
    if(m.type==='strekResult'&&pendingRust&&m.ticket===pendingRust.ticket){
      const {resolve,reject}=pendingRust
      pendingRust=undefined
      if(m.error)return reject(Error(m.error))
      const x=m.result
      resolve([{ok:x.passed,label:x.summary,note:x.output||''}])
    }else if(m.type==='library'){
      if(waiting&&m.select?.startsWith('user-'))formDraft={profile:formDraft.profile}
      courses=Data.courses.concat(m.custom)
      profiles=m.profiles;current=m.current
      progress={...progress,...m.progress}
      if(m.reset){delete progress[m.reset];ls.set('reading',progress)}
      if(m.select!==undefined||!stage)initial(m.select||'')
      else if(stage==='generate'&&!waiting)generate()
      else if(stage==='home')home()
      else if(stage==='view'&&selected)view(get(selected.id),chapter)
    }else if(m.type==='draft'){
      recovery=m
      if(stage==='generate')generate()
      else message(m.reason+' 请回到「主题制课」修订草稿。',true)
    }else if(m.type==='recovered'){
      recovery=undefined
    }else if(m.type==='notice'){
      if($('generation')){$('generation').classList.toggle('bad',!!m.error);$('generation').textContent=m.text;$('generation').scrollIntoView({block:'nearest'})}
      else message(m.text,m.error)
    }else if(m.type==='idle'){
      waiting=false
      if($('builder'))updateForm()
    }
  })
  post('ready')
}else initial(location.hash.slice(1)||Data.selected)
