import { gunzipSync } from "fflate"
// This script and the upstream TeaVM glue are concatenated only at build time.
// Source text and program arguments always arrive as data through postMessage.
async function unpack(record) {
  const raw = atob(record.base64)
  const bytes = new Uint8Array(raw.length)
  for (let i=0; i<raw.length; i++) bytes[i] = raw.charCodeAt(i)
  const output = gunzipSync(bytes)
  if (output.byteLength !== record.size) throw Error("Java 资源大小不符，请重新安装。")
  return output
}

self.onmessage = async ({data}) => {
  self.onmessage = null
  let step = "加载 Java 编译器"
  try {
    if (!self.WebAssembly)
      throw Error("当前系统缺少 WebAssembly ，请更新 iOS 或 iPadOS。")
    const compiler = await Se(await unpack(data.assets[0]))
    const sdk = await unpack(data.assets[1])
    const runtime = await unpack(data.assets[2])
    step = "Java 编译"
    const result = await Ce(compiler,data.request,{sdk,runtime})
    if (!result.success) {
      const err = result.stderr
      const note = /java\.util\.concurrent/.test(err)
        ? "此离线类库不包含完整的并发 API。虚拟线程请使用桌面 JDK 21。\n" : ""
      self.postMessage({ok:false,output:(note + err).slice(0,262144)})
      return
    }
    const wasm = result.wasm
    self.postMessage({ok:true,wasm},[wasm.buffer])
  } catch(error) {
    let reason = String(error?.message || error)
    if (step === "加载 Java 编译器" && error?.name === "CompileError")
      reason = "此系统未提供编译器所需的 WebAssembly GC 等特性，请更新系统后重试。\n" + reason
    if (/did not emit its named class/.test(reason))
      reason = "请将源文件名与包含 public static void main(String[] args) 的类名对应。"
    self.postMessage({ok:false,output:(step + "失败。\n" + reason).slice(0,262144)})
  }
}
