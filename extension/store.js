'use strict'
const fs=require('node:fs'),path=require('node:path')
const {randomUUID}=require('node:crypto')
const {hunks,reconcile}=require('./project')
const {redact}=require('./api')
const inFlight=['排队中','执行中','等待确认','正在停止','已暂停']
function record(task,text,detail,test=false,tool){
  task.last=Date.now()
  task.events.push({seq:task.events.length+1,at:task.last,text,detail,test,tool})
}
function create(dir,root,dirty){
  fs.mkdirSync(dir,{recursive:true,mode:0o700})
  const file=id=>path.join(dir,id+'.json')
  function save(task){
    const dest=file(task.id),tmp=dest+'.tmp'
    fs.writeFileSync(tmp,JSON.stringify(task),{mode:0o600})
    fs.renameSync(tmp,dest)
  }
  function load(id){
    const t=JSON.parse(fs.readFileSync(file(id),'utf8'))
    if(t.id!==id||t.root!==root)throw Error('任务和项目不匹配。')
    if(inFlight.includes(t.status)){
      t.status='失联'
      record(t,'上次执行已中断。已取消旧授权；不确定的操作不会重放，请检查改动后带摘要继续。')
      save(t)
    }
    for(const c of t.changes)reconcile(root,c,dirty)
    return t
  }
  const tasks=[]
  let broken=0
  for(const name of fs.readdirSync(dir)){
    if(!/^[a-f0-9-]{36}\.json$/.test(name))continue
    try{tasks.push(load(name.slice(0,-5)))}catch{broken++}
  }
  tasks.sort((a,b)=>b.start-a.start)
  function add(prompt,c,permission){
    const t={id:randomUUID(),root,prompt: redacted(prompt),connection:c.id,source:c.source,permission,
      start:Date.now(),last:Date.now(),status:'排队中',events:[],changes:[],answer:''}
    tasks.unshift(t)
    save(t)
    return t
  }
  function redacted(s){return redact(s).slice(0,50000)}
  function clear(){
    for(const t of tasks)fs.rmSync(file(t.id),{force:true})
    tasks.length=0
  }
  return {tasks,add,clear,save,broken}
}
function summary(t){
  return ['任务：'+t.prompt,'状态：'+t.status+' · '+t.source,'结果：'+t.answer.slice(-3000),
    ...t.changes.map(c=>c.path+' '+c.status),...t.events.slice(-8).map(e=>e.text)].join('\n')
}
function view(t){
  if(!t)return null
  return {...t,changes:t.changes.map(c=>({path:c.path,status:c.status,kept:c.kept,rejected:c.rejected,
    hunks:hunks(c.before,c.after).map(h=>({...h,old:h.old.slice(0,5000),new:h.new.slice(0,5000)}))}))}
}
module.exports={create,record,summary,view}
