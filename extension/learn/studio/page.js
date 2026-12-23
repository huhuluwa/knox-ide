'use strict'
const {randomUUID}=require('node:crypto')
const {read,source,demo}=require('./files'),zip=require('./zip')
const {schema}=require('./schema')
const pack=data=>JSON.stringify(data).replaceAll('<','\\u003c').replaceAll('\u2028','\\u2028').replaceAll('\u2029','\\u2029')
const b64=s=>Buffer.from(s).toString('base64')
function page(courses,desktop=false,selected=''){
  const nonce=randomUUID().replaceAll('-','')
  const extra={},demos={}
  for(const c of courses){
    if(!desktop)extra[c.id]=b64(zip(source(c)))
    if(['html','js'].includes(c.id))demos[c.id]=demo(c.id).replaceAll('<script>','<script nonce="'+nonce+'">')
  }
  const strek=courses.find(c=>c.id==='strek')?.artwork.map(name=>({
    name,image:'data:image/png;base64,'+b64(read('strek/art/'+name+'.png',null)),
    native:read('strek/art/'+name+'.strek.json')
  }))
  const showcase=strek&&'data:image/gif;base64,'+b64(read('strek/upstream/docs/assets/strek-showcase.gif',null))
  const data={desktop,volumes:desktop?require('../../academy/volumes.json'):[],courses,selected,schema,demos,extra,strek,showcase,stars:'data:image/svg+xml;base64,'+b64(read('attendance/stars.svg'))}
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; img-src data:; worker-src blob:; frame-src blob: 'self'; form-action 'none'; base-uri 'none'">
<title>砺石 · 课程工坊</title>
<style>${read('studio.css')}\n${read('print.css')}</style></head><body>
<header class="top"><div><button data-do="home" class="word">${read('knox.svg')}课程工坊</button>
<nav><button data-do="home">教程总览</button><button data-do="spec">制课规范</button>${desktop?'<button data-do="import">导入</button><button data-do="connect">连接 AI</button>':''}</nav>
${desktop?'<button class="primary" data-do="generate">＋ 主题制课</button><button data-do="back">返回课堂</button>':'<button data-do="printAll" class="primary">打印 / PDF</button>'}
</div></header>
<div id="message" role="status" hidden><span id="messageText"></span><button id="dismiss" aria-label="关闭提示">×</button></div><main id="root"></main>
<dialog id="demo"><div class="between"><strong id="demoTitle"></strong><button data-do="close">关闭预览　×</button></div><iframe id="app" title="离线项目示范" sandbox="allow-scripts allow-forms allow-downloads allow-modals"></iframe></dialog>
<div id="printRoot" hidden></div>
<script nonce="${nonce}">const Data=${pack(data)};</script>
${desktop?'<script nonce="'+nonce+'">'+read('../../model-options.js')+'</script>':''}
${['visual.js','figures.js','book.js','practice.js','studio.js'].map(name=>'<script nonce="'+nonce+'">'+read(name).replace(/<\\?\/script>/gi,'<\\/script>')+'</script>').join('\n')}
</body></html>`
}
module.exports={page}
