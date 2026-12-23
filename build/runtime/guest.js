import {WASI,File,OpenFile,ConsoleStdout,PreopenDirectory,Directory} from "@bjorn3/browser_wasi_shim"

const limit = 256 * 1024
const bytes = new Uint8Array(limit)
let used = 0
function write(chunk) {
  if (used + chunk.length > limit) throw Error("输出超过 256 KiB，已停止。")
  bytes.set(chunk,used)
  used += chunk.length
}
const decode = () => new TextDecoder().decode(bytes.subarray(0,used))

// Expose only new or changed small, flat UTF-8 files. Files below /tmp stay private.
function changes(root,files) {
  const generated = Object.create(null)
  const before = new Map(files)
  let remaining = limit
  for (const [name,file] of root) {
    if (!(file instanceof File) || file.data.length > remaining || !name || name.startsWith(".")
        || name.length > 240 || /[/\\:\x00-\x1f]/.test(name) || name === "__proto__") continue
    try {
      const text = new TextDecoder("utf-8",{fatal:true}).decode(file.data)
      if (text.includes("\0") || text === before.get(name)) continue
      generated[name] = text
      remaining -= file.data.length
      if (Object.keys(generated).length === 12) break
    } catch {}
  }
  return Object.keys(generated).length ? generated : undefined
}

self.onmessage = async ({data}) => {
  self.onmessage = null
  try {
    const enc = new TextEncoder()
    const root = new Map(data.files.map(([name,content])=>[name,new File(enc.encode(content))]))
    root.set("tmp",new Directory(new Map()))
    const out = new ConsoleStdout(write)
    const fds = [new OpenFile(new File(enc.encode(data.stdin))),out,out,new PreopenDirectory("/",root)]
    const wasi = new WASI(data.argv,[],fds,{debug:false})
    // WASI asks for bytes, including a trailing NUL for every argument.
    // browser_wasi_shim 0.4.2 counts UTF-16 code units in args_sizes_get.
    const argvBytes = data.argv.reduce((n,s)=>n + enc.encode(s).length + 1,0)
    wasi.wasiImport.args_sizes_get = (argc,size) => {
      const view = new DataView(wasi.inst.exports.memory.buffer)
      view.setUint32(argc,data.argv.length,true)
      view.setUint32(size,argvBytes,true)
      return 0
    }
    const module = await WebAssembly.compile(data.wasm)
    const app = await WebAssembly.instantiate(module,{wasi_snapshot_preview1:wasi.wasiImport})
    const status = wasi.start(app)
    if (status !== 0) throw Error("程序退出，状态码 " + status)
    self.postMessage({ok:true,output:decode(),generated:changes(root,data.files)})
  } catch(error) {
    const why = "Java 运行失败。" + String(error?.message || error).slice(0,2000)
    const output = used ? decode().slice(0,limit-why.length-1) + "\n" + why : why
    self.postMessage({ok:false,output})
  }
}
