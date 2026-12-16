'use strict'
const fs=require('node:fs'),path=require('node:path')
const {execFile,spawn}=require('node:child_process')
const {createHash}=require('node:crypto')
const {promisify}=require('node:util')
const course=require('./strek')
const mac=process.platform==='darwin'

// 路径、原始摘要和启动参数全部由安装包确定。
async function launch(appRoot){
  const linux=process.platform==='linux'&&process.arch==='x64'
  if(!mac&&!linux&&process.platform!=='win32')throw Error('当前平台请从课程总览打开 Strek 官方发布页。')
  const root=path.dirname(appRoot)
  const file=path.join(root,mac?'Strek.app/Contents/MacOS/strek':linux?'strek/strek':'strek/strek.exe')
  const expected=linux?'c8b0bee12272d37910f0a30a6c7ae95e27317ffa692bfa9b1dbf5f008e3b2457':
    mac?'8ac14523ac9451986be8c8505048d00fa79ccfd0b2be283c6db975a16e893f3a':'5bce0d469e81affa032dc62c0da61f2a6c729916fa49d8b0e37bd77fdb474b1e'
  if(!fs.existsSync(file))throw Error('没有找到随砺石提供的 Strek。请在课程总览打开官方发布页。')
  const digest=createHash('sha256').update(await fs.promises.readFile(file)).digest('hex')
  if(digest!==expected)throw Error('Strek 文件与官方 v0.2.4 不一致，已停止启动。请重新安装砺石。')
  if(mac)return promisify(execFile)('/usr/bin/open',[path.join(root,'Strek.app')])
  await new Promise((resolve,reject)=>{
    const p=spawn(file,[],{cwd:path.dirname(file),detached:true,stdio:'ignore'})
    p.once('error',reject)
    p.once('spawn',()=>{p.unref();resolve()})
  })
}

function reader(v,context){
  const scheme='knox-strek'
  const paths=new Set(course.chapters.map(x=>'/'+x.file))
  context.subscriptions.push(v.workspace.registerTextDocumentContentProvider(scheme,{
    provideTextDocumentContent(uri){
      if(!paths.has(uri.path))throw Error('请选择本课原文件。')
      return fs.readFileSync(path.join(__dirname,'strek/upstream',uri.path.slice(1)),'utf8')
    }
  }))
  return async lesson=>{
    const uri=v.Uri.from({scheme,path:'/'+lesson.file})
    const doc=await v.workspace.openTextDocument(uri)
    const range=new v.Range(lesson.first-1,0,lesson.last-1,doc.lineAt(lesson.last-1).text.length)
    const editor=await v.window.showTextDocument(doc,{viewColumn:v.ViewColumn.Beside,preview:true,selection:range})
    editor.revealRange(range,v.TextEditorRevealType.InCenter)
  }
}
module.exports={launch,reader}
