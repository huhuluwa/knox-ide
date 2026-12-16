'use strict'
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{spawn}=require('node:child_process')
const {pathToFileURL}=require('node:url')
const book=require('./book')
function find(){
  const apps=process.platform==='darwin'?['Google Chrome','Microsoft Edge','Chromium'].flatMap(name=>['/Applications',path.join(os.homedir(),'Applications')].map(dir=>path.join(dir,name+'.app','Contents/MacOS',name))):
    process.platform==='win32'?[process.env.PROGRAMFILES,process.env['PROGRAMFILES(X86)'],process.env.LOCALAPPDATA].filter(Boolean).flatMap(base=>['Microsoft/Edge/Application/msedge.exe','Google/Chrome/Application/chrome.exe'].map(file=>path.join(base,file))):
    ['/usr/bin/chromium','/usr/bin/chromium-browser','/usr/bin/google-chrome','/usr/bin/microsoft-edge']
  return apps.find(p=>fs.existsSync(p))
}
async function pdf(courses,signal){
  const browser=find()
  if(!browser)throw Error('未找到 Chrome 或 Edge。请导出离线教程，用浏览器打开并选择“打印 / PDF”。')
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'knox-print-'))
  const input=path.join(dir,'book.html'),output=path.join(dir,'book.pdf')
  try{
    fs.writeFileSync(input,book.html(courses,fs.readFileSync(path.join(__dirname,'print.css'),'utf8')))
    const code=await new Promise((resolve,reject)=>{
      const p=spawn(browser,['--headless','--disable-extensions','--no-first-run','--disable-default-apps','--disable-sync','--disable-background-networking','--no-default-browser-check','--disable-component-update','--no-pdf-header-footer','--user-data-dir='+path.join(dir,'profile'),'--print-to-pdf='+output,pathToFileURL(input).href],
        {windowsHide:true,stdio:'ignore',timeout:90000,signal})
      p.once('error',reject)
      p.once('close',resolve)
    })
    signal?.throwIfAborted()
    // Chrome on macOS can exit 2 during teardown after finishing the file.
    if((code!==0&&!(process.platform==='darwin'&&code===2))||!fs.existsSync(output))
      throw Error('浏览器未能完成 PDF 排版。请导出离线教程后使用浏览器打印。')
    const data=fs.readFileSync(output)
    const trailer=/startxref\s+(\d+)\s+%%EOF\s*$/.exec(data.toString('latin1',Math.max(0,data.length-256)))
    const offset=Number(trailer?.[1])
    if(data.toString('ascii',0,5)!=='%PDF-'||!(offset>0&&offset<data.length)||
      !/^(xref\b|\d+\s+\d+\s+obj\b)/.test(data.toString('latin1',offset,offset+48)))
      throw Error('PDF 不完整，请重新导出。')
    return data
  }finally{fs.rmSync(dir,{recursive:true,force:true,maxRetries:3})}
}
module.exports={find,pdf}
