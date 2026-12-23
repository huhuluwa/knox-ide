import { readFileSync as read,writeFileSync as write,mkdirSync } from "node:fs"
import { resolve,join,dirname } from "node:path"
import { fileURLToPath } from "node:url"
import { createHash } from "node:crypto"
import { gzipSync } from "node:zlib"
import { build } from "esbuild"

const dest = resolve(process.argv[2] || ".")
process.chdir(dirname(fileURLToPath(import.meta.url)))
mkdirSync(dest,{recursive:true})
const browser = "node_modules/@wasm-oj/browser/"
const toolkit = "node_modules/@wasm-oj/toolchain-java/"
const wasi = "node_modules/@bjorn3/browser_wasi_shim/"
const text = file=>read(file,"utf8")
function checked(file,expected) {
  const bytes = read(file)
  if (createHash("sha256").update(bytes).digest("hex") !== expected)
    throw Error("Unexpected Java toolchain file: " + file)
  return bytes
}
const upstream = checked(browser+"dist/assets/java-stage.worker-COWR2SIP.js",
  "e24e88de34b96a39b39c71f5dc1bf06a8763bae9f6a4e7e387a1d0212116ad5e").toString()
// Extract only TeaVM's static Java bindings and compiler wrapper.
// No SDK network loader, Wasmer, server host, or unrelated runtimes.
const start = upstream.indexOf("let ce=")
const stop = upstream.indexOf("Object.freeze({files:256",start)
if (start<0 || stop<start || !upstream.slice(start,stop).includes("async function Ce("))
  throw Error("Java compiler glue changed")
const boot = (await build({entryPoints:["compiler.js"],bundle:true,write:false,
  format:"iife",platform:"browser",target:"safari16",minify:true})).outputFiles[0].text
const compilerCode = upstream.slice(start,stop) + "\n" + boot
const guestCode = (await build({entryPoints:["guest.js"],bundle:true,write:false,
  format:"iife",platform:"browser",target:"safari16",minify:true})).outputFiles[0].text
const entries = [
  ["compiler.wasm","8c37bce1c6fceeaffeffe93e10834309b67c8b6fb58c6f8a24547afe8be67f5d"],
  ["compile-classlib.bin","738a82b7d7e7ff8d98b07bb076785da7035847a166afb8446fd150c4efce6103"],
  ["runtime-classlib.bin","0ed234b66cdde19cb29e6c2865a3636d792d3cf72f102e73a7b3fdede80b79e6"]
]
const assets = entries.map(([name,hash])=>{
  const data = checked(toolkit+"assets/java-teavm-0.13.1."+name,hash)
  return {size:data.length,base64:gzipSync(data,{level:6}).toString("base64")}
})
const header = "/* Knox Java. Bundled TeaVM, OpenJDK, Android libcore, WASM-OJ fflate and browser_wasi_shim. See Java-LICENSES.txt. */\n"
const js = header + '(()=>{\n"use strict";\n' +
  "const compilerCode=" + JSON.stringify(compilerCode) + ";\n" +
  "const guestCode=" + JSON.stringify(guestCode) + ";\n" +
  "const assets=" + JSON.stringify(assets) + ";\n" + text("host.js") + "\n})();\n"
write(join(dest,"java-compiler.js"),js)
const notices = text(toolkit+"THIRD_PARTY_NOTICES.md")
const excerpt = notices.slice(notices.indexOf("### Java compiler toolchain"),notices.indexOf("### QuickJS-ng"))
if (!excerpt.includes("TeaVM Java compiler source")) throw Error("Java license notice not found")
const license = [
  "Knox Java offline compiler\n\nJavaScript glue extracted from @wasm-oj/browser 0.2.7.\n" +
  "Unmodified Java assets from @wasm-oj/toolchain-java 0.2.1.\n" +
  "https://github.com/wasm-oj/forge/tree/main/tools/java-client\n" +
  "https://github.com/konsoletyper/teavm/tree/b3a245b7d9034ff35cdfab2def057a3d4f256efb\n" +
  "https://android.googlesource.com/platform/libcore/+/de876a01b29230b877c9f408348c38a90ee724a5/\n" +
  "https://github.com/openjdk/jdk21u\n",
  text(browser+"LICENSE"),excerpt,
  ...["Apache-2.0.txt","openjdk-21-GPL-2.0-with-Classpath-exception.txt",
    "android-libcore-GPL-2.0-with-Classpath-exception.txt"].map(file=>file+"\n\n"+text(toolkit+"licenses/"+file)),
  "fflate 0.8.3\nhttps://github.com/101arrowz/fflate\n"+text("node_modules/fflate/LICENSE"),
  "@bjorn3/browser_wasi_shim 0.4.2\nhttps://github.com/bjorn3/browser_wasi_shim\n"+text(wasi+"LICENSE-MIT")
].join("\n\n")
write(join(dest,"Java-LICENSES.txt"),license)
console.log("Java offline build:",dest,Buffer.byteLength(js),"bytes")
