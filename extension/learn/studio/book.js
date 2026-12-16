'use strict'
const Book=(()=>{
const figures=typeof module!=='undefined'?require('./figures'):Figures
const v=typeof module!=='undefined'?require('./visual'):Visual
const {esc,num,art,diagram,chips,code,steps,sources}=v
function intro(c,i,full){
  const start=full?'<a href="#all">返回总目录</a>':'KNOX　 /　编程教程'
  return `<section class="bk-track" id="track${i}">
    <div class="bk-head"><span>${start}</span><b>${esc(c.track)}　 /　${c.chapters.length} 章</b></div>
    <div class="bk-splash"><div><div class="bk-tag">${full?'第 '+num(i)+' 册　 /　':''}${esc(c.level)}</div>
    <h1>${esc(c.title)}</h1><p>${esc(c.summary)}</p></div>${art(c,'track'+i)}</div>
    <div class="bk-target"><b>结课作品</b>　${esc(c.project)}</div>
    <h2>章节目录</h2>
    <div class="bk-index ${c.chapters.length>22?'bk-long':''}">${c.chapters.map((x,j)=>`<a href="#t${i}c${j}"><b>${num(j)}</b>${esc(x.title)}</a>`).join('')}</div>
    ${c.id==='strek'?'<a class="bk-art-link" href="#strek-sheet">结课实操　·　跟画潮汐与原库验证　↗</a>':''}
    ${sources(c)}
    <p class="bk-note">先看本章知识和图解，再动手完成练习。折住参考解，独立核对结果。电子版目录可直接跳转。${c.id.startsWith('user-')?'本课程由用户创建或 AI 辅助生成，运行示例前请先核对。':''}</p>
    </section>`
}
function chapter(c,x,i,j){
  const lines=s=>s.trim().split('\n').reduce((n,t)=>n+Math.max(1,Math.ceil(t.replace(/[^\x00-\x7F]/g,'xx').length/92)),0)
  const fig=figures.figure(c,x,false)
  const original=c.id==='strek'?x.snippet.split('\n').map(s=>s.trimEnd()):[]
  const trim=Math.min(...original.filter(s=>s.trim()).map(s=>s.match(/^ */)[0].length))
  const excerpt=original.map(s=>s.slice(trim)).join('\n')
  const weight=(excerpt?lines(excerpt)+3:0)+lines(x.example)+lines(x.solution)+Math.floor((x.why+x.steps.join('')+x.exercise+x.check).length/48)+(fig?7:0)
  return `<section class="bk-unit ${excerpt?'strek-unit':''} ${weight>34?'bk-tight':weight>22?'bk-small':''}" id="t${i}c${j}">
    <div class="bk-head"><a href="#track${i}">←　${esc(c.title)}</a><b>${esc(x.section||c.track)}　 /　${num(j)}　·　${c.chapters.length}</b></div>
    <h1><em>${num(j)}</em>${esc(x.title)}</h1>
    <div class="bk-chips"><b>本章知识</b>${chips(x)}</div>
    <p>${esc(x.why)}</p>${diagram(c,x,j)}${weight<=39||excerpt?fig:''}
    ${excerpt?`<h3 class="bk-ref"><a href="${esc(x.origin)}">Strek 原码　/　${esc(x.location)}　↗</a></h3>${code(excerpt,'original')}`:''}
    <h3>动手步骤</h3>${steps(x)}
    <h3>${x.example===x.starter?'起始代码':'读懂示例'}</h3>${code(x.example)}
    <div class="bk-problem"><b>自己来写</b>　${esc(x.exercise)}<br><b>检查结果</b>　${esc(x.check)}</div>
    <h3>参考解</h3>${code(x.solution,'answer')}
    </section>`
}
function workshop(c,i){
  if(c.id!=='strek')return ''
  return `<section class="bk-unit strek-sheet" id="strek-sheet">
    <div class="bk-head"><a href="#track${i}">←　Strek · 课程目录</a><b>原版 v0.2.4　/　结课实操</b></div>
    <h1>跟画潮汐</h1>
    <p>打开原版，新建文档。在磁铁旁展开设置，勾选 Show grid、Snapping 和 Grid，把间距设为 20。下图是三份原生文件的实际导出结果，文件在 Strek/art 目录。</p>
    <div class="bk-stages">${c.artwork.map((name,j)=>`<div><img src="${v.strekImage(c,j)}" alt="${esc(name)}"><div>${esc(name)}.strek.json</div></div>`).join('')}</div>
    <h3>从夜空左上角开始数格</h3>
    <p>向右为 x 正方向，向下为 y 正方向。括号后的 → 数字表示按住鼠标沿水平向右拖动的格数。钢笔不会强制吸附到交点，放大后对准网格。</p>
    <ol>${c.follow.map(s=>'<li>'+esc(s)+'</li>').join('')}</ol>
    <p>每道浪再点 (16,16)、(0,16)，回到起点闭合。关闭所有描边。按 V 调整图形，检查六层的遮挡关系，另存为 .strek.json，再导出 SVG 和 PNG。</p>
    <h3>把练习带回 GitHub 原项目</h3>
    <p>打开 Strek/upstream 检查原码。进入旁边的 workshop 文件夹运行 cargo test --locked，直接测试原库。首次运行需安装 Rust 和 Cargo 并下载依赖。</p>
    <p>${c.research.map(([name,url])=>'<a href="'+esc(url)+'">'+esc(name)+' ↗</a>').join('　')}</p>
    <p class="bk-note">Strek v0.2.4 · © 2026 Strek contributors · MIT。原版代码按固定提交逐行引用，许可全文随源码附在 Strek/upstream/LICENSE。课程插图与教学练习独立提供。</p>
  </section>`
}
function render(courses){
  const full=courses.length>1
  return `<article class="book">${full?`<section class="bk-cover" id="all">
     <div class="bk-head"><b>KNOX　 /　创意编程</b><span>砺石　　1.0</span></div>
     <div class="bk-front"><div class="bk-tag">从零开始　·　${courses.length} 条路线　·　${courses.reduce((n,c)=>n+c.chapters.length,0)} 章</div>
     <h1>砺石编程教程</h1><p>从第一个变量到自己的互动作品</p>${art({id:'python',track:'创意编程'},'all')}</div>
     <h2>总目录</h2>
     ${courses.map((c,i)=>`<a class="bk-row" href="#track${i}"><em>${num(i)}</em><b>${esc(c.title)}</b><span>${esc(c.level)}</span><strong>${c.chapters.length} 章　↗</strong></a>`).join('')}
     <p class="bk-note">想做网页，从 HTML 和 JavaScript 开始。喜欢图形，任选 C、Python 或 Rust。熟悉基础后，试试 Three.js 海湾游戏、Rust 性能实验或 Strek 矢量编辑器。</p></section>`:''}
     ${courses.map((c,i)=>intro(c,i,full)+c.chapters.map((x,j)=>chapter(c,x,i,j)).join('')+workshop(c,i)).join('')}</article>`
}
function html(courses,css){
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline';img-src data:"><title>${esc(courses.length===1?courses[0].title:'砺石编程教程')}</title><style>${css}</style><body>${render(courses)}</body></html>`
}
return {render,html}
})()
if(typeof module!=='undefined')module.exports=Book
