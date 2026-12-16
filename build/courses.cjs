'use strict'
// Usage: NOX_DIST=/path/to/dist node build/courses.cjs
const fs=require('node:fs'),path=require('node:path')
const P=path.dirname(__dirname),studio=path.join(P,'extension/learn/studio')
const {builtins}=require(studio+'/catalog'),{page}=require(studio+'/page'),{pdf}=require(studio+'/pdf')
const {source}=require(studio+'/files'),{custom}=require(studio+'/schema'),zip=require(studio+'/zip')
const out=process.env.NOX_DIST||path.join(P,'dist'),guide=path.join(P,'examples/课程工坊'),examples=path.join(P,'examples/制课示例')
const version=require('../extension/package.json').version
const publish=(file,data)=>{
  fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,data)
}
async function run(){
  require('node:child_process').execFileSync('python3',[path.join(__dirname,'build.py'),'strek'],{stdio:'inherit'})
  const entry=page(builtins)
  publish(path.join(guide,'index.html'),entry)
  const full=await pdf(builtins)
  publish(path.join(out,'砺石编程教程.pdf'),full)
  const bundle={'课程工坊/index.html':entry,'课程工坊/砺石编程教程.pdf':full,'课程工坊/教程规范.md':fs.readFileSync(path.join(P,'教程规范.md')),
    '课程工坊/从这里开始.md':'# 砺石课程工坊\n\n完整解压后双击 index.html，或打开合订版 PDF。桌面版的「课程工坊」可以从公开网页创建新课程。\n\n八个分册内含教程网页、独立 PDF、参考源文件和练习素材。两个示例文件夹中的 course.json 可通过桌面版「导入」打开。示例来自本机模型，已校对并运行所附代码。\n\n教学项目只使用离线素材。全套编程判题、进度同步到课堂和课程编辑需要砺石桌面版。\n'}
  for(const name of ['LICENSE','THIRD_PARTY.md'])bundle['课程工坊/'+name]=fs.readFileSync(path.join(P,name))
  const user=fs.readdirSync(examples).filter(n=>n.endsWith('.json')).sort().map(n=>{
    const c=JSON.parse(fs.readFileSync(path.join(examples,n)));return custom(c,c.id)
  })
  let index=0
  for(const c of [...builtins,...user]){
    const isUser=c.id.startsWith('user-'),root='课程工坊/'+(isUser?'制课示例/':'')+String(++index).padStart(2,'0')+' '+c.title+'/'
    const one=await pdf([c])
    const reader=page([c])
    const files={...source(c),'教程.html':reader,'教程.pdf':one}
    for(const [name,bytes] of Object.entries(files))bundle[root+name]=bytes
    if(!isUser)publish(path.join(out,'tracks',c.id+'.pdf'),one)
    if(c.id==='strek'){
      const original=name=>fs.readFileSync(path.join(process.env.NOX_BUILD||path.join(P,'.build'),name))
      const complete={...files,
        '官方原版/Strek-0.2.4-macOS-universal.pkg':original('Strek-0.2.4-macOS-universal.pkg'),
        '官方原版/strek-x86_64-pc-windows-msvc.zip':original('strek-0.2.4-windows.zip'),
        '官方原版/source.tar.gz':original('strek-0.2.4-source.tar.gz')}
      publish(path.join(out,'Knox-'+version+'-Strek.zip'),zip(complete))
      for(const [name,bytes] of Object.entries(complete)){
        const file=path.join(out,'strek',name)
        publish(file,bytes)
        if(zip.executable(name))fs.chmodSync(file,0o755)
      }
    }
    if(c.id==='bay')publish(path.join(out,'Knox-'+version+'-ThreeJS.zip'),zip(Object.fromEntries(Object.entries(files).map(([n,s])=>['海湾课程/'+n,s]))))
    console.log(c.title,c.chapters.length+' 章',Object.keys(files).length+' 个文件',one.length+' 字节 PDF')
  }
  publish(path.join(out,'Knox-'+version+'-教程.zip'),zip(bundle))
  console.log('离线网页、PDF 和源码共 '+Object.keys(bundle).length+' 个文件')
}
run().catch(e=>{console.error(e);process.exitCode=1})
