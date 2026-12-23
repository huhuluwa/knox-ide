;(()=>{
 const workerJS=__worker__,counts=__counts__
 let busy=false,idle,worker
 const stop=()=>{if(worker)worker.terminate();worker=null;clearTimeout(idle)}
 addEventListener('pagehide',stop)
 function piece(w,name,i){
  return new Promise((resolve,reject)=>{
   const s=document.createElement('script')
   s.src='Rust/'+name+'-'+i+'.js'
   s.onload=()=>{
    try{
      if(w!==worker)return reject(Error('已停止'))
      let str=window.__knoxRustBytes
      const part=Uint8Array.fromBase64?Uint8Array.fromBase64(str):from64(str)
      w.postMessage({load:name,part},[part.buffer]);resolve()
    }catch(e){reject(e)}finally{s.remove();delete window.__knoxRustBytes}
   }
   s.onerror=()=>{s.remove();reject(Error('未能读取 Rust 离线工具链 '+name))}
   document.head.append(s)
  })
 }
 function from64(str){const raw=atob(str),out=new Uint8Array(raw.length);for(let j=0;j<raw.length;j++)out[j]=raw.charCodeAt(j);return out}
 async function run(path,source,{stdin='',onProgress}={}){
  if(typeof WebAssembly.Suspending!=='function'||typeof WebAssembly.promising!=='function'||typeof DecompressionStream!=='function')return {ok:false,output:'此系统缺少 Rust 编译所需的 WebAssembly JSPI 或解压功能。请使用支持这些功能的新版系统，或在电脑上用 rustc --edition 2021 main.rs 编译。'}
  if(busy)return {ok:false,output:'Rust 正在处理上一份程序，请稍等。'}
  if(typeof source!=='string'||source.length>131072||String(stdin).length>131072)return {ok:false,output:'练习源文件或输入过大，单项上限为 131072 个字符。'}
  clearTimeout(idle);busy=true
  try{
   if(!worker){
    const u=URL.createObjectURL(new Blob([workerJS],{type:'text/javascript'}))
    try{worker=new Worker(u)}finally{URL.revokeObjectURL(u)}
   }
   const w=worker
   return await new Promise(resolve=>{
    let timer
    function done(r){
     clearTimeout(timer)
     if(r.reset)stop();else idle=setTimeout(stop,45000)
     w.onmessage=w.onerror=null;resolve(r)
    }
    function arm(ms,output){clearTimeout(timer);timer=setTimeout(()=>done({ok:false,output,reset:true}),ms)}
    arm(120000,'Rust 编译启动超时。')
    w.onerror=e=>{e.preventDefault();done({ok:false,output:e.message||'Rust 组件启动失败。',reset:true})}
    w.onmessage=async({data:d})=>{
     if(d.load&&Object.hasOwn(counts,d.load)){
      try{for(let i=0;i<counts[d.load];i++)await piece(w,d.load,i)
       w.postMessage({load:d.load,end:true})
      }catch(e){if(w===worker)done({ok:false,output:String(e.message),reset:true})}
      return
     }
     if(d.note){
      if(d.note.startsWith('正在运行'))arm(6000,'运行超过 6 秒，已停止。请检查循环和输入。')
      else arm(90000,'Rust 编译超时。请缩小练习规模后重试。')
      if(typeof onProgress==='function')onProgress(d.note)
      return
     }
     done(d)
    }
    w.postMessage({source,input:String(stdin)})
   })
  }catch(e){stop();return {ok:false,output:String(e?.message||e)}}finally{busy=false}
 }
 window.KnoxRust=Object.freeze({run})
})();
