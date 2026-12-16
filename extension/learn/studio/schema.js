'use strict'
const {randomUUID}=require('node:crypto')
const {publicURL}=require('../../links')
const {redact}=require('../../api')
const {jsonrepair}=require('../../vendor/html.min')
const version=1
const schema={
  title:'课程名',summary:'零基础读者学完能做什么',project:'用自己的话描述最终小作品和验收结果',
  chapters:[{title:'章节名',knowledge:['本章用到的知识','先解释的新词'],why:'用具体输入和结果解释原理。',
    diagram:['输入','发生的变化','结果'],steps:['第一步做什么','第二步怎样观察'],example:'能直接运行的最小示例',
    exercise:'改造上面的代码，完成一个具体目标。',check:'给出输入和预期输出。',solution:'独立练习的参考代码'}]
}
function text(value,max,name){
  if(typeof value!=='string'||!value.trim()||value.length>max)throw Error(name+' 需为 1–'+max+' 字的文本。')
  return value.trim()
}
function list(value,min,max,len,name){
  if(!Array.isArray(value)||value.length<min||value.length>max)throw Error(name+' 需要 '+(min===max?min:min+'–'+max)+' 项。')
  return value.map(x=>text(x,len,name))
}
function custom(input,id='user-'+randomUUID()){
  if(input?.version!==undefined&&input.version!==version)throw Error('请选择 v1 课程 JSON 文件。')
  if(!Array.isArray(input?.chapters)||!input.chapters.length||input.chapters.length>48)throw Error('课程需要 1–48 章。')
  const chapters=input.chapters.map((c,i)=>{
    const n='第 '+(i+1)+' 章'
    if(!c)throw Error(n+' 内容为空。')
    return {title:text(c.title,100,n+'标题'),knowledge:list(c.knowledge,1,8,100,n+'知识点'),why:text(c.why,1600,n+'原理'),
      diagram:list(c.diagram,3,3,80,n+'图解'),steps:list(c.steps,2,8,480,n+'步骤'),example:text(c.example,5000,n+'示例'),
      exercise:text(c.exercise,950,n+'练习'),check:text(c.check,950,n+'验收'),solution:text(c.solution,6000,n+'参考代码')}
  })
  const sources=[...new Set((Array.isArray(input.sources)?input.sources:[]).slice(0,12).map(url=>publicURL(url).href))]
  const result={version,id,title:text(input.title,100,'课程名'),track:text(input.track||'自选',45,'语言'),summary:text(input.summary,900,'课程概述'),
    project:text(input.project,900,'最终项目'),level:text(input.level||'零基础',40,'起点'),sources,chapters}
  if(Buffer.byteLength(JSON.stringify(result))>360000)throw Error('课程太长，请拆成两册。')
  return result
}
function parse(answer,repaired=()=>{}){
  const clean=String(answer).trim()
  const start=clean.indexOf('{'),end=clean.lastIndexOf('}')
  const source=clean.slice(start,end+1)
  if(start>=0&&end>start&&clean.length<=400000){
    try{return JSON.parse(source)}catch{}
    // Never infer entire missing chapters or close the last cut-off code block.
    if(/}\s*,?\s*]\s*,?\s*}$/.test(source))try{
      const result=JSON.parse(jsonrepair(source))
      repaired()
      return result
    }catch{}
  }
  throw Error('课程 JSON 不完整，请检查引号、逗号和末尾的括号。')
}
function brief(m){
  const trim=(x,n)=>redact(String(x||'').trim().slice(0,n))
  const num=Number(m.count||4)
  if(!Number.isInteger(num)||num<2||num>10)throw Error('自动制课一次可选 2–10 章。')
  const url=m.url?publicURL(m.url).href:'',material=trim(m.material,14000),topic=trim(m.topic,600)
  if(!url&&!topic&&!material)throw Error('写下想学的主题就能开始，也可以提供链接或材料。')
  const name=topic.match(/\b(?:three[. ]?js|typescript|javascript|js|python3?|rust|html5?|css|react|vue|java|go(?:lang)?|sql|c)\b(?:\+\+|#)?/i)?.[0]
  const tracks={'three js':'Three.js',threejs:'Three.js','three.js':'Three.js',typescript:'TypeScript',js:'JavaScript',javascript:'JavaScript',python:'Python',python3:'Python',rust:'Rust',html:'HTML',html5:'HTML',react:'React',vue:'Vue',java:'Java',golang:'Go',go:'Go'}
  const track=trim(m.track,45)||(name?tracks[name.toLowerCase()]||name.toUpperCase():/粒子|点阵|三维|3D/i.test(topic)?'Three.js':/网页|网站|浏览器/.test(topic)?'JavaScript':'')
  return {url,material,topic,count:num,track,level:trim(m.level,40)||'零基础',goal:trim(m.goal,600),search:m.search!==false}
}
module.exports={version,schema,custom,parse,brief}
