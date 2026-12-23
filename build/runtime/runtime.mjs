import {WASI,WASIProcExit, File, Directory, OpenFile, ConsoleStdout,PreopenDirectory} from '@bjorn3/browser_wasi_shim'
const enc=new TextEncoder(),dec=new TextDecoder()
async function execute(module,args,mem,files,stdin='',trace=false){
 let out='',err='',tid=1
 function sink(stderr){return new ConsoleStdout(b=>{let piece=dec.decode(b.slice())
   if(stderr)err+=piece;else out+=piece
   if(trace)console.log('log',piece.slice(0,580))
   if(out.length+err.length>262144)throw Error('输出过长')})}
 let fds=[new OpenFile(new File(enc.encode(stdin))),sink(false),sink(true),new PreopenDirectory('/',files)]
 let envs=['RUSTC_BOOTSTRAP=1','RAYON_NUM_THREADS=1','RUST_MIN_STACK=8388608','PWD=/work','TMPDIR=/tmp','HOME=/work']
 let w=new WASI(args,envs,fds,{debug:false})
 const wasi_snapshot_preview1=w.wasiImport
 const poll=wasi_snapshot_preview1.poll_oneoff
 let failure,stopped=false
 if(args[0]==='rustc')wasi_snapshot_preview1.poll_oneoff=new WebAssembly.Suspending(async (ptr,expect,a,b)=>{
  if(a!==-10||b!==-11)return poll(ptr,expect,a,b)
  if(stopped)throw Error('finished'); if(failure)throw failure
  let mem32=new Int32Array(mem.buffer)
  if(Atomics.load(mem32,ptr>>>2)!==expect)return 1
  await new Promise(r=>setTimeout(r,1))
  return 0
 })
 let imports={wasi_snapshot_preview1,env:{memory:mem},wasi:{'thread-spawn'(arg){
  if(args[0]!=='rustc'||tid>32)return -1;
  const t=++tid
  if(trace)console.log('spawn',tid,arg)
  Promise.resolve().then(async()=>{
   const sub=new WebAssembly.Instance(module,imports)
   await WebAssembly.promising(sub.exports.wasi_thread_start)(t,arg)
   if(trace)console.log('done',t)
  }).catch(e=>{if(trace&&!stopped)console.log('ERROR',e); failure=e})
  return t
 }}}
 const inst=new WebAssembly.Instance(module,imports)
 w.inst=inst
 let status=0
 try{
   if(args[0]==='rustc')await WebAssembly.promising(inst.exports._start)()
   else status=w.start(inst)
 }catch(e){if(e instanceof WASIProcExit)status=e.code;else if(err.includes('error'))status=1;else throw Error((err+' '+e.message).slice(0,1000))}
 stopped=true; return {status,out,err}
}
async function compile(rustc,lib,src,trace=false){
 const files=new Map(),work=new Directory(new Map())
 files.set('work',work);files.set('rust',lib);files.set('tmp',new Directory(new Map()))
 work.contents.set('main.rs',new File(enc.encode(src)))
 const args=['rustc','--target','wasm32-wasip1-threads','--sysroot','/rust','-Zno-parallel-backend','-Zthreads=1','-Ccodegen-units=1','-Aunstable-features','-Ctarget-feature=+atomics,+bulk-memory,+mutable-globals','/work/main.rs','--crate-name','main','--crate-type','bin','--edition','2021','--remap-path-prefix=/work=.','-Cpanic=abort','-Csave-temps=yes','--emit=obj','-o','/work/main.o']
 const res=await execute(rustc,args,new WebAssembly.Memory({initial:252,maximum:16384,shared:true}),files,'',trace)
 if(trace)console.log(res,Array.from(work.contents.keys()))
 return {res,files,work}
}
function sysroot(data,paths){
 const root=new Directory(new Map())
 for(const [n,[pos,len]] of Object.entries(paths)){
   let parts=n.split('/'),file=parts.pop(),dir=root
   for(const p of parts){if(!dir.contents.has(p))dir.contents.set(p,new Directory(new Map()));dir=dir.contents.get(p)}
   let item=new File(new Uint8Array())
   item.data=data.subarray(pos,pos+len)
   dir.contents.set(file,item)
 }
 return root
}
export {sysroot,compile,execute}
function readLEB(a,i){let n=0,s=0,b;do{b=a[i++];n|=(b&127)<<s;s+=7}while(b>=128);return [n,i]}
function guestMemory(binary){
 const sig=[6,109,101,109,111,114,121,2,3]
 for(let i=8;i<Math.min(binary.length,65536);i++){
  if(binary[i]!==6||!sig.every((b,j)=>binary[i+j]===b))continue
  const [initial,p]=readLEB(binary,i+9),[maximum]=readLEB(binary,p)
  return new WebAssembly.Memory({initial,maximum,shared:true})
 }
 throw Error("未找到 WASI 内存")
}
async function link(ld,files,work,opts,trace=false){
 const bc=[...work.contents.keys()].find(n=>/^main\.[a-z0-9]+\.rcgu\.bc$/.test(n))
 if(!bc)throw Error("未找到分配器文件")
 const args=['wasm-ld',...opts.debug.map(v=>v===opts.objectPlaceholder?'/work/main.o':v===opts.allocatorPlaceholder?'/work/'+bc:v===opts.outputPlaceholder?'/work/a.wasm':v)]
 return await execute(ld,args,null,files,'',trace)
}
async function guest(binary,stdin,trace=false){
 const mod=await WebAssembly.compile(binary)
 return execute(mod,['main'],guestMemory(binary),new Map(),stdin,trace)
}
export {link,guest}
