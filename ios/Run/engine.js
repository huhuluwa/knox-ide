// The editor never evaluates user source. A unique-origin frame creates and
// tears down an isolated worker for each JS / MicroPython program.
const limit = 256 * 1024
const timeout = 4000
const message = err => String(err?.message ?? err)
const failure = err => ({ok:false, output: message(err).slice(0,limit)})
const policy = "default-src 'none'; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'; frame-src 'none'"
const header = extra => '<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="' + policy + '; ' + extra + '">'
const basename = path => path.split('/').pop()
const plainName = name => name && name !== '__proto__' && name.length <= 240 && !/^[.]|[/\\:\u0000-\u001F]/.test(name)

// This function runs only in the opaque frame. User code never runs here.
function broker() {
  addEventListener('message', function start(e) {
    if (e.source !== parent || e.ports.length !== 1) return
    removeEventListener('message',start)
    const port = e.ports[0]
    let url, worker, deadline, ready = false
    function close(result) {
      clearTimeout(deadline)
      worker?.terminate()
      if (url) URL.revokeObjectURL(url)
      port.postMessage(result)
      port.close()
    }
    try {
      url = URL.createObjectURL(new Blob([e.data], {type:'text/javascript'}))
      worker = new Worker(url)
      worker.onerror = event => {
        event.preventDefault()
        close({ok:false,output:event.message || '程序解析失败，请检查语法。'})
      }
      worker.onmessage = ({data}) => {
        if (!ready && data === 'ready') {
          ready = true
          port.postMessage('ready')
          port.onmessage = () => {
            port.onmessage = null
            deadline = setTimeout(() => close({ok:false,output:'运行超过 4 秒，已停止。请检查循环或输入。'}),4000)
            worker.postMessage('start')
          }
          return
        }
        if (typeof data?.ok === 'boolean' && typeof data.output === 'string') close(data)
      }
    } catch(err) { close({ok:false, output:String(err)}) }
  })
}

function isolate(code, prewarmPython = false) {
  // A Worker may stall during startup, particularly after many WebKit frames
  // are created in succession. Never retry a program once it has started.
  const task = prewarmPython ? code : "self.onmessage=()=>{self.onmessage=null;\n" + code + "\n};postMessage('ready')"
  return new Promise(resolve => {
    function attempt(retry) {
      const frame = document.createElement('iframe')
      const {port1,port2} = new MessageChannel()
      let active = true
      let started = false
      function dispose() {
        active = false
        clearTimeout(timer)
        frame.onload = frame.onerror = null
        frame.remove()
        port1.close()
      }
      function done(result) {
        if (!active) return
        dispose()
        resolve(result)
      }
      const bootFailed = () => {
        if (!active || started) return
        dispose()
        if (retry) attempt(false)
        else resolve(failure('无法启动离线运行环境，请稍后重试。'))
      }
      let timer = setTimeout(bootFailed, prewarmPython ? 7000 : 3000)
      port1.onmessage = ({data}) => {
        if (!active) return
        if (!started && data === 'ready') {
          started = true
          clearTimeout(timer)
          timer = setTimeout(() => done(failure('运行超过 4 秒，已停止。请检查循环或输入。')), timeout + 150)
          port1.postMessage('start')
          return
        }
        // Treat all worker messages as untrusted, even in the success path.
        if (typeof data?.output !== 'string' || data.output.length > limit) return done(failure('输出过长，已停止。'))
        const result = {ok:data.ok,output:data.output}
        const entries = Object.entries(data.generated || {}).filter(([name, value]) =>
          plainName(name) && typeof value === 'string' && value.length <= limit && !value.includes('\0'))
        if (result.ok && entries.length && entries.length <= 12 &&
            entries.reduce((sum,[,text]) => sum + text.length,0) <= limit) result.generated = Object.fromEntries(entries)
        done(result)
      }
      frame.hidden = true
      frame.setAttribute('sandbox','allow-scripts')
      frame.srcdoc = header("script-src 'unsafe-inline' 'wasm-unsafe-eval'; worker-src blob:; child-src blob:") +
        '<script>(' + broker.toString() + ')()</script>'
      frame.onload = () => {
        frame.onload = null
        try { frame.contentWindow.postMessage(task,'*',[port2]) } catch(err) { done(failure(err)) }
      }
      frame.onerror = bootFailed
      document.body.append(frame)
    }
    attempt(true)
  })
}

