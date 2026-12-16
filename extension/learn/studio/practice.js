'use strict'
const Practice=(()=>{
function javascript(x,source){
  // Only the learner's explicit Run action can start this isolated worker.
  return new Promise((resolve,reject)=>{
    const code=`'use strict'
${x.helpers}
${source}
const cases = ${JSON.stringify(x.cases)}
const results = cases.map(([args, expected]) => {
  const label = '${x.fn}(' + JSON.stringify(args).slice(1, -1) + ')'
  try {
    const got = ${x.fn}(...args)
    const equal = (a,b) => typeof a==='number' && typeof b==='number' ? Math.abs(a-b)<1e-7 :
      a && b && typeof a==='object' && typeof b==='object' ?
        Array.isArray(a)===Array.isArray(b) && Object.keys(a).length===Object.keys(b).length && Object.keys(a).every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k])) : a===b
    return {label,ok:equal(got,expected),note:'期望 '+JSON.stringify(expected)+'，收到 '+String(JSON.stringify(got)).slice(0,350)}
  } catch(e) {return {label,ok:false,note:e.message}}
})
postMessage(results)`
    const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
    let worker,timer
    const finish=(ok,value)=>{
      clearTimeout(timer);worker?.terminate();URL.revokeObjectURL(url)
      if(ok)resolve(value);else reject(new Error(value))
    }
    try{
      worker=new Worker(url)
      timer=setTimeout(()=>finish(false,'运行超过 2 秒。请检查循环条件。'),2000)
      worker.onmessage=e=>finish(Array.isArray(e.data),e.data)
      worker.onerror=e=>{e.preventDefault();finish(false,e.message||'检查括号、变量名和 return。')}
    }catch(e){finish(false,e.message)}
  })
}
function html(x,source,stars,preview){
  const doc=new DOMParser().parseFromString(source,'text/html')
  const checks=x.checks.map(([label,selector,term='',min=1,max=999])=>{
    let ok
    if(selector==='!doctype')ok=doc.doctype?.name==='html'
    else if(selector==='!unique'){
      const ids=[...doc.querySelectorAll('[id]')].map(n=>n.id)
      ok=ids.every(Boolean)&&new Set(ids).size===ids.length
    }else{
      const nodes=[...doc.querySelectorAll(selector)]
      ok=nodes.length>=min&&nodes.length<=max&&(!term||nodes.some(n=>term==='*'?!!n.textContent.trim():n.textContent.includes(term)))
    }
    return {label,ok:!!ok,note:ok?'符合要求':'请检查 '+(selector.startsWith('!')?label:selector)}
  })
  const tags='article main aside a header footer nav section h1 h2 h3 h4 p ol li ul label form input select option textarea button figure figcaption img output time strong em b i small details summary fieldset legend div span br hr style table tr th td tbody thead'.split(' ')
  const attrs='id class lang for placeholder name type value required min max step disabled checked maxlength aria-label aria-live alt open'.split(' ')
  for(const n of doc.querySelectorAll('head *, body *')){
    if(n.tagName==='BODY')continue
    if(!tags.includes(n.localName)){n.remove();continue}
    const star=n.localName==='img'&&n.getAttribute('src')==='stars.svg'
    for(const a of [...n.attributes])if(!attrs.includes(a.name))n.removeAttribute(a.name)
    if(star)n.setAttribute('src',stars)
    if(n.type==='file')n.remove()
  }
  preview.srcdoc=`<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; form-action 'none';base-uri 'none'"><style>body{font:16px/1.6 system-ui;color:#243957;padding:14px;overflow-wrap:anywhere}img{max-width:100%;border-radius:9px}input,button{font:inherit;max-width:100%}label{margin:6px}figure{margin:0}</style>${doc.head.innerHTML}${doc.body.innerHTML}`
  preview.hidden=false
  return checks
}
return {javascript,html}
})()
