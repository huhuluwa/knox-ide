import {basicSetup} from 'codemirror'
import {EditorView,keymap} from '@codemirror/view'
import {EditorState,Compartment} from '@codemirror/state'
import {indentWithTab,undo,redo,indentMore,indentLess} from '@codemirror/commands'
import {openSearchPanel} from '@codemirror/search'
import {oneDark} from '@codemirror/theme-one-dark'
import {javascript} from '@codemirror/lang-javascript'
import {python} from '@codemirror/lang-python'
import {rust} from '@codemirror/lang-rust'
import {cpp} from '@codemirror/lang-cpp'
import {html} from '@codemirror/lang-html'
import {css} from '@codemirror/lang-css'
import {json} from '@codemirror/lang-json'
import {markdown} from '@codemirror/lang-markdown'
import {sql} from '@codemirror/lang-sql'
import {createElement,PanelLeft,Files,BookOpen,Sparkles,Save,Play,RefreshCw,FolderPlus,FilePlus2,HardDrive,FolderOpen,Import,Send,Plus,Ellipsis,Undo2,Redo2,Search,WrapText,Share,Maximize2,X,SquareTerminal,Keyboard,Folder,FileCode2,FileText,ChevronRight,Dot} from 'lucide'

const icons={PanelLeft,Files,BookOpen,Sparkles,Save,Play,RefreshCw,FolderPlus,FilePlus2,HardDrive,FolderOpen,Import,Send,Plus,Ellipsis,Undo2,Redo2,Search,WrapText,Share,Maximize2,X,SquareTerminal,Keyboard}
const $=id=>document.getElementById(id), side=document.querySelector('aside')
const el=(tag,s='',cls='')=>{let n=document.createElement(tag);n.textContent=s;n.className=cls;return n}
const icon=(i,color)=>createElement(i,{class:'glyph',color:color||'currentColor','aria-hidden':true})
for(const b of document.querySelectorAll('[data-icon]')){
  b.prepend(icon(icons[b.dataset.icon]))
  b.title=b.getAttribute('aria-label')||b.textContent
  b.setAttribute('aria-label',b.title)
}
const pref=(k,fallback)=>{try{return localStorage.getItem('knox.'+k)??fallback}catch{return fallback}}
const remember=(k,v)=>{try{localStorage.setItem('knox.'+k,v)}catch{}}
let toastTimer
function toast(s){$('toast').textContent=s;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3300)}
function fail(e){toast(e?.message??String(e))}
function safe(f){return (...args)=>Promise.resolve().then(()=>f(...args)).catch(fail)}
function button(s,fn,cls=''){let b=el('button',s,cls);b.type='button';b.onclick=safe(fn);return b}
function bind(id,fn){$(id).onclick=safe(fn)}
function call(op,fields={}){return window.webkit.messageHandlers.knox.postMessage({op,...fields})}
function modal(title,{message,input,textArea,options,accept='确定',readOnly}={}){
  if($('dialog').open)return Promise.resolve(null)
  return new Promise(resolve=>{
    const form=$('modal'), dialog=$('dialog')
    const finish=v=>{dialog.close();resolve(v)}
    form.replaceChildren(el('h3',title))
    if(message)form.append(el(readOnly?'pre':'p',message))
    let field
    if(input!=null){
      field=el(textArea?'textarea':'input')
      field.value=input; field.spellcheck=false;field.autocapitalize='off'
      if(textArea)field.rows=6
      form.append(field)
    }
    if(options)for(const [value,name] of options)form.append(button(name,()=>finish(value),'option'))
    const row=el('div','','buttons')
    if(!readOnly)row.append(button('取消',()=>finish(null)))
    if(!options)row.append(button(accept,()=>finish(field?field.value:true),'accent'))
    form.append(row)
    form.onsubmit=e=>{e.preventDefault();if(!options)finish(field?field.value:true)}
    dialog.oncancel=()=>resolve(null)
    dialog.showModal()
    if(field){field.focus();field.select()}
  })
}
const small=matchMedia('(max-width:760px)')
let mode='files',external=false,folder='',entries=[],docs=[],active=null,serial=0
const wrap=new Compartment()
let wrapped=pref('wrap','1')==='1',size=Number(pref('size','16'))
function show(m=mode,open=true){
  mode=m;side.hidden=!open
  side.classList.toggle('wide',m!=='files')
  for(const [id,view] of [['files','explorer'],['learn','workshop'],['ask','assistant']]){
    $(id).classList.toggle('on',m===id&&open)
    $(view).hidden=id!==m
  }
  $('shade').hidden=!small.matches||!open
  editor.requestMeasure()
}
small.addEventListener('change',()=>show(mode,!small.matches))
for(const id of ['files','learn','ask'])bind(id,()=>show(id,id!==mode||side.hidden))
for(const id of ['toggle','shade'])bind(id,()=>show(mode,side.hidden))
const langMap={js:['JavaScript',javascript,'#efd474'],mjs:['JavaScript',javascript,'#efd474'],cjs:['JavaScript',javascript,'#efd474'],jsx:['JSX',()=>javascript({jsx:true}),'#6ed1ff'],ts:['TypeScript',()=>javascript({typescript:true}),'#79affc'],tsx:['TSX',()=>javascript({typescript:true,jsx:true}),'#79affc'],py:['Python',python,'#79bdf3'],rs:['Rust',rust,'#ffab86'],c:['C',cpp],h:['C / C++',cpp],cpp:['C++',cpp],sql:['SQL',sql],html:['HTML',html,'#ff998e'],htm:['HTML',html,'#ff998e'],css:['CSS',css,'#ba9aff'],json:['JSON',json,'#efce85'],md:['Markdown',markdown,'#77e4ca']}
const lang=name=>langMap[name.split('.').pop().toLowerCase()]||['文本',()=>[]]
const join=(a,b)=>a?a+'/'+b:b, base=path=>path.split('/').at(-1), dir=path=>path.split('/').slice(0,-1).join('/')
const fileIcon=name=>icon(lang(name)[0]==='文本'?FileText:FileCode2,lang(name)[2]||'#9cabbc')
function position(){
  let s=editor.state,p=s.selection.main.head,l=s.doc.lineAt(p)
  $('position').textContent=active?'行 '+l.number+'，列 '+(p-l.from+1):''
}
const editor=new EditorView({parent:$('editor')})
function stateFor(doc){
  return EditorState.create({doc:doc.saved,extensions:[
    basicSetup,oneDark,lang(doc.path)[1](),wrap.of(wrapped?EditorView.lineWrapping:[]),
    keymap.of([indentWithTab]),EditorView.contentAttributes.of({autocorrect:'off',autocapitalize:'off',spellcheck:'false','aria-label':'代码编辑器'}),
    EditorView.updateListener.of(u=>{
      if(doc!==active)return
      if(u.selectionSet||u.docChanged)position()
      if(!u.docChanged)return
      doc.state=u.state;doc.dirty=true;doc.error='';doc.rev++
      clearTimeout(doc.timer)
      doc.timer=setTimeout(()=>save(doc).catch(fail),800)
      status()
    })
  ]})
}
const textOf=d=>d?(d===active?editor.state:d.state).doc.toString():''
const formatted=d=>d.crlf?textOf(d).replace(/\n/g,'\r\n'):textOf(d)
function status(){
  $('status').textContent=!active?'':active.error?'保存失败 · 请另存':active.busy?'正在写入…':active.dirty?'待保存':'已保存'
  $('status').classList.toggle('bad',!!active?.error)
  for(const id of ['run','save','export','undo','redo','find','wrap'])$(id).disabled=!active
  for(const d of docs)if(d.dot)d.dot.replaceChildren(icon(d.dirty?Dot:X,d.error?'#ff998e':d.dirty?'#7de3d3':null))
}
async function save(d){
  if(!d)return
  if(d.busy)await d.busy
  if(!d.dirty)return
  clearTimeout(d.timer)
  let source=formatted(d),rev=d.rev
  d.busy=call('save',{path:d.path,source,bom:d.bom,previous:d.saved})
  status()
  try{await d.busy;d.saved=source;d.dirty=d.rev!==rev;d.error=''}
  catch(e){d.error=e.message||String(e);throw e}
  finally{d.busy=null;status()}
  if(d.dirty)await save(d)
}
async function flush(){for(const d of docs)await save(d)}
window.knoxFlush=safe(flush)
document.addEventListener('visibilitychange',()=>{if(document.hidden)window.knoxFlush()})
function tabs(){
  $('tabs').replaceChildren()
  for(const d of docs){
    let tab=el('div','','tab'+(d===active?' selected':'')),b=button('',()=>activate(d))
    b.title=d.path;b.append(fileIcon(d.path),el('span',docs.some(x=>x!==d&&base(x.path)===base(d.path))?d.path:base(d.path)))
    d.dot=button('',()=>close(d));d.dot.setAttribute('aria-label','关闭 '+base(d.path))
    tab.append(b,d.dot);$('tabs').append(tab)
    if(d===active)requestAnimationFrame(()=>tab.scrollIntoView({block:'nearest',inline:'nearest'}))
  }
  status();position()
}
function activate(d){
  if(active){active.state=editor.state;active.scroll=editor.scrollDOM.scrollTop}
  active=d
  $('editor').hidden=!d;$('empty').hidden=!!d;$('keys').hidden=!d
  if(d){
    editor.setState(d.state)
    editor.dispatch({effects:wrap.reconfigure(wrapped?EditorView.lineWrapping:[])})
    editor.scrollDOM.scrollTop=d.scroll||0
    if(!external)remember('last',d.path)
  }
  $('lang').textContent=d?lang(d.path)[0]:''
  $('attach').checked=false
  $('panel').hidden=true
  $('output').replaceChildren()
  tabs();renderFiles()
  if(small.matches)show(mode,false)
}
async function close(d){
  try{await save(d)}catch(e){
    if(!await modal('放弃未保存的更改？',{message:e.message,accept:'放弃更改'}))return
  }
  clearTimeout(d.timer)
  docs=docs.filter(x=>x!==d)
  if(active===d)activate(docs.at(-1)||null);else tabs()
}
async function load(path){
  let d=docs.find(x=>x.path===path)
  if(!d){
    const {source,bom}=await call('read',{path})
    d={path,bom,saved:source,crlf:/\r\n/.test(source),rev:0,dirty:false}
    d.state=stateFor(d);docs.push(d)
  }
  activate(d)
}
function renderFiles(){
  $('tree').replaceChildren();$('crumb').replaceChildren(button(external?'授权目录':'本机文稿',()=>list('')))
  let prefix=''
  if(folder)for(const f of folder.split('/')){
    prefix=join(prefix,f);const dest=prefix
    $('crumb').append(icon(ChevronRight),button(f,()=>list(dest)))
  }
  $('crumb').scrollLeft=$('crumb').scrollWidth
  if(!entries.length)$('tree').append(el('p','此目录为空，点上方加号新建文件。'))
  for(const item of entries){
    const path=join(folder,item.name)
    let b=button('',()=>item.dir?list(path):load(path),active?.path===path?'on':'')
    b.title=item.name;b.append(item.dir?icon(Folder,'#77e4ca'):fileIcon(item.name),el('span',item.name))
    $('tree').append(b)
  }
}
async function list(path=folder){
  const version=++serial
  const data=await call('list',{path})
  if(serial!==version)return
  entries=data.sort((a,b)=>Number(b.dir)-Number(a.dir)||a.name.localeCompare(b.name,'zh-CN',{numeric:true}))
  folder=path;renderFiles()
}
async function create(name,source='',isDir=false,bom=false,autoOpen=false){
  if(!name)return
  if(/[/\\:\x00-\x1f]/.test(name)||/^\.\.?$/.test(name)||!name.trim())throw Error('请输入不含路径分隔符的文件名。')
  const path=join(folder,name)
  await list()
  if(entries.some(t=>t.name===name)){
    if(autoOpen)return load(path)
    throw Error('已存在同名文件，请换一个名称。')
  }
  await call(isDir?'mkdir':'create',{path,source,bom})
  if(isDir)await list(path)
  else{await list();await load(path)}
}
async function add(isDir=false,name=isDir?'新项目':'main.js',source='',bom=false){
  const answer=await modal(isDir?'新建文件夹':'保存为新文件',{input:name,message:'位置  /'+folder,accept:'新建'})
  if(answer)await create(answer,source,isDir,bom)
}
async function switchRoot(op){
  await flush()
  editor.contentDOM.blur()
  const label=await call(op)
  external=op==='folder';$('workspace').textContent=external?label:'Knox IDE';$('home').hidden=!external
  docs=[];entries=[];folder='';activate(null)
  await list('');show('files')
}
for(const id of ['home','folder'])bind(id,()=>switchRoot(id))
bind('startFolder',()=>switchRoot('folder'))
bind('refresh',async()=>{await list();toast('文件列表已更新')})
bind('newFolder',()=>add(true))
for(const id of ['new','plus','startNew'])bind(id,()=>add())
bind('import',async()=>{const d=await call('import');await add(false,d.name,d.source,d.bom)})
bind('export',async()=>{if(active){await call('export',{name:base(active.path),source:formatted(active),bom:active.bom});toast('副本已导出')}})
bind('save',async()=>{await save(active);toast('已保存到当前目录')})
bind('undo',()=>undo(editor))
bind('redo',()=>redo(editor))
bind('find',()=>openSearchPanel(editor))
bind('wrap',()=>{
  wrapped=!wrapped;remember('wrap',wrapped?'1':'0')
  $('wrap').classList.toggle('on',wrapped)
  editor.dispatch({effects:wrap.reconfigure(wrapped?EditorView.lineWrapping:[])})
})
function applySize(){document.documentElement.style.setProperty('--size',size+'px');remember('size',size);editor.requestMeasure()}
bind('more',async()=>{
  const opts=[['bigger','增大字号'],['smaller','减小字号'],['notice','关于 Knox 与开源许可']]
  if(active)opts.unshift(['copy','另存为新文件'],['reload','从磁盘重新载入'])
  if(active?.error)opts.unshift(['why','查看保存失败原因'])
  const result=await modal('编辑器',{options:opts})
  if(result==='why')await modal('保存失败',{message:active.error,readOnly:true})
  if(result==='copy')await add(false,base(active.path),formatted(active),active.bom)
  if(result==='reload'){
    let d=active
    if(d.busy)await d.busy.catch(()=>{})
    if(d.dirty&&!await modal('重新载入？',{message:'这会放弃未保存的更改。',accept:'重新载入'}))return
    let {source,bom}=await call('read',{path:d.path})
    clearTimeout(d.timer)
    d.bom=bom;d.crlf=/\r\n/.test(source);d.saved=source;d.dirty=false;d.error='';d.state=stateFor(d)
    active=null;activate(d)
  }
  if(result==='notice')await modal('Knox IDE · 1.0.3',{message:window.knoxNotices,readOnly:true})
  if(['bigger','smaller'].includes(result)){size=Math.max(12,Math.min(28,size+(result==='bigger'?1:-1)));applySize()}
})
for(const key of ['⇥','⇤','{','}','(',')','[',']',':',';','=','"',"'",'→','<','>','/','_','+','-','#','!','|','&','%','*','\x60']){
  let b=button(key,()=>{
    if(!active)return
    if(key==='⇥')indentMore(editor)
    else if(key==='⇤')indentLess(editor)
    else editor.dispatch(editor.state.replaceSelection(key==='→'?'=>':key))
    editor.focus()
  })
  b.onpointerdown=e=>e.preventDefault();$('keys').append(b)
}

