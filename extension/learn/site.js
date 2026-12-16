'use strict'
const fs=require('node:fs'),path=require('node:path')
const particles=require('./particles')
const steps=require('./web')
const {languages}=require('./lessons')
const {styleOf}=require('./run')
const works={ring:['01','ORBITAL KNOT','#85eaff'],wave:['02','TIDAL LATTICE','#61efcc'],sphere:['03','STARDUST','#bcadff'],free:['04','CONSTELLATION','#ffb489']}
function theme(lesson,drafts){
  const [number,label,accent]=works[lesson.shape]||works.ring
  return {number,label,title:lesson.project||'星轨结',color:accent,speed:0.18,
    ...styleOf('html',drafts.html||''),...styleOf('css',drafts.css||''),...styleOf('js',drafts.js||'')}
}
function website(lesson,points,drafts={}){
  const {number,label,title,color,speed}=theme(lesson,drafts)
  const positions=JSON.stringify(points.map(p=>p.map(x=>+x.toFixed(7))))
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'">
<title>${title} · ${label}</title>
<style>
:root { --accent: ${color}; color-scheme: dark }
* { box-sizing: border-box }
body { margin:0; background:#070a14; color:#f2f6ff; font:14px system-ui,sans-serif; overflow:hidden }
main { position:relative; width:100vw; height:100dvh; isolation:isolate; background:radial-gradient(ellipse at center,color-mix(in srgb,var(--accent) 8%,#080b17),transparent 68%),linear-gradient(115deg,#0b1120,#080a14 58%,#111026) }
main::before { content:''; position:absolute; inset:0; background-image:radial-gradient(#c3d3ff33 .7px,transparent .8px); background-size:26px 26px; mask-image:linear-gradient(115deg,black,transparent 40%,transparent 65%,black); pointer-events:none }
canvas { position:absolute; inset:0; width:100%; height:100%; cursor:grab; touch-action:none }
canvas:active { cursor:grabbing }
canvas:focus-visible { outline:2px solid var(--accent); outline-offset:-3px }
header,footer { position:absolute; left:5vw; right:5vw; display:flex; justify-content:space-between; gap:18px; pointer-events:none }
header { top:6vh; align-items:baseline }
footer { bottom:5vh; align-items:center }
h1 { font-weight:550; font-size:clamp(23px,3.1vw,52px); letter-spacing:.04em; margin:10px 0; max-width:60vw; overflow-wrap:anywhere }
small { font:12px ui-monospace,monospace; letter-spacing:.17em; color:var(--accent) }
small b { padding-right:14px; margin-right:12px; border-right:1px solid #55637b }
p { color:#afbbd2; margin:0; letter-spacing:.06em; line-height:1.7 }
nav { display:flex; align-items:center; gap:6px; background:#0a1021b8; border:1px solid #ffffff24; border-radius:30px; padding:5px; pointer-events:auto }
button { padding:0 15px; height:38px; min-width:38px; font:inherit; color:inherit; background:transparent; border:0; border-radius:21px; cursor:pointer }
button:is(:hover,:focus-visible) { background:#ffffff18; color:var(--accent) }
#pause { color:#0a1122; background:var(--accent); font-weight:600 }
@media(max-width:650px),(max-height:490px) {
  header { top:4vh } footer { bottom:4vh; flex-direction:column; gap:10px } p { font-size:11px }
  h1 { font-size:23px; margin:4px 0; max-width:76vw } small { font-size:10px; letter-spacing:.1em }
  header p { display:none } button { padding:0 12px }
}
</style>
</head>
<body>
<main>
  <canvas id="sky" tabindex="0" aria-label="拖动旋转，滚轮缩放。也可用方向键、加减键和 0。"></canvas>
  <header>
    <div><small><b>${number}</b>${label}</small><h1>${title}</h1></div>
    <p>${points.length.toLocaleString('en-US')} POINTS</p>
  </header>
  <footer>
    <p>拖动旋转　滚轮缩放　双击复位</p>
    <nav aria-label="画面控制">
      <button id="pause">暂停</button>
      <button id="out" aria-label="缩小">−</button><button id="in" aria-label="放大">＋</button>
      <button id="reset">复位</button>
    </nav>
  </footer>
</main>
<script>
'use strict'
// 1. 用你的程序生成坐标。修改模型时，把下一行的数组换成新的坐标。
const points = ${positions}

// 2. 每一帧把三维坐标投影到画布。
${particles.toString()}

// 3. 连接页面与交互。试着改变 speed 或 --accent。
const canvas = document.getElementById('sky')
const speed = ${speed};
const color = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()
const view = particles(canvas, points, '${lesson.shape}', {color, speed})
const reset = view.reset
canvas.addEventListener('dblclick', reset);
const pause = document.getElementById('pause')
pause.textContent = view.paused ? '播放' : '暂停'
pause.onclick = () => { pause.textContent = view.toggle() ? '播放' : '暂停' }
document.getElementById('reset').onclick = reset
document.getElementById('in').onclick = () => view.scale(1.2)
document.getElementById('out').onclick = () => view.scale(1 / 1.2)
</script>
</body>
</html>`
}
function copyBay(parent,route,source){
  const root=path.join(__dirname,'bay')
  if(route)require('./bay/route').workshop(route)
  const dir=fs.mkdtempSync(path.join(parent,route?'我的海湾-':'逐风海湾-'))
  for(const file of fs.readdirSync(root)){
    if(route&&file==='challenge.js')continue
    fs.copyFileSync(path.join(root,file),path.join(dir,file),fs.constants.COPYFILE_EXCL)
  }
  if(route){
    fs.writeFileSync(path.join(dir,'challenge.js'),'const MyBay = '+JSON.stringify(route)+'\n',{flag:'wx'})
    if(source)fs.writeFileSync(path.join(dir,'main.rs'),source,{flag:'wx'})
  }
  return dir
}
function miniProject(parent,lesson,code,table){
  if(!lesson.app||table!==lesson.tests[0].expected)throw Error('请先运行并通过小应用。')
  const dir=fs.mkdtempSync(path.join(parent,lesson.app+'-'))
  const css=fs.readFileSync(path.join(__dirname,'mini.css'),'utf8')
  const html=`<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'">
<title>${lesson.app} · Rust</title>
<style>
${css}
*{box-sizing:border-box}
body{margin:0;background:linear-gradient(145deg,#091526,#183255);color:#fff;min-height:100dvh;font:16px/1.6 system-ui;display:grid;place-items:center;padding:20px}
main{width:min(680px,100%);min-width:0}
h1{margin:8px 0 20px;letter-spacing:.04em}
small{letter-spacing:.18em;color:#61dbcb}
p{color:#c0d4ee;font-size:14px}
.mini{border:1px solid #ffffff38;border-radius:20px;box-shadow:0 20px 60px #02091966;padding:clamp(15px,4vw,36px)}
</style></head><body>
<main><small>RUST　/　海湾实验室</small><h1>${lesson.app}</h1>
<section class="mini"></section>
<p>${lesson.why}</p><p>${lesson.compare?'实线取自 main.rs 的输出，虚线保留下落加速度 21。拖到 883 毫秒，看看两条线相差多高。':'拖动滑块查看数据。每个刻度都取自本项目 main.rs 的输出。'}</p></main>
<script>${require('./mini').toString()}
miniApp(document.querySelector('.mini'),${JSON.stringify(lesson.id)},${JSON.stringify(table)},${JSON.stringify(lesson.compare||null)})
</script></body></html>`
  const n=lesson.tests[0].n
  const guide='# '+lesson.app+'\n\n打开 [index.html](index.html) 拖动滑块。源程序是 [main.rs](main.rs)。\n\n'+
    '在这个目录执行 `rustc --edition=2021 main.rs`，再执行 `./main'+(n===undefined?'':' '+n)+'`，即可得到这次运行的数据。Windows 下执行 main.exe。\n\n'+
    (lesson.checkpoint?lesson.checkpoint+'\n\n':'')+'网页使用导出时的输出快照。回砺石修改代码后运行并重新导出，即可生成新版本。\n'
  for(const [name,value] of [['index.html',html],['main.rs',code+(lesson.entry||'')],['说明.md',guide]])
    fs.writeFileSync(path.join(dir,name),value,{flag:'wx'})
  return dir
}
function saveProject(parent,{lang,lesson,code,points,drafts,table,route}){
  if(lesson.app)return miniProject(parent,lesson,code,table)
  if(lesson.final&&route)return copyBay(parent,route,code)
  if(!lesson.project||!points?.length)throw Error('请先运行并通过作品课。')
  const {file,name}=languages[lang]
  const dir=fs.mkdtempSync(path.join(parent,lesson.project+'-'))
  const n=lesson.tests[0].n
  const cmds={c:'cc -std=c17 main.c -lm -o main && ./main ',python:'python3 main.py ',rust:'rustc --edition=2021 main.rs && ./main '}
  const fence='```'
  const guide=`# ${lesson.project}

用浏览器打开 [index.html](index.html)。这个文件包含绘图、颜色、坐标与交互，复制它就能在另一台电脑离线打开。

## 从 ${name} 到画布

1. 在砺石里打开本文件夹。${file} 是这次生成 ${points.length} 个点的源代码，运行参数为 ${n}。在 Mac 的终端中可用下方命令复现。只运行你自己检查过的代码。
2. 程序每行输出 x y z。网页把这些行存进 points 数组。用文本编辑器搜索 const points，观察每一组 [x, y, z]。
3. 在 draw 中找到 x1、y1 和 k，观察空间旋转和透视投影。把 speed 改成 0.45，或在 :root 改 --accent，保存并刷新。
4. 想换点阵，在教程里修改生成程序、运行并重新导出。也可以将新的坐标行整理成 [[x,y,z],…] 替换数组。单独修改 ${file} 不会自动更新网页。

    ${cmds[lang]}${n}

## 再做一次

${lesson.hint} 试试把作品放进个人主页，或修改指针靠近时的推力。

## 从空文件写一个可拖动的画布

把下面的代码另存为 practice.html 并用浏览器打开。读懂后，把生成圆环的循环换成 index.html 中的 const points 数组，再加上自己的颜色与按钮。

${fence}html
${steps.map(step=>step[2]).join('\n\n')}
${fence}
`
  fs.writeFileSync(path.join(dir,'index.html'),website(lesson,points,drafts),{flag:'wx'})
  fs.writeFileSync(path.join(dir,file),code,{flag:'wx'})
  fs.writeFileSync(path.join(dir,'说明.md'),guide,{flag:'wx'})
  return dir
}
module.exports={theme,website,saveProject,copyBay}
