// Loaded only with --extensionDevelopmentPath, in a disposable fixture.
const v=require('vscode'),path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict')
const wait=ms=>new Promise(r=>setTimeout(r,ms))
async function until(fn){
  for(let i=0;i<100;i++){if(await fn())return;await wait(150)}
  throw Error('等待超时 '+String(fn).slice(0,110))
}
exports.activate=async()=>{
 const root=v.workspace.workspaceFolders?.[0]?.uri.fsPath
 if(!root||!fs.existsSync(path.join(root,'fixture.knox-test')))return
 const log=s=>fs.appendFileSync(path.join(root,'native.log'),s+'\n')
 try{
  const file=v.Uri.file(path.join(root,'中文测试.js'))
  const doc=await v.workspace.openTextDocument(file)
  const editor=await v.window.showTextDocument(doc,{preview:false})
  const changes=new v.WorkspaceEdit()
  changes.insert(file,new v.Position(0,0),'// 砺石原生编辑\n')
  assert.ok(await v.workspace.applyEdit(changes));assert.ok(await doc.save())
  assert.equal(fs.readFileSync(file.fsPath,'utf8'),doc.getText())
  log('编辑保存通过')
  const files=await v.workspace.findFiles('**/中文测试.js')
  assert.equal(files.length,1)
  await v.commands.executeCommand('workbench.action.findInFiles',{query:'砺石原生编辑',triggerSearch:true})
  log('文件搜索通过，已打开原生全文搜索')
  const git=(await v.extensions.getExtension('vscode.git').activate()).getAPI(1)
  await until(()=>git.repositories.length>0)
  await git.repositories[0].status()
  await until(()=>git.repositories[0].state.workingTreeChanges.some(c=>c.uri.fsPath===file.fsPath))
  log('原生 Git 检测到文件改动')
  const icons=v.extensions.getExtension('pkief.material-icon-theme')
  log('图标扩展 '+(icons?.packageJSON.version||'未发现'))
  const terminal=v.window.createTerminal({name:'砺石测试',cwd:root,shellPath:'/bin/sh',shellArgs:[]})
  terminal.show(true)
  terminal.sendText('printf terminal-ok > terminal.txt')
  await until(()=>fs.existsSync(path.join(root,'terminal.txt')))
  assert.equal(fs.readFileSync(path.join(root,'terminal.txt'),'utf8'),'terminal-ok')
  log('原生终端写入验证通过')
  const bp=new v.SourceBreakpoint(new v.Location(file,new v.Position(2,0)))
  v.debug.addBreakpoints([bp])
  let paused=false
  const tracker=v.debug.registerDebugAdapterTrackerFactory('*',{createDebugAdapterTracker(){return {
    onDidSendMessage:m=>{if(m.event==='stopped'){log('调试暂停 '+m.body.reason);paused=m.body.reason==='breakpoint'}}
  }}})
  assert.ok(await v.debug.startDebugging(v.workspace.workspaceFolders[0],{type:'node',request:'launch',name:'砺石断点',runtimeExecutable:process.env.NOX_NODE,program:file.fsPath,console:'internalConsole'}))
  await until(()=>paused)
  await v.commands.executeCommand('workbench.action.debug.continue')
  await until(()=>!v.debug.activeDebugSession)
  v.debug.removeBreakpoints([bp]);tracker.dispose();terminal.dispose()
  await v.commands.executeCommand('workbench.action.showCommands')
  log('断点继续并退出，命令面板打开 · PASS')
 }catch(e){log('FAIL '+e.message)}
}
