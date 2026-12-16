'use strict'
const {spawn,execFileSync}=require('node:child_process')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {languages,shapes}=require('./lessons')
const mac=process.platform==='darwin',win=process.platform==='win32'
const root=require('../strata').beside,home=require('../folders').home
const sandbox=mac&&fs.existsSync('/usr/bin/sandbox-exec')
const applePaths=new Map()
function xcrun(...args){
  const key=args.join(' ')
  if(!applePaths.has(key)){
    try{applePaths.set(key,execFileSync('/usr/bin/xcrun',args,{encoding:'utf8',timeout:5000,stdio:['ignore','pipe','pipe']}).trim())}
    catch{throw Error('无法定位 '+key+'。请先安装并启用 Xcode 命令行工具。')}
  }
  return applePaths.get(key)
}
function compiler(lang,base=root){
  const folders=(process.env.PATH||'').split(path.delimiter).filter(p=>path.isAbsolute(p))
  if(mac)folders.unshift('/usr/bin','/opt/homebrew/bin','/usr/local/bin')
  if(lang==='rust')folders.unshift(path.join(home,'编程工具/rust/bin'),path.join(base,'编程工具/rust/bin'),
    path.join(root,'编程工具/rust/bin'),path.join(os.homedir(),'.cargo/bin'))
  const names={c:['clang','gcc'],python:win?['python','python3','py']:['python3'],rust:['rustc']}[lang]
  for(const dir of folders)for(const name of names){
    const file=path.join(dir,name+(win?'.exe':''))
    if(mac&&dir==='/usr/bin'&&lang!=='rust')return xcrun('--find',name)
    try{fs.accessSync(file,fs.constants.X_OK);if(fs.statSync(file).isFile())return file}catch{}
  }
  throw Error('未找到 '+names.join(' 或 ')+'。'+({c:'请安装 Xcode 命令行工具或 C 编译器。',python:'请安装 Python 3。',rust:'请将「编程工具」放到 '+home+'，或安装 rustc 和系统链接工具。'})[lang])
}
function command(exe,args,dir,signal,compiling,tool){
  signal.throwIfAborted()
  const env={PATH:process.env.PATH,HOME:dir,TMPDIR:dir,TEMP:dir,TMP:dir,LANG:'en_US.UTF-8',LC_ALL:'en_US.UTF-8'}
  if(mac&&compiling){
    env.SDKROOT=xcrun('--show-sdk-path')
    if(tool.endsWith('/rustc'))args.push('-C','linker='+xcrun('--find','clang'))
  }
  if(win)for(const key of ['SystemRoot','WINDIR','PATHEXT','INCLUDE','LIB','USERPROFILE','LOCALAPPDATA','APPDATA'])env[key]=process.env[key]
  if(tool.includes('.cargo')){
    env.RUSTUP_HOME=process.env.RUSTUP_HOME||path.join(os.homedir(),'.rustup')
    env.CARGO_HOME=process.env.CARGO_HOME||path.join(os.homedir(),'.cargo')
  }
  if(sandbox){
    const allowed=[dir]
    if(compiling||exe.endsWith('python3'))allowed.push(fs.realpathSync(path.dirname(path.dirname(tool))),env.RUSTUP_HOME,env.CARGO_HOME)
    const scope=allowed.filter(Boolean).map(d=>'(subpath '+JSON.stringify(d)+')').join(' ')
    const profile=`(version 1)(allow default)(deny network*)(deny file-write*)
      (allow file-write* (subpath ${JSON.stringify(dir)}) (literal "/dev/null"))
      (deny file-read-data (subpath "/Users") (subpath "/Volumes") (subpath "/private/var/folders"))
      (allow file-read-data ${scope})${compiling?'':'(deny process-fork)'}`
    args=['-p',profile,exe,...args]
    exe='/usr/bin/sandbox-exec'
  }
  return new Promise((resolve,reject)=>{
    const child=spawn(exe,args,{env,cwd:dir,stdio:['ignore','pipe','pipe'],windowsHide:true,detached:!win})
    let failure,bytes=0,stdout='',stderr=''
    const stop=msg=>{
      if(failure)return
      failure=msg
      if(!child.pid)return
      try{
        if(win)spawn(path.join(process.env.SystemRoot,'System32/taskkill.exe'),['/PID',String(child.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'}).on('error',()=>child.kill())
        else process.kill(-child.pid,'SIGKILL')
      }catch{child.kill('SIGKILL')}
    }
    const abort=()=>stop('已停止运行。')
    const timer=setTimeout(()=>stop(compiling?'编译超时，请检查工具链。':'运行超过 4 秒，请检查循环的结束条件。'),compiling?20000:4000)
    signal.addEventListener('abort',abort,{once:true})
    const collect=(s,err)=>{
      bytes+=s.length
      if(bytes>256*1024)return stop('输出超过 256 KiB。请减少点数，或检查循环。')
      if(err)stderr+=s
      else stdout+=s
    }
    child.stdout.setEncoding('utf8').on('data',x=>collect(x,false))
    child.stderr.setEncoding('utf8').on('data',x=>collect(x,true))
    child.on('error',e=>stop('无法运行程序。'+e.message))
    child.on('close',(code,sig)=>{
      clearTimeout(timer)
      signal.removeEventListener('abort',abort)
      if(!failure&&code!==0)failure=(compiling?'编译失败，检查标出的行。':'程序中途退出。')+'\n'+(stderr.trim().replaceAll(dir+path.sep,'').slice(0,3500)||sig||code)
      if(failure)reject(Error(failure))
      else resolve({stdout:stdout.trim().replaceAll('\r\n','\n'),warnings:stderr.trim().slice(0,1000)})
    })
  })
}
function styleOf(id,code){
  let match
  if(id==='html'){
    match=code.trim().match(/^<h1>\s*([\p{L}\p{N} ·-]{1,24})\s*<\/h1>\s*<canvas\s+id=(["'])sky\2\s*><\/canvas>$/u)
    if(match?.[1].trim())return {title:match[1].trim()}
  }
  if(id==='css'){
    match=code.trim().match(/^:root\s*\{\s*--accent\s*:\s*(#[0-9a-fA-F]{6})\s*;?\s*\}$/)
    if(match)return {color:match[1]}
  }
  if(id==='js'){
    match=code.trim().match(/^const\s+speed\s*=\s*(\d*\.?\d+)\s*;\s*canvas\.addEventListener\(\s*(['"])dblclick\2\s*,\s*reset\s*\)\s*;?$/)
    if(match&&Number(match[1])>=0.05&&Number(match[1])<=1)return {speed:Number(match[1])}
  }
}
function judge(lesson,t,output){
  if(lesson.final){
    try{return {level:require('./bay/route').workshop(output)}}
    catch(e){return {error:e.message}}
  }
  if(!lesson.shape){
    if(output===t.expected)return {}
    if(lesson.app||lesson.part){
      const want=t.expected.split('\n'),got=output.split('\n')
      let i=0
      while(i<want.length&&want[i]===got[i])i++
      return {error:'第 '+(i+1)+' 行不一致。'+(lesson.id==='jumpLab'?'对应第 '+i+' 步。':'')+'\n期望 '+(want[i]??'（已结束）')+'\n实际 '+(got[i]?.slice(0,140)??'（缺少这一行）')}
    }
    return {error:'期望输出 '+t.expected.slice(0,140)+'\n实际输出 '+(output.slice(0,140)||'（空）')}
  }
  const expected=shapes[lesson.shape](t.n)
  const points=[]
  let error=''
  const rows=output?output.split('\n'):[]
  if(rows.length!==expected.length)return {error:'需要 '+expected.length+' 行坐标，实际得到 '+rows.length+' 行。'}
  rows.forEach((row,i)=>{
    const xyz=row.trim().split(/\s+/).map(Number)
    if(xyz.length!==3||xyz.some(v=>!Number.isFinite(v)||Math.abs(v)>2)){
      error||='第 '+(i+1)+' 行需要三个 −2 到 2 之间的数，用空格分开。'
      return
    }
    points.push(xyz)
    if(lesson.shape!=='free'&&xyz.some((a,j)=>Math.abs(a-expected[i][j])>0.0001))
      error||='第 '+(i+1)+' 个点应接近 '+expected[i].map(x=>x.toFixed(4)).join(' ')+'，得到 '+xyz.map(x=>x.toFixed(4)).join(' ')+'。'
  })
  if(lesson.shape==='free'&&!error){
    if([0,1,2].some(j=>points.every(p=>Math.abs(p[j]-points[0][j])<0.001)))error='尝试让 x、y 和 z 三个方向都有变化。'
    else if(new Set(points.map(p=>p.join(','))).size<Math.floor(t.n/2))error='许多点重叠了，试试用编号改变位置。'
  }
  return {points,error}
}
async function run(lang,lesson,code,signal=new AbortController().signal,base){
  if(typeof code!=='string'||!code.trim()||code.length>24000)throw Error('请输入 1 到 24000 个字符的代码。')
  signal.throwIfAborted()
  if(lesson.web){
    const style=styleOf(lesson.id,code)
    return {passed:!!style,style,summary:style?'网页设置已应用。':'按本课的片段格式检查标签、数值与标点。\n'+lesson.hint}
  }
  const tool=compiler(lang,base)
  const dir=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'nox-lesson-')))
  const file=languages[lang].file,bin=path.join(dir,win?'main.exe':'main')
  try{
    fs.writeFileSync(path.join(dir,file),code+(lesson.entry||''))
    let warnings=''
    if(lang!=='python'){
      const args=lang==='c'?['-std=c17','-Wall',file,...(win?[]:['-lm'])]:['--edition=2021',file]
      warnings=(await command(tool,[...args,'-o',bin],dir,signal,true,tool)).warnings
    }
    let first
    for(const t of lesson.tests){
      const python=lang==='python'
      const args=python?['-I','-B','-X','utf8',file]:[]
      if(t.n!==undefined)args.push(String(t.n))
      const {stdout}=await command(python?tool:bin,args,dir,signal,false,tool)
      const {points,error,level}=judge(lesson,t,stdout)
      first??={points,output:stdout.split('\n').slice(0,8).join('\n').slice(0,600),warnings}
      if(error)return {...first,passed:false,summary:(t.n===undefined?'':'n = '+t.n+'  ·  ')+error}
      if(lesson.app&&!first.table)first.table=stdout
      if(level)first.route=stdout
    }
    return {...first,passed:true,summary:lesson.final?'航线检查通过，可以试跑。':'通过 '+lesson.tests.length+' 组检查'+(first.points?' · '+first.points.length+' 个点':'')}
  }finally{fs.rmSync(dir,{recursive:true,force:true,maxRetries:2})}
}
module.exports={compiler,run,styleOf,judge,root,sandbox}
