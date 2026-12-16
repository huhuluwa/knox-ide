'use strict'
const fs=require('node:fs')
const path=require('node:path')
const http=require('node:http')
const {randomUUID}=require('node:crypto')
const {diffLines}=require('./vendor/diff.min')
const ignored=/^(?:\.|node_modules$|dist$|target$|out$|coverage$|build$|__pycache__$|secrets?(?:\.|$)|credentials?(?:\.|$)|id_(?:rsa|dsa|ed25519)|.*\.(?:pem|p12|pfx|key|kdbx|jks|der|env|sqlite|db|log)$)/i
const maxFile=1024*1024
function valid(name){
  return typeof name==='string'&&name.length>0&&!/[\\:\0\r\n]/.test(name)&&
    name.split('/').every(p=>p&&!ignored.test(p)&&!/[ .]$/.test(p)&&!/^(?:con|prn|aux|nul|com\d|lpt\d)(?:\.|$)/i.test(p))
}
function safe(root,name){
  if(!valid(name))throw Error('路径越界、私密文件或不受支持的文件名：'+String(name).slice(0,120))
  let file=root
  for(const part of name.split('/')){
    file=path.join(file,part)
    const info=fs.lstatSync(file,{throwIfNoEntry:false})
    if(info?.isSymbolicLink()||info?.isFile()&&info.nlink!==1)throw Error('跳过链接文件：'+name)
  }
  return file
}
function read(root,name){
  const file=safe(root,name)
  const stat=fs.statSync(file,{throwIfNoEntry:false})
  if(!stat)return null
  if(!stat.isFile()||stat.size>maxFile)throw Error('仅支持 1 MiB 以内的文本：'+name)
  const bytes=fs.readFileSync(file)
  if(bytes.includes(0)||!Buffer.from(bytes.toString()).equals(bytes))throw Error('不处理二进制或非 UTF-8 文件：'+name)
  return bytes.toString()
}
function write(root,name,value,expected){
  const file=safe(root,name)
  if(value!=null&&(typeof value!=='string'||value.includes('\0')||Buffer.byteLength(value)>maxFile))throw Error('文件不是可写文本或内容过大')
  const check=()=>{if(read(root,name)!==expected)throw Error('文件已更改：'+name)}
  check()
  if(value==null){if(expected!=null)fs.unlinkSync(file);return}
  fs.mkdirSync(path.dirname(file),{recursive:true})
  if(expected===null)return fs.writeFileSync(file,value,{flag:'wx',mode:0o644})
  const tmp=path.join(path.dirname(file),'.knox-'+randomUUID())
  fs.writeFileSync(tmp,value,{flag:'wx',mode:fs.statSync(file).mode&0o777})
  try{check();fs.renameSync(tmp,file)}finally{fs.rmSync(tmp,{force:true})}
}
async function snapshot(root,dest,signal){
  const files=new Map()
  let size=0,count=0
  async function walk(dir){
    for(const entry of await fs.promises.readdir(dir?path.join(root,dir):root,{withFileTypes:true})){
      signal?.throwIfAborted()
      const name=dir?dir+'/'+entry.name:entry.name
      if(!valid(name))continue
      if(++count>10000)throw Error('项目超过一万个条目，请打开较小的子目录。')
      if(entry.isDirectory()){await walk(name);continue}
      if(!entry.isFile())continue
      let value
      try{value=read(root,name)}catch{continue}
      if(value===null)continue
      size+=Buffer.byteLength(value)
      if(size>48*maxFile)throw Error('可读文本超过 48 MiB，请选择较小的子项目。')
      files.set(name,value)
      if(dest)write(dest,name,value,null)
    }
  }
  await walk('')
  return files
}
function hunks(before,after){
  const parts=diffLines(before??'',after??'',{timeout:180,maxEditLength:5000})
  if(!parts)return [{line:1,start:0,old:before||'',new:after||''}]
  const blocks=[]
  let offset=0,line=1,block
  for(const part of parts){
    if(!part.added&&!part.removed)block=null
    else{
      if(!block){block={line,start:offset,old:'',new:''};blocks.push(block)}
      block[part.removed?'old':'new']+=part.value
    }
    if(!part.added){offset+=part.value.length;line+=part.count}
  }
  return blocks.length?blocks:[{line:1,start:0,old:'',new:''}]
}
function changes(before,after){
  const result=[]
  let size=0
  for(const name of new Set([...before.keys(),...after.keys()])){
    const a=before.get(name)??null,b=after.get(name)??null
    if(a===b)continue
    size+=(a?.length||0)+(b?.length||0)
    if(result.length>=120||size>6*maxFile)throw Error('改动过大，未自动写回。请拆分任务。')
    result.push({path:name,before:a,after:b,status:'待应用',rejected:[],kept:[]})
  }
  return result
}
function result(c,rejected=c.rejected){
  if(!rejected.length)return c.after
  const blocks=hunks(c.before,c.after)
  if(rejected.length===blocks.length)return c.before
  let value=c.before||''
  for(let i=blocks.length-1;i>=0;i--){
    if(rejected.includes(i))continue
    const b=blocks[i]
    value=value.slice(0,b.start)+b.new+value.slice(b.start+b.old.length)
  }
  return value
}
function review(root,c,action,index,dirty=()=>false){
  const ids=hunks(c.before,c.after).map((_,i)=>i)
  if(index!=null&&!ids.includes(index))throw Error('差异已过期，请刷新。')
  const targets=index==null?ids:[index]
  const apply=action==='apply'
  if(c.status!==(apply?'待应用':'已应用'))throw Error('文件状态已变化，请重新检查。')
  if(action==='keep'){
    c.kept=[...new Set([...c.kept,...targets])].filter(x=>!c.rejected.includes(x))
    return
  }
  const next=apply?[]:[...new Set([...c.rejected,...targets])]
  try{
    if(dirty(c.path))throw Error('有未保存的编辑')
    write(root,c.path,result(c,next),apply?c.before:result(c))
  }catch(e){
    c.status='冲突'
    c.reason=e.message
    c.pending=apply
    return
  }
  c.kept=c.kept.filter(i=>!next.includes(i))
  c.rejected=next
  c.status=next.length===ids.length?'已撤销':'已应用'
}
function reconcile(root,c,dirty){
  if(!['冲突','已应用','待应用'].includes(c.status))return
  const pending=c.status==='待应用'||c.status==='冲突'&&c.pending
  try{
    const actual=read(root,c.path)
    if(!dirty(c.path)&&actual===(pending?c.before:result(c))){c.status=pending?'待应用':'已应用';return}
  }catch{}
  c.pending=pending
  c.status='冲突'
}
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.gif':'image/gif','.svg':'image/svg+xml','.woff2':'font/woff2','.ico':'image/x-icon'}
async function preview(root){
  if(read(root,'index.html')==null)throw Error('没有找到 index.html。可请 AI 制作静态入口，或在终端启动现有项目。')
  const prefix='/'+randomUUID()+'/'
  const server=http.createServer((req,res)=>{
    try{
      if(req.headers.host!==addr||!['GET','HEAD'].includes(req.method)||!req.url.startsWith(prefix))throw Error()
      const name=decodeURIComponent(req.url.slice(prefix.length).split('?')[0])||'index.html'
      const file=safe(root,name),type=mime[path.extname(name).toLowerCase()]
      if(!type||!fs.statSync(file).isFile())throw Error()
      res.writeHead(200,{'content-type':type,'cache-control':'no-store','referrer-policy':'no-referrer',
        'content-security-policy':"default-src 'self' data: blob:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; form-action 'none'; base-uri 'none'; object-src 'none'; worker-src 'none'",
        'x-content-type-options':'nosniff'})
      fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res)
    }catch{res.writeHead(404);res.end()}
  })
  let addr
  await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve))
  addr='127.0.0.1:'+server.address().port
  return {url:'http://'+addr+prefix,close:()=>{server.close();server.closeAllConnections()}}
}
module.exports={valid,safe,read,write,snapshot,changes,hunks,result,review,reconcile,preview}