function report(message,title='输出'){
  $('title').textContent=title
  $('panel').hidden=false;$('panel').classList.remove('big')
  $('output').classList.remove('preview')
  $('output').textContent=message;$('output').scrollTop=0
  if(small.matches)show(mode,false)
}
bind('console',()=>{$('panel').hidden=!$('panel').hidden})
bind('expand',()=>$('panel').classList.toggle('big'))
bind('hide',()=>{$('panel').hidden=true;$('output').replaceChildren()})
let stdin='',running=false
bind('stdin',async()=>{
  const answer=await modal('运行输入',{message:'每行一个输入值，供 Python input() 或 JavaScript prompt() 读取。',input:stdin,textArea:true})
  if(answer!==null){stdin=answer;$('stdin').classList.toggle('on',!!stdin)}
})
async function run(){
  if(!active||running)return
  running=true
  const d=active,name=base(d.path),source=textOf(d)
  report('正在运行…',name)
  try{
    const files=Object.create(null)
    if(/\.(html?|css)$/i.test(name)){
      let html=source
      const read=async f=>{
        const path=join(dir(d.path),f)
        const opened=docs.find(o=>o.path===path)
        try{return opened?textOf(opened):(await call('read',{path})).source}catch{return ''}
      }
      if(/\.css$/i.test(name))html=files['index.html']=await read('index.html')
      const refs=[...html.matchAll(/(?:src|href)\s*=\s*["'](?:\.\/)?([^:/\\?"'<>]+\.(?:css|[cm]?js|svg))(?:[?#][^"']*)?["']/gi)]
      let used=0
      for(const [,f] of refs.slice(0,24)){
        if(Object.hasOwn(files,f))continue
        const data=await read(f)
        if(data&&(used+=data.length)<2000000)files[f]=data
      }
      if(/^knox-html-\d+\.html$/i.test(name)&&!files['stars.svg'])
        files['stars.svg']=new TextDecoder().decode(Uint8Array.from(atob(KnoxCourses.stars.split(',')[1]),c=>c.charCodeAt(0)))
    }
    const result=await KnoxRun.run(name,source,{files,stdin})
    if(d!==active)return
    report(result.output||(result.ok?'运行完成，无输出。':'未能运行'),(result.ok?'运行完成 · ':'运行提示 · ')+name)
    if(result.html){
      const frame=el('iframe');frame.title='离线网页预览'
      frame.setAttribute('sandbox','allow-scripts allow-forms')
      frame.srcdoc=result.html;$('output').classList.add('preview');$('output').replaceChildren(frame);$('panel').classList.add('big')
    }
    if(result.generated)for(const [file,data] of Object.entries(result.generated))
      $('output').append(button('另存临时文件  '+file,()=>add(false,file,data)))
  }finally{running=false}
}
bind('run',run)
bind('send',async()=>{
  const url=$('url').value.trim(),model=$('model').value.trim(),key=$('key').value.trim()
  const q=$('query').value.trim()
  if(!q||!model||!url)throw Error('请填写接口、模型和问题。')
  const query=q+($('attach').checked&&active?'\n\n文件 '+base(active.path)+'\n'+textOf(active):'')
  $('send').disabled=true;$('response').textContent='等待模型回复…'
  try{
    $('response').textContent=await call('ask',{url,model,key,query})
    remember('model',model);remember('url',url)
  }catch(e){$('response').textContent=e.message||String(e)}
  finally{$('send').disabled=false}
})
$('url').value=pref('url',$('url').value);$('model').value=pref('model','')
$('url').addEventListener('input',()=>{$('key').value=''})
document.addEventListener('keydown',e=>{
  if($('dialog').open||(!e.metaKey&&!e.ctrlKey)||e.altKey)return
  const action={s:'save',n:'plus',o:'import',f:'find',Enter:'run'}[e.key]
  if(action){e.preventDefault();e.stopPropagation();$(action).click()}
},true)
const welcome=[
  ['hello.js','// 欢迎使用 Knox IDE · 砺石\n// 修改下面的名字，然后点右上角的「运行」。\n\nconst name = "Knox";\nconst routes = ["JavaScript", "Python", "HTML"];\n\nfunction greet(name) {\n  return "你好，" + name + "！";\n}\n\nconsole.log(greet(name));\nfor (const [i, route] of routes.entries()) {\n  console.log(i + 1, route);\n}\n'],
  ['main.py','# 程序使用独立的临时目录。运行后可以另存结果。\nitems = [("午餐", 18), ("饮料", 6)]\ntotal = sum(price for _, price in items)\nprint("今天花了", total, "元")\n\nwith open("今日账单.txt", "w") as f:\n    for name, price in items:\n        f.write(name + " " + str(price) + " 元\\n")\n'],
  ['index.html',KnoxCourses.demos.html]
]
async function smoke(stage){
  const p='回读验证/第一课.js',check=(ok,msg)=>{if(!ok)throw Error(msg)}
  try{
    const contents='console.log("砺石 42")\n'
    if(stage==='write'){
      await create('回读验证','',true)
      await create('第一课.js','// 初稿')
      editor.dispatch({changes:{from:0,to:editor.state.doc.length,insert:contents}})
      await save(active)
      check((await call('read',{path:p})).source===contents,'mismatch')
      await call('create',{path:'written.ok',source:'ok'})
    }else if(stage==='read'){
      await list('回读验证');await load(p)
      check(textOf(active)===contents,'reopen')
      for(const [op,args] of [['create',{path:p,source:'x'}],['save',{path:p,previous:'wrong',source:'x'}],['read',{path:'../Library/x'}]]){
        let refused=false;try{await call(op,args)}catch{refused=true} check(refused,'refuse '+op)
      }
      check((await call('read',{path:p})).source===contents,'changed')
      await run();check($('output').textContent.includes('砺石 42'),'JS '+$('output').textContent)
      const py=await KnoxRun.run('a.py','print(6*7)')
      check(py.ok&&py.output.trim()==='42','Python '+py.output)
      check(KnoxCourses.tracks.flatMap(t=>t.chapters).length===143,'courses')
      await list('');await load('hello.js');await run()
      await call('create',{path:'reopened.ok',source:JSON.stringify({reopen:true,js:true,python:true,courseCount:143,conflicts:true})})
    }
  }catch(e){await call('create',{path:'test-error.txt',source:String(e)+' '+e.stack});throw e}
}
async function boot(){
  applySize();show('files',!small.matches);$('wrap').classList.toggle('on',wrapped)
  window.mountCourses($('workshop'),{
    open:(filename,source)=>create(filename,source,false,false,true),
    getCode:()=>({filename:active?base(active.path):'',source:textOf(active)}),
    report:s=>report(s,'课程检查')
  })
  const {stage}=await call('boot')
  await list('')
  if(!entries.length&&!pref('seeded','')){
    for(const [path,source] of welcome)await call('create',{path,source})
    remember('seeded','1');await list('')
  }
  const last=pref('last','hello.js')
  try{await load(last);if(dir(last))await list(dir(last))}
  catch{if(entries.some(e=>e.name==='hello.js'))await load('hello.js');else activate(null)}
  if(stage)await smoke(stage)
}
boot().catch(e=>{report('启动提示\n'+String(e),'Knox IDE');$('status').textContent='无法读取文稿'})

