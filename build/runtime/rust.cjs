const fs=require('fs'),esbuild=require('esbuild'),zlib=require('zlib')
fs.mkdirSync('out/Rust/licenses',{recursive:true})
let counts={}
for(const [name,file] of Object.entries({compiler:'serial.wasm',linker:'wasm-ld.wasm',sysroot:'sysroot'})){
 const size=3*1024*1024
 const out='out/Rust/'+name+'-'
 if(!fs.existsSync(file+'.gz')||fs.statSync(file+'.gz').mtime<fs.statSync(file).mtime)fs.writeFileSync(file+'.gz',zlib.gzipSync(fs.readFileSync(file),{level:5}))
 const data=fs.readFileSync(file+'.gz')
 counts[name]=Math.ceil(data.length/size)
 for(let i=0;i<counts[name];i++)fs.writeFileSync(out+i+'.js','window.__knoxRustBytes="'+data.subarray(i*size,(i+1)*size).toString('base64')+'";\n')
}
const script=esbuild.buildSync({entryPoints:['worker.mjs'],bundle:true,minify:true,format:'iife',write:false,target:'safari16'}).outputFiles[0].text
fs.writeFileSync('out/rust-compiler.js',fs.readFileSync('rust-host.js','utf8').replace('__worker__',()=>JSON.stringify(script)).replace('__counts__',JSON.stringify(counts)))
fs.cpSync('node_modules/@wasm-oj/toolchain-rust/licenses','out/Rust/licenses',{recursive:true})
for(let file of ['LICENSE','THIRD_PARTY_NOTICES.md'])fs.copyFileSync('node_modules/@wasm-oj/toolchain-rust/'+file,'out/Rust/'+file)
fs.copyFileSync('node_modules/@bjorn3/browser_wasi_shim/LICENSE-MIT','out/Rust/licenses/browser_wasi_shim-MIT.txt')
fs.writeFileSync('out/Rust/NOTICE.txt','Knox integrates @wasm-oj/toolchain-rust 0.2.1 and @bjorn3/browser_wasi_shim 0.4.2. Modified rustc host copy for Knox. The four WebAssembly memory.atomic.wait32 sites are adapted for a single WebKit worker with cooperative JSPI scheduling. See the reproducible source bundle and enclosed licenses. Original projects https://github.com/wasm-oj/forge and https://github.com/bjorn3/browser_wasi_shim .\n')
console.log(counts)
