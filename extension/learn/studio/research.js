'use strict'
const {Parser}=require('../../vendor/html.min')
const {read,publicURL}=require('../../links')

// Search live indexes locally. Only catalog and article URLs leave this machine.
const mdn='https://developer.mozilla.org/zh-CN/search-index.json'
const guides='https://www.runoob.com/'
const drawing=/矢量|绘图|画图|画板|图标|svg/i
const catalogs={
  rust:['https://kaisery.github.io/trpl-zh-cn/toc.html'],
  python:['https://docs.python.org/zh-cn/3/tutorial/','https://docs.python.org/zh-cn/3/py-modindex.html'],
  c:['https://www.runoob.com/cprogramming/c-tutorial.html'],
  'three.js':['https://threejs.org/docs/','https://www.runoob.com/threejs/threejs-tutorial.html'],
  html:[mdn],css:[mdn],javascript:[mdn],react:['https://zh-hans.react.dev/learn']
}
function entries(raw,base,type){
  const items=[]
  const add=(href,title)=>{
    if(!href||!title||href.startsWith('#'))return
    try{
      if(base.hostname==='threejs.org'&&/^[\w.-]+\.html(?:#|$)/.test(href))href='pages/'+href
      const url=publicURL(new URL(href,base))
      if(url.origin!==base.origin||url.search||url.href===base.href)return
      if(base.hostname==='www.runoob.com'&&base.pathname!=='/'&&url.pathname.split('/')[1]!==base.pathname.split('/')[1])return
      items.push({url:url.href,title:title.trim().replace(/\s+/g,' ').slice(0,120)})
    }catch{}
  }
  if(type.toLowerCase().startsWith('application/json')){
    for(const row of JSON.parse(raw))add(row.url,row.title)
  }else{
    let href,title
    const parser=new Parser({
      onopentag(tag,a){if(tag==='a'){href=a.href;title=''}},
      ontext(s){if(href)title+=s},
      onclosetag(tag){if(tag==='a'){add(href,title);href=''}}
    })
    parser.end(raw)
  }
  return items
}
function rank(rows,topic,track){
  // Overlapping pairs keep terms like 数组 / 表单 even when the system splits them.
  const keywords=topic.toLowerCase().replace(/零基础|如何|一个|入门|基础|开始|使用|教程|实现|从零|学习|编程|制作|语言|简单|项目|程序|应用|软件|设计|网页|网站/g,' ')
  const terms=new Set(Array.from(keywords.matchAll(/[a-z][a-z0-9_.+#-]+|(?=(\p{Script=Han}{2}))/gu),m=>m[1]||m[0]))
  terms.delete(track.toLowerCase())
  if(track==='JavaScript')terms.delete('js')
  if(track==='Three.js')terms.delete('threejs')
  // Projects are often named after their output, while indexes list the techniques.
  const related=[]
  if(/粒子|点阵|点云/.test(topic))related.push('points','pointsmaterial')
  if(/计时器|倒计时|番茄钟|时间提醒/.test(topic))related.push('window：setinterval','window：clearinterval','time')
  if(/股市|股票/.test(topic))related.push('window：setinterval','statistics')
  if(/本地存储|库存|待办|记账|账本|清单|股市|股票/.test(topic))related.push('window.localstorage','csv','读写文件','c 文件读写','读取文件')
  if(/写文件|文件读写/.test(topic))related.push('读取文件','读写文件','c 文件读写')
  if(/统计|数据分析|汇总/.test(topic))related.push('statistics','csv')
  if(/计算器|四则运算/.test(topic))related.push('数字与运算符','用作计算器','c 运算符','表达式与运算符','数据类型')
  if(drawing.test(topic))related.push('svg：可缩放','结构体示例程序','svg 教程','turtle')
  if(/游戏|贪吃蛇|迷宫/.test(topic))related.push('c 数组','c 循环','控制流','canvas 教程','使用 vector','turtle')
  if(/天气|网络请求/.test(topic))related.push('urllib.request','fetch api')
  if(/简历|个人主页|个人网站/.test(topic))related.push('构建网页内容','为传记页面添加样式')
  if(!terms.size&&!related.length){
    terms.add(({rust:'hello-world',python:'tutorial/interpreter',c:'c-intro','three.js':'scene'})[track.toLowerCase()]||track.toLowerCase())
  }
  terms.delete('')
  const scores=new Map()
  for(const {title,url} of rows){
    const name=title.toLowerCase(),path=new URL(url).pathname.toLowerCase()
    const label=name.replace(/^[\d.]+\s*/,'')
    let score=related.some(word=>label===word||word.length>=5&&label.includes(word))?14:0
    if(score&&label===related[0])score++
    for(const word of terms){
      if(name.includes(word))score+=name===word?12:5
      else if(path.includes(word))score+=2
    }
    if(!score)continue
    if(/\/ch\d+-00-/.test(path))score-- // Prefer the explanations over short Rust chapter covers.
    if(track&&(name.includes(track.toLowerCase())||path.includes('/'+track.toLowerCase()+'/')))score++
    if(score>(scores.get(url)?.score||0))scores.set(url,{url,title,score})
  }
  return [...scores.values()].sort((a,b)=>b.score-a.score)
}
async function research({topic,track},signal,load=read){
  // A slow index and its article can each use the reader's 22 second limit.
  const scope=AbortSignal.any([signal,AbortSignal.timeout(45000)])
  const key=track.toLowerCase()
  const preset=Object.hasOwn(catalogs,key)&&catalogs[key]
  const indexes=new Set(preset||[mdn,guides])
  if(drawing.test(topic)&&/^(rust|c)$/i.test(track))indexes.add(mdn)
  const catalog=url=>load(url,scope,entries).catch(()=>[])
  const rows=(await Promise.all([...indexes].map(catalog))).flat()
  signal.throwIfAborted()
  let matches=rank(rows,topic,track)
  if(rows.length&&(!matches.length||!preset&&track)){
    const more=preset?await catalog(guides):rows
    signal.throwIfAborted()
    const guide=more.find(x=>x.url.startsWith(guides)&&x.title.toLowerCase().startsWith('【学习 '+key+'】'))
    if(guide){
      const chapters=rank(await catalog(guide.url),topic,track)
      signal.throwIfAborted()
      if(chapters.length)matches=chapters
      else if(!preset)matches=[guide]
    }
    if(!matches.length)matches=rank(more,topic,track).filter(x=>x.score>=6)
  }
  if(!matches.length)throw Error((rows.length?'文档目录里没有匹配的章节，请试试更具体的关键词。':'无法读取公开文档目录，请检查网络。')+'也可以关闭联网搜索后重试。')
  const article=async({url,title})=>{
    const page=await load(url,scope).catch(()=>null)
    if(!page)return null
    // Chapters sharing a page can start far beyond the model's excerpt.
    const heading=title.replace(/^[\d.]+\s*/,'')
    const at=heading.length>=3?page.text.indexOf(heading):-1
    const start=at>1500?Math.max(0,Math.min(page.text.lastIndexOf('\n',at)+1,page.text.length-3000)):0
    return {...page,text:page.text.slice(start,start+3000)}
  }
  const pages=await Promise.all(matches.slice(0,2).map(article))
  signal.throwIfAborted()
  if(!scope.aborted&&matches[2]&&pages.includes(null))pages.push(await article(matches[2]))
  signal.throwIfAborted()
  const found=pages.filter(Boolean)
  if(!found.length)throw Error('已找到相关章节，但未能读取正文。请检查网络或关闭联网搜索后重试。')
  return found
}
module.exports={research,rank,entries}
