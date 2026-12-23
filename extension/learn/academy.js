'use strict'
const fs = require('node:fs')
const volumes = require('../academy/volumes.json')
const lessons = Object.freeze({
  web:'index.html', book:'classic.html', game:'game.html',
  ...Object.fromEntries(volumes.map(([key])=>['volume-'+key, 'volume-'+key+'.html']))
})

// Messages choose a shipped page. They never supply a file path or a URL.
module.exports = async function openLesson(v,context,id) {
  if (typeof id !== 'string' || !Object.hasOwn(lessons,id)) return false
  const file=v.Uri.joinPath(context.extensionUri,'academy',lessons[id])
  if (file.scheme!=='file' || !fs.existsSync(file.fsPath)) {
    await v.window.showErrorMessage('教学文件缺失。请使用完整的 Knox 桌面安装包，在本机窗口打开课程。')
    return false
  }
  try {
    if (await v.env.openExternal(file)) return true
  } catch {}
  const action='在文件夹中显示'
  const choice=await v.window.showWarningMessage('未能启动浏览器。请用浏览器打开 '+lessons[id]+'。',action)
  if (choice===action) await v.commands.executeCommand('revealFileInOS',file)
  return false
}
