'use strict'
const v=require('vscode')
const {skills,mcp,recentTasks}=require('./tools')
const {summary}=require('./store')
const roles={开发:'实现请求并验证结果。',审查:'只读检查并列出问题点，不修改代码。',测试:'优先复现问题、编写与运行回归测试。'}
const pick=(items,title)=>v.window.showQuickPick(items,{title,matchOnDescription:true,matchOnDetail:true})
async function menu({root,context,task,recent,attach,select,subtask,changed,ok}){
  const ws=context.workspaceState
  const active=ws.get('skill')
  const role=ws.get('role','开发')
  const enabled=ws.get('rules',true)
  const items=[
    {label:'$(list-tree) 跨项目任务',description:'最近项目、状态、角色和用量',key:'tasks'},
    {label:'$(person) 当前角色',description:role,key:'role'},
    {label:'$(symbol-method) 创建子任务',description:'带入本轮摘要，不自动发送',key:'child'},
    {label:'$(book) 项目规则 AGENTS.md',description:enabled?'内置助手已启用':'内置助手已停用',key:'rules'},
    {label:'$(tools) 项目技能',description:active?.name||'未启用 · .agents/skills',key:'skill'},
    {label:'$(plug) 调用只读 MCP 工具',description:'本地 JS 服务 · 仅本次添加结果',key:'mcp'},
    {label:'$(git-branch) 创建独立 Git 工作树',description:'在不同窗口并行执行任务',key:'git.createWorktree'},
    {label:'$(folder-opened) 在新窗口打开工作树',key:'git.openWorktreeInNewWindow'},
    {label:'$(git-compare) 迁移工作树改动',description:'请先审查改动并确认目标分支',key:'git.migrateWorktreeChanges'},
    {label:'$(terminal) 打开终端',key:'workbench.action.terminal.toggleTerminal'},
    {label:'$(extensions) 管理扩展',key:'workbench.view.extensions'}
  ]
  const option=await pick(items,'砺石 · 项目与 Agent')
  if(!option)return
  const key=option.key
  if(key==='tasks'){
    const rows=recentTasks(context.globalStorageUri.fsPath,recent)
    if(!rows.length)throw Error('尚无项目任务。')
    const entry=await pick(rows,'跨项目任务 · 显示各窗口最后保存的状态')
    if(!entry)return
    if(entry.root===root)return select(entry.id)
    return v.commands.executeCommand('vscode.openFolder',v.Uri.file(entry.root),{forceNewWindow:true})
  }
  if(!root||!v.workspace.isTrusted)throw Error('请先打开并信任本地项目。')
  if(key.includes('.'))return v.commands.executeCommand(key)
  if(key==='rules')await ws.update('rules',!enabled)
  if(key==='role'){
    const role=await pick(Object.keys(roles),'本项目角色 · 审查角色将限制为只读')
    if(role)await ws.update('role',role)
  }
  if(key==='child'){
    if(!task)throw Error('请先选择父任务。')
    const body=await v.window.showInputBox({title:'子任务',prompt:'下一步需要完成什么？'})
    if(body)subtask(task.id,summary(task)+'\n子任务：'+body)
  }
  if(key==='skill'){
    const list=skills(root)
    const choice=await pick([{label:'停用技能'},...list.map(x=>({label:x.name,description:x.file,item:x}))],'项目技能 · 仅加载所选文本，不运行脚本')
    if(!choice)return
    const skill=choice.item
    if(skill&&!await ok('在后续请求中附带此技能内容？',skill.file+'\n'+skill.content.slice(0,900),'启用'))return
    await ws.update('skill',skill?{name:skill.name,hash:skill.hash}:undefined)
  }
  if(key==='mcp'){
    const file=(await v.window.showOpenDialog({canSelectMany:false,openLabel:'选择可信的 MCP 服务',filters:{JavaScript:['js','mjs','cjs']}}))?.[0]?.fsPath
    if(!file)return
    if(!await ok('以本机权限启动所选脚本？',file+'\n服务可访问本机文件与网络。只读标记由服务自行声明，并非安全隔离。仅运行可信代码。','启动一次'))return
    const output=await mcp(file,root,async list=>(await pick(list.map(x=>({label:x.name,detail:x.description,item:x})),'选择本次调用的只读工具'))?.item)
    if(output&&await ok('将结果加入本次任务？',output.content.slice(0,1200),'添加'))attach(output)
  }
  changed()
}
function instructions(ws,root){
  const role=ws.get('role','开发'),active=ws.get('skill')
  const context=[]
  if(active){
    const skill=skills(root).find(x=>x.name===active.name&&x.hash===active.hash)
    if(!skill)throw Error('项目技能已变化，请重新检查并选择或停用。')
    context.push({path:'技能 · '+active.name,content:skill.content})
  }
  if(role!=='开发')context.push({path:'工作角色',content:roles[role]})
  return context
}
module.exports={menu,instructions}
