import {link,guest,compile,sysroot} from './runtime.mjs'
import paths from './lib.json'
import manifest from './node_modules/@wasm-oj/toolchain-rust/assets/rust-1.91.1-dev.manifest.json'
let rustc,ld,lib
const receive={},download=(name)=>new Promise((ok,reject)=>{receive[name]={ok,reject};postMessage({load:name})})
async function get(name){
 const pieces=[]
 receive[name]={pieces}
 const blob=await new Promise((ok,reject)=>{
  receive[name]={pieces,ok,reject}
  postMessage({load:name})
 })
 delete receive[name]
 return new Response(blob.pipeThrough(new DecompressionStream('gzip')),{headers:{'Content-Type':'application/wasm'}})
}
const say=note=>postMessage({note})
async function program(code,input){
 if(!rustc){
   say('首次装入 Rust 编译器…')
   rustc=await WebAssembly.compileStreaming(await get('compiler'))
 }
 if(!lib){
   say('读取 Rust 标准库…')
   lib=sysroot(new Uint8Array(await (await get('sysroot')).arrayBuffer()),paths)
 }
 say('正在本地编译 Rust…')
 const {res,files,work}=await compile(rustc,lib,code)
 const clean=s=>s.replace(/warning: unstable feature specified for .-Ctarget-feature.[\s\S]*?\n\n/g,'').replace(/warning: [0-9]+ warnings? emitted\s*/g,'').trim()
 if(res.status)return {ok:false,output:clean(res.err)||'编译失败，退出码 '+res.status}
 if(!ld){
   say('首次装入链接器…')
   ld=await WebAssembly.compileStreaming(await get('linker'))
 }
 say('正在链接标准库…')
 const r=await link(ld,files,work,manifest.linker.arguments)
 if(r.status)return {ok:false,output:r.err||'链接未完成'}
 say('正在运行 Rust…')
 const {status,out,err}=await guest(work.contents.get('a.wasm').data,input)
 return {ok:!status,output:out+err+(status?'\n退出码 '+status:''),warnings:clean(res.err)}
}
onmessage=async({data:d})=>{
 if(d.load){
   const p=receive[d.load]
   if(!p)return
   if(d.error)p.reject(Error(d.error))
   else if(d.end)p.ok(new ReadableStream({pull(c){if(!p.pieces.length)c.close();else c.enqueue(p.pieces.shift())}}))
   else p.pieces.push(d.part)
   return
 }
 try{postMessage(await program(d.source,d.input))}catch(e){postMessage({ok:false,reset:true,output:'Rust · '+String(e?.message||e)})}
}
