// 用课堂本身的检查器构建离线读本及九件可运行作品。目标目录必须为新目录。
const fs=require('node:fs'),path=require('node:path')
const {course}=require('../extension/learn/lessons')
const {run}=require('../extension/learn/run')
const {saveProject}=require('../extension/learn/site')
const base=path.resolve(__dirname,'..')
async function compile(dir){
  fs.mkdirSync(dir)
  const list=course('rust'),content=[]
  const drafts=Object.fromEntries(list.filter(l=>l.web).map(l=>[l.id,l.solution]))
  for(const lesson of list){
    const {id,title,section,goal,why,hint,read,file,starter,entry,solution,tests,checkpoint}=lesson
    const item={id,title,section,goal,why,hint,read,file:file||'main.rs',starter,entry,solution,n:tests.map(t=>t.n).filter(x=>x!==undefined)}
    if(checkpoint)item.checkpoint=checkpoint
    if(lesson.final||lesson.app||lesson.project){
      const data=await run('rust',lesson,solution)
      if(!data.passed)throw Error(title+' '+data.summary)
      const folder=saveProject(dir,{lang:'rust',lesson,code:solution,drafts,...data})
      item.folder=lesson.final?'我的海湾':lesson.app||lesson.project
      fs.renameSync(folder,path.join(dir,item.folder))
      console.log(item.folder,data.summary)
    }
    content.push(item)
  }
  const page=fs.readFileSync(path.join(__dirname,'rust-book.html'),'utf8')
  const embedded=JSON.stringify(content).replaceAll('<','\\u003c')
  fs.writeFileSync(path.join(dir,'index.html'),page.replace('/* 课程数据 */[]',()=>embedded))
  fs.copyFileSync(path.join(base,'extension/learn/bay-cover.jpg'),path.join(dir,'bay.jpg'))
  console.log('离线读本',list.length,'课')
}
if(require.main===module)compile(path.resolve(process.argv[2]||path.join(base,'examples/Rust'))).catch(e=>{console.error(e);process.exitCode=1})
module.exports=compile
