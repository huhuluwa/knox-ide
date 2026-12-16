'use strict'
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {execFile}=require('node:child_process'),{promisify}=require('node:util')
const exec=promisify(execFile)
const docs={
  codex:'https://developers.openai.com/codex/cli/',
  claude:'https://code.claude.com/docs/en/setup',
  qwen:'https://github.com/QwenLM/qwen-code',
  gemini:'https://github.com/google-gemini/gemini-cli',
  opencode:'https://opencode.ai/docs/'
}
const names={codex:'Codex CLI',claude:'Claude Code',qwen:'Qwen Code',gemini:'Gemini CLI',opencode:'OpenCode'}
async function scan(manual=[],env=process.env){
  const home=os.homedir(),win=process.platform==='win32'
  const dirs=[...(env.PATH||'').split(path.delimiter),
    ...win?[path.join(env.APPDATA||home,'npm'),path.join(home,'.local','bin'),path.join(env.LOCALAPPDATA||home,'Programs')]:
    ['/opt/homebrew/bin','/usr/local/bin',home+'/.local/bin',home+'/.npm-global/bin',home+'/.opencode/bin',home+'/.bun/bin','/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS','/Applications/Codex.app/Contents/Resources']]
  const candidates=manual.map(x=>({kind:x.kind,path:x.path}))
  for(const dir of new Set(dirs)){
    if(!path.isAbsolute(dir)||dir.startsWith('\\\\'))continue
    for(const kind of Object.keys(names))for(const ext of win?['.exe','.cmd','.bat']:[''])candidates.push({kind,path:path.join(dir,kind+ext)})
  }
  const seen=new Set(),out=[]
  for(const item of await Promise.all(candidates.map(async x=>{
    try{
      if(!Object.hasOwn(names,x.kind)||!path.isAbsolute(x.path))return
      if(!(await fs.promises.stat(x.path)).isFile())return
      await fs.promises.access(x.path,fs.constants.X_OK)
      return {...x,real:await fs.promises.realpath(x.path)}
    }catch{}
  }))){
    if(!item||seen.has(item.real))continue
    seen.add(item.real)
    out.push({...item,status:'已安装 · 登录状态未知'})
  }
  return out
}
function invocation(file,args){
  if(process.platform!=='win32'||!/\.(cmd|bat)$/i.test(file))return [file,args]
  if([file,...args].some(s=>/[%!&|<>^"\r\n]/.test(s)))throw Error('包装脚本路径或参数包含特殊字符，请选择原生程序。')
  return [process.env.ComSpec||'cmd.exe',['/d','/s','/c','"'+[file,...args].map(s=>'"'+s+'"').join(' ')+'"']]
}
async function check(item,model){
  if(model&&(!/^[\w.:/+@-]{1,160}$/.test(model)||require('./api').redact(model)!==model))
    throw Error('无效的模型 ID。')
  if(model&&['opencode','gemini'].includes(item.kind))throw Error('请留空模型 ID，连接后从工具的实际列表选择。')
  let cliEfforts
  const call=async args=>{
    const [file,argv]=invocation(item.path,args)
    return exec(file,argv,{cwd:os.tmpdir(),timeout:9000,windowsHide:true,windowsVerbatimArguments:file!==item.path,maxBuffer:65536})
  }
  try{
    const v=await call(['--version'])
    item.version=(v.stdout||v.stderr).trim().split('\n')[0].slice(0,90)
    if(!/\d+\.\d+/.test(item.version))throw Error('无法识别版本')
    item.status='状态未知'
    if(['codex','claude'].includes(item.kind)){
      try{
        const r=await call(item.kind==='codex'?['login','status']:['auth','status','--text'])
        if(/not logged in|not authenticated/i.test(r.stdout+r.stderr))item.status='待登录'
        else if(/logged in|login method|auth method|authenticated/i.test(r.stdout+r.stderr))item.status='已登录'
      }catch(e){
        if(/not logged in|not authenticated|please log in/i.test(e.stdout+e.stderr))item.status='待登录'
      }
    }
    const help=await call(['--help'])
    if(item.kind==='claude'){
      const flag=(help.stdout+help.stderr).match(/--effort\b[^]{0,125}?\(([\w, ]+)\)/)
      cliEfforts=flag?flag[1].split(/,\s*/).filter(x=>['low','medium','high','xhigh','max'].includes(x)):[]
    }
    const support={codex:'app-server',qwen:'--acp',claude:'stream-json',gemini:'acp',opencode:'acp'}
    if(!(help.stdout+help.stderr).includes(support[item.kind]))item.status='版本不兼容'
  }catch(e){
    item.status=e.killed?'检测超时':'检测失败'
    throw Error(item.status+'，请检查程序路径与版本。')
  }
  if(item.status==='版本不兼容')throw Error('未检测到需要的结构化接口，请更新工具。')
  if(item.kind==='codex'&&item.status==='待登录'){
    // A custom provider can be usable without an OpenAI account. Never start a turn here.
    let required
    try{
      await require('./cli').agent({c:{tool:'codex',path:item.path},dir:os.tmpdir(),
        signal:AbortSignal.timeout(9000),log(){},checkAuth:value=>{required=value}})
      if(required===false)item.status='无需 OpenAI 登录 · 后端状态未知'
    }catch{/* Preserve the login result if the server can't confirm. */}
  }
  if(item.status==='待登录')throw Error('待登录。请在终端按该工具官方流程登录，然后重新检测。')
  return {kind:'cli',name:names[item.kind],tool:item.kind,path:item.path,version:item.version,model,...(cliEfforts&&{cliEfforts}),
    source:names[item.kind]+' / '+(model||'CLI 默认')+' / 工具自身授权 · '+item.status}
}
module.exports={scan,docs,names,check,invocation}
