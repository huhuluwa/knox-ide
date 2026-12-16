'use strict'
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const documents=path.join(os.homedir(),'Documents')
const home=path.join(documents,'Knox')
const projects=path.join(home,'项目'),exportsDir=path.join(home,'导出')

function prepare(){
  for(const dir of [projects,exportsDir,path.join(home,'本地模型'),path.join(home,'编程工具')])
    fs.mkdirSync(dir,{recursive:true,mode:0o700})
}
function inCodex(dir){
  const rel=path.relative(path.join(documents,'Codex'),dir)
  return !path.isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+path.sep)
}
function projectParent(saved){
  return saved&&!inCodex(saved)?saved:projects
}
module.exports={home,projects,exportsDir,prepare,inCodex,projectParent}