function workerPrelude() {
  let output = ''
  const send = postMessage.bind(self)
  function write(text) {
    if (output.length + text.length > 256 * 1024) {
      send({ok:false,output:'输出超过上限，已停止。请减少打印次数。'})
      throw Error('输出过长')
    }
    output += text
  }
  function finish(generated) { send({ok:true,output,generated}) }
  function fail(err) {
    const name = err?.name && err.name !== 'PythonError' ? err.name + ': ' : ''
    send({ok:false,output:(output + name + (err?.message || String(err))).slice(0,256 * 1024)})
  }
  self.onunhandledrejection = e => { e.preventDefault(); fail(e.reason) }
  return {write,finish,fail}
}

async function javascriptProgram(program, stdin) {
  const {write,finish,fail} = workerPrelude()
  const text = x => { if (x instanceof Error) return String(x)
    if (x && typeof x === 'object') try { return JSON.stringify(x) } catch {}
    return String(x)
  }
  const log = (...args) => write(args.map(text).join(' ') + '\n')
  const lines = stdin ? stdin.split(/\r?\n/) : []
  self.prompt = () => lines.shift() ?? null
  self.print = log
  for (const method of ['info','warn','log','debug','error','dir','table']) console[method] = log
  try {
    await program()
    // Capture microtasks and zero-delay timers before ending the run.
    setTimeout(() => finish(), 0)
  } catch(err) { fail(err) }
}

async function pythonProgram(source, argv, stdin, files, binary) {
  const {write,finish,fail} = workerPrelude()
  const bytes = []
  const flush = () => {
    if (!bytes.length) return
    write(new TextDecoder().decode(new Uint8Array(bytes)))
    bytes.length = 0
  }
  function put(byte) {
    bytes.push(byte[0])
    if (byte[0] === 10 || bytes.length > 1024 * 1024) flush()
  }
  try {
    const wasm = await WebAssembly.compile(Uint8Array.from(atob(binary), c => c.charCodeAt(0)))
    const mp = await loadMicroPython({
      heapsize: 4 * 1024 * 1024,
      linebuffer: false, stdout:put, stderr:put,
      instantiateWasm(imports, receive) { receive(new WebAssembly.Instance(wasm, imports)) }
    })
    const fs = mp.FS
    fs.mkdir('/work')
    fs.chdir('/work')
    for (const [name,value] of files) fs.writeFile(name, value)
    mp.runPython("import sys\nsys.argv[:] = " + JSON.stringify(argv) +
      "\n_knox_input = iter(" + JSON.stringify(stdin ? stdin.replace(/\r\n/g,'\n').replace(/\n$/,'').split('\n') : []) +
      ")\ndef input(prompt=''):\n print(prompt,end='')\n try: return next(_knox_input)\n except StopIteration: raise EOFError('No input left')\n")
    // Initialization may compile WebAssembly on a cold device. Give the
    // program its full execution budget only after the interpreter is ready.
    await new Promise(resolve => {
      self.onmessage = () => { self.onmessage = null; resolve() }
      self.postMessage('ready')
    })
    mp.runPython(source)
    flush()
    const generated = Object.create(null)
    let size = 0
    for (const name of fs.readdir('/work')) {
      if (name.startsWith('.') || Object.keys(generated).length >= 12) continue
      const path = '/work/' + name
      const st = fs.lstat(path)
      if (!fs.isFile(st.mode) || st.size + size > 256 * 1024) continue
      let value
      try { value = new TextDecoder('utf-8',{fatal:true}).decode(fs.readFile(path)) } catch { continue }
      if (value.includes('\0') || files.some(([k,v]) => k === name && value === v)) continue
      generated[name] = value
      size += st.size
    }
    finish(generated)
  } catch(err) { flush(); fail(err) }
}

