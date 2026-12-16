'use strict'
const fs=require('node:fs'),path=require('node:path')
const {website}=require('../site'),{course,languages,shapes}=require('../lessons')
const {all}=require('../bay/chapters')
const read=(filename,encoding='utf8')=>fs.readFileSync(path.join(__dirname,filename),encoding)
const number=i=>String(i+1).padStart(2,'0')
function folder(dir){
  return Object.fromEntries(fs.readdirSync(path.join(__dirname,dir),{withFileTypes:true}).filter(n=>n.isFile()&&!n.name.startsWith('.')).map(({name})=>[name,read(dir+'/'+name)]))
}
function demo(id){
  const dir={html:'attendance',js:'market'}[id]
  if(!dir)return ''
  const files=folder(dir)
  return files['index.html'].replace(/<link rel="stylesheet" href="(.*?)">/g,(_,f)=>'<style>'+files[f]+'</style>')
    .replace(/<script src="(.*?)"><\/script>/g,(_,f)=>'<script>'+files[f]+'</script>')
    .replace('src="stars.svg"','src="data:image/svg+xml;base64,'+Buffer.from(files['stars.svg']||'').toString('base64')+'"')
}
function bayKit(drafts={}){
  const kit=folder('../bay')
  kit['logic.js']="'use strict'\n// 把每个计算表达式填进引号内。无需写 return。留空时由示范公式维持场景。\nconst StudentRules = {\n"+
    all.map(c=>'  // '+c.title+'　'+c.params+'　'+c.goal+'\n  '+c.key+': '+JSON.stringify(drafts[c.key]||'')).join(',\n')+'\n}\n'
  // Keep the reference checks independent of any student override.
  kit['chapters.js']=kit['chapters.js'].replace("==='undefined'?Rules:","==='undefined'?{...Rules}:")
  kit['apply.js']=`'use strict'
{
  const passed = [], problems = []
  for (const c of Chapters.all) {
    const expression = StudentRules[c.key]
    if (!expression) continue
    try {
      const result = Chapters.check(c, expression)
      if (result.passed) {
        Rules[c.key] = result.run
        passed.push(c.title)
      } else {
        const x = result.tests.find(t => !t.ok)
        problems.push(c.title + '　' + x.label + ' 期望 ' + x.want + '，收到 ' + x.got)
      }
    } catch (e) { problems.push(c.title + '　' + e.message) }
  }
  const label = document.getElementById('logicStatus')
  label.textContent = '自写公式 ' + passed.length + ' / ' + Chapters.all.length + (problems.length ? ' · 有误' : '')
  label.onclick = () => alert(['已应用', ...passed, ...problems, '空白与有误的项目暂用示范值。'].join('\\n'))
}
`
  kit['index.html']=kit['index.html'].replace(/<script src="(?:formula|chapters)\.js"><\/script>\s*/g,'')
    .replace('<script src="route.js">','<script src="formula.js"></script>\n<script src="chapters.js"></script>\n<script src="logic.js"></script>\n<script src="apply.js"></script>\n<script src="route.js">')
    .replace('<div id="returnBar">','<div id="returnBar"><button id="logicStatus">自写公式</button>')
  kit['bay.css']+='\n#logicStatus{border-radius:28px;background:#123859ee;color:white;border:1px solid #fff8;padding:0 14px;font-size:13px;min-height:38px}@media(max-width:650px){#logicStatus{position:absolute;top:46px;white-space:nowrap;padding:0 9px;min-height:32px;font-size:12px}}\n'
  kit['从这里开始.md']='# 逐风海湾 · 自写公式版\n\n1. 打开「搭建指南.html」，看懂场景、相机和渲染器。\n2. 打开 index.html 的编程实验室，先在每课试一个表达式。\n3. 在 logic.js 的对应引号内填入自己的表达式。第 1 题可写 s / length。每题只写计算部分。\n4. 保存并刷新网页，点击「自写公式」查看通过项和错误。每个通过的公式都会接入游戏，没完成的部分使用示范值。\n5. 对照 rules.js 自查。挑战所有 6 关，在实验室调整变量，再看画面如何变化。\n\n引擎 three.min.js、人物 rider.js、海面 sea.js、海岛 islands.js、港湾 harbor.js、特效 effects.js 已经准备好。无需下载模型或启动服务器。\n'
  return kit
}
function source(c,drafts={}){
  const files={}
  const add=(scope,obj)=>{for(const [name,value] of Object.entries(obj))files[scope+'/'+name]=value}
  const intro=['# '+c.title,c.summary,c.project]
  if(c.id==='html'||c.id==='js'){
    const html=c.id==='html',fileset=folder(html?'attendance':'market')
    add('完整项目',fileset)
    if(html)fileset['card.js']="'use strict'\n// 在此写入第 12 章的预览与打印事件。\n"
    else{
      const lessons=c.chapters.filter(x=>x.kind==='js')
      fileset['market.js']="'use strict'\n// 逐课补完函数。保存后刷新 index.html。\n"+lessons.map(x=>x.starter).join('\n')+
        '\nconst Market = {'+lessons.map(x=>x.fn).join(', ')+'}\n'
    }
    add('练习版',fileset)
    intro.push('双击「完整项目/index.html」查看成品。在「练习版」里自己写 '+(html?'card.js 的表单逻辑。':'market.js 的 12 个函数。未完成时部分图表与操作不可用。')+' 各章起步代码和参考解见随附教程。')
  }else if(c.id==='bay')add('逐风海湾',bayKit(drafts))
  else if(c.id==='strek'){
    const root=path.join(__dirname,'strek')
    for(const name of fs.readdirSync(root,{recursive:true})){
      const file=path.join(root,name)
      if(!fs.statSync(file).isFile())continue
      const key=name.split(path.sep).join('/')
      if(key.split('/').includes('target')||key.endsWith('.DS_Store'))continue
      files['Strek/'+key]=fs.readFileSync(file)
    }
    for(const [i,x] of c.chapters.entries()){
      const name=number(i)+'.rs'
      files['示例/'+name]=x.example+'\n'
      files['练习/'+name]=x.starter+'\n'
      files['参考/'+name]=x.solution+'\n'
    }
    intro.push('先打开教程.html 或教程.pdf。Strek/README.md 写明如何启动原版、开启网格和跟画潮汐。Strek/upstream 是官方 v0.2.4 的全部原始文件。Strek/art 包含三个可编辑进度。Strek/workshop 直接调用原库。练习、示例与参考解在三个独立目录，修改练习无需改动原版。')
  }
  else if(c.id==='speed'){
    add('性能实验室',folder('fast'))
    intro.push('进入性能实验室目录，先用 rustc --edition=2021 --test main.rs -o verify 运行测试构建。运行 ./verify 后，用 rustc --edition=2021 -O main.rs -o speed 和 ./speed 计时。')
  }else if(Object.hasOwn(languages,c.id)){
    const info=languages[c.id]
    for(const [i,l] of course(c.id).entries()){
      const name=number(i)+'-'+l.id+'/'+(l.file||info.file)
      files['练习/'+name]=l.starter
      files['参考/'+name]=l.solution
      if(l.project&&l.shape)files['作品/'+number(i)+'-'+l.id+'/index.html']=website(l,shapes[l.shape](l.tests[0].n))
    }
    intro.push('进入任一练习的章节目录。在砺石「编程教程」中运行并判题，或直接用以下命令运行。网页片段放进对应的 HTML、CSS 或 JS 文件。作品文件夹含可直接打开的互动示例。',
      {c:'cc -std=c17 main.c -lm -o demo && ./demo 8',python:'python3 main.py 8',rust:'rustc --edition=2021 main.rs -o demo && ./demo 8'}[c.id])
    if(c.id==='rust')intro.push('终极项目通过砺石中的 Rust 课堂检查后，可用自己输出的关卡试跑。完整 Three.js 视觉素材可从「逐风海湾」课程单独导出。')
  }else{
    for(const [i,x] of c.chapters.entries())files['示例/'+number(i)+'.txt']=x.example+'\n\n练习\n'+x.exercise+'\n\n验收\n'+x.check+'\n\n参考\n'+x.solution
    intro.push('自定义教程的示例以纯文本保存。执行前请自行核对环境、命令和运行结果。')
  }
  files['使用说明.md']=intro.join('\n\n')+'\n'
  files['course.json']=JSON.stringify(c,null,2)
  return files
}
module.exports={source,read,folder,bayKit,demo}
