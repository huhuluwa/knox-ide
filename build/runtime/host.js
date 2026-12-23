// Source files are never interpolated into executable JavaScript.
// Keep the compile and execution heaps separate. Drop the toolchain before
// starting the guest, which receives only in-memory WASI descriptors.
const limit = 256 * 1024
const failure = err => ({ok:false,output:String(err?.message || err).slice(0,limit)})
function invoke(code,payload,ms,timeout,transfer=[]) {
  return new Promise(resolve=>{
    let url,worker,timer,done=false
    function finish(result) {
      if (done) return
      done = true
      clearTimeout(timer)
      worker?.terminate()
      if (url) URL.revokeObjectURL(url)
      resolve(result)
    }
    try {
      url = URL.createObjectURL(new Blob([code],{type:"text/javascript"}))
      worker = new Worker(url)
      worker.onerror = e => { e.preventDefault(); finish(failure(e.message || "Java 工作线程启动失败。")) }
      worker.onmessageerror = () => finish(failure("Java 工作线程通信失败。"))
      worker.onmessage = ({data}) => finish(data)
      timer = setTimeout(()=>finish(failure(timeout)),ms)
      worker.postMessage(payload,transfer)
    } catch(err) { finish(failure(err)) }
  })
}

const plainName = name => name && name !== "__proto__" && name !== "tmp" &&
  name.length <= 240 && !/^[.]|[/\\:\x00-\x1f]/.test(name)

// Knox course tabs have descriptive filenames while their entry is class Main.
// Only adjust the virtual filename. javac receives the original source intact.
function chooseName(name,source) {
  const stem = name.slice(0,-5)
  const tokens = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|"""[\s\S]*?"""|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g," ")
  const types = Array.from(tokens.matchAll(/\b(?:class|record|enum|interface)\s+([\p{ID_Start}_$][\p{ID_Continue}$]*)/gu),m=>m[1])
  if (types.includes(stem)) return stem + ".java"
  if (types.includes("Main")) return "Main.java"
  return (types[0] || stem) + ".java"
}

let running = false
async function run(path,source,options={}) {
  if (running) return failure("已有 Java 程序在运行，请等它结束。")
  running = true
  try {
    const filename = String(path).split("/").pop()
    if (!plainName(filename) || !/\.java$/i.test(filename)) return failure("请选择 .java 源文件。")
    const stdin = String(options.stdin ?? "")
    const argv = ["java",...(options.argv || []).map(String)]
    if (argv.some(arg=>/[^\x01-\x7f]/.test(arg)))
      return failure("Java 命令行参数暂时只支持 ASCII 字符，中文请通过标准输入传入。")
    const files = Object.entries(options.files || {}).filter(([name,v])=>plainName(name)&&typeof v==="string")
    if (typeof source !== "string" || source.length > 1024*1024 || stdin.length > limit ||
        argv.length > 128 || argv.join("").length > limit || files.length>128 ||
        files.reduce((sum,[,v])=>sum+v.length,0)>2*1024*1024) return failure("源文件、参数或输入过大。")
    const entry = chooseName(filename,source)
    const sources = [{path:entry,content:source}]
    for (const [path,content] of files) {
      if (path.endsWith(".java") && path !== entry && path !== filename) sources.push({path,content})
    }
    const request = {entry,files:sources,optimization:"debug"}
    const result = await invoke(compilerCode,{request,assets},90000,"Java 编译超过 90 秒，已停止。")
    if (!result.ok) return failure(result.output)
    const wasm = result.wasm
    return await invoke(guestCode,{wasm,argv,stdin,files},5000,
      "Java 运行超过 5 秒，已停止。请检查循环或输入。",[wasm.buffer])
  } catch(err) { return failure(err) }
  finally { running = false }
}

window.KnoxJava = Object.freeze({run})