function preview(filename, source, files) {
  const entries = new Map(files)
  const template = document.createElement('template')
  const css = /\.css$/i.test(filename)
  const documentSource = css ? entries.get('index.html') : source
  template.innerHTML = documentSource || (css ? '<main><h1>Knox IDE</h1><p>CSS 样式预览</p><button>示例按钮</button></main>' : '')
  const root = template.content
  const lookup = path => path.replace(/^\.\//,'').split(/[?#]/,1)[0]
  const style = text => {
    const tag = document.createElement('style')
    tag.textContent = text.replace(/<\/style/gi,'<\\/style')
    return tag
  }
  root.querySelectorAll('base,meta[http-equiv],iframe,frame,object,embed').forEach(el => el.remove())
  for (const el of root.querySelectorAll('link')) {
    const name = lookup(el.getAttribute('href') || '')
    if (el.rel === 'stylesheet' && /\.css$/i.test(name) && entries.has(name)) el.replaceWith(style(entries.get(name)))
    else el.remove()
  }
  if (css) root.append(style(source))
  for (const el of root.querySelectorAll('script[src]')) {
    const name = lookup(el.getAttribute('src'))
    if (!/\.[cm]?js$/i.test(name) || !entries.has(name)) { el.remove(); continue }
    el.removeAttribute('src')
    el.textContent = entries.get(name).replace(/<\/script/gi,'<\\/script')
  }
  for (const el of root.querySelectorAll('img[src]')) {
    const name = lookup(el.getAttribute('src'))
    if (/\.svg$/i.test(name) && entries.has(name)) el.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(entries.get(name))
    else if (name === 'stars.svg' && /^knox-html-/.test(filename) && window.KnoxCourses?.stars) el.src = window.KnoxCourses.stars
  }
  for (const el of root.querySelectorAll('a[href],area[href]')) {
    if (!el.getAttribute('href').startsWith('#')) el.removeAttribute('href')
  }
  const blockNavigation = '<script>for (const key of ["RTCPeerConnection","webkitRTCPeerConnection","open"]) Object.defineProperty(window,key,{value:undefined});addEventListener("submit",e=>e.preventDefault(),true)</script>'
  const html = header("script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; media-src data:; worker-src 'none'") +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<style>html{background:white}body{overflow-wrap:anywhere}img{max-width:100%}</style>' +
    blockNavigation + template.innerHTML
  return {ok:true, output:'已生成离线预览。',html}
}

async function run(path, source, options = {}) {
  try {
    const filename = basename(String(path))
    const stdin = String(options.stdin ?? '')
    const argv = [filename,...(options.argv || []).map(String)]
    const files = Object.entries(options.files || {}).filter(([name,value]) => plainName(name) && typeof value === 'string')
    if (typeof source !== 'string' || source.length > 1024 * 1024 || stdin.length > limit ||
        files.reduce((n,[,v])=>n+v.length,0) > 2*1024*1024) return failure('代码、输入或资源过大，无法运行。')
    if (/\.(html?|css)$/i.test(filename)) return preview(filename,source,files)
    if (/\.(?:[mc]?js)$/i.test(filename)) {
      const program = '(async function(){\n' + source.replace(/^#![^\n]*/,'') + '\n})'
      return isolate(workerPrelude + '\n(' + javascriptProgram + ')(' + program + ',' + JSON.stringify(stdin) + ')')
    }
    if (/\.py$/i.test(filename)) {
      return isolate('(async function(){\n' + mpCode + '\n' + workerPrelude + '\n(' + pythonProgram + ')(...' +
        JSON.stringify([source,argv,stdin,files,mpBytes]) + ')\n})()', true)
    }
    return failure('此文件可编辑保存。离线运行支持 JavaScript、MicroPython、HTML 和 CSS。')
  } catch(err) { return failure(err) }
}
window.KnoxRun = Object.freeze({run})
