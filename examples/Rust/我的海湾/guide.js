'use strict'
const lessons=[
  ['第一次看见海','Scene 收纳物体，PerspectiveCamera 决定从哪里看，WebGLRenderer 把结果画出来。这里的 block 函数先创建长方体几何和材质，再把网格放进场景。海面是一块很扁的长方体。','将海面色值 0x04aac3 换成 0x1264be。0x 表示后面是十六进制数，每两位依次控制红、绿、蓝。'],
  ['用循环铺栈道','世界坐标的正 y 方向是上方，这段路朝负 z 方向伸展。循环每次把下一块板向前挪一米。i % 2 交替取 0 和非零值，问号和冒号会据此选一种颜色。','试着把板长从 0.97 改为 0.85，观察板间空隙。'],
  ['把信使和滑板放在一起','给 block 的最后一个参数传入 rider，就会把零件装进同一个组。移动组的位置，帽子、身体和板会一起变化。每帧都要调用 hover 才能让它浮动。','把振幅从 0.06 改为 0.15，观察悬浮效果。'],
  ['向前走，再加上转向','dt 是相邻两帧的秒数。steer 只取 −1、0、1 三种值。根据时间计算位移，限制横向位置在道路范围内，再让相机跟着玩家走。','点击开始，用方向键或 A D 横移。把向前速度 7 改为 10，预估完赛要几秒。'],
  ['收集第一颗星','建立星星数组，保存每颗星的网格。计算它到玩家的水平距离，进入范围后将这颗星隐藏。下一帧用 visible 防止重复加分。','试着把判定半径改成 1.5 米。注意代码里比较的是平方，所以右边要写 1.5 * 1.5。'],
  ['挂上终点牌，连起游戏循环','最后一段定义 draw。自己新建的网页还需要监听按键、计算帧间隔和调用 draw，下面已附上这部分。保存 my.js 后打开「我的游戏.html」。示例目录里的 starter.js 还额外处理了手机按键、画面缩放和重开。','目标是拿到全部 9 颗星。试着用自己的排列和配色做第二条路线。复制版本后再改完整赛道，保留原来的练习。']
]
const $=id=>document.getElementById(id)
$('template').textContent=`<!doctype html>
<html lang="zh-CN">
<meta charset="utf-8">
<title>我的第一条栈道</title>
<body style="margin:0; overflow:hidden">
<canvas id="mini"></canvas>
<output id="score" style="position:absolute;top:16px;left:20px"></output>
<script src="three.min.js"></script>
<script src="my.js"></script>
</body>
</html>`
const start=`const step = 6
const canvas = document.getElementById('mini')
const renderer = new THREE.WebGLRenderer({canvas, antialias: true})
renderer.setSize(innerWidth, innerHeight)
`
const loop=`
const keys = new Set()
addEventListener('keydown', e => keys.add(e.code))
addEventListener('keyup', e => keys.delete(e.code))
addEventListener('blur', () => keys.clear())
let before = performance.now()
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - before) / 1000))
  before = now
  const right = keys.has('ArrowRight') || keys.has('KeyD')
  const left = keys.has('ArrowLeft') || keys.has('KeyA')
  const status = draw(dt, Number(right) - Number(left))
  document.getElementById('score').textContent = status
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)`
const code=makeDemo.toString().split('  return { scene, camera, draw }')[0]
  .split(/  \/\/ 0[1-6]\n/).slice(1).map(s=>s.replace(/^  /gm,'').trim())
code[0]=start+code[0].replace('58, 1,','58, innerWidth / innerHeight,')
code[5]+=loop
let step=1
const menu=document.querySelector('nav')
for(const [i,[title]] of lessons.entries()){
  const btn=document.createElement('button')
  btn.textContent=i+1;btn.title=title
  btn.onclick=()=>select(i+1)
  menu.append(btn)
}
const select=startDemo(1,i=>{
  step=i
  const [title,explain,challenge]=lessons[step-1]
  $('stepTitle').textContent=title;$('explain').textContent=explain
  $('example').textContent=code[step-1]
  $('challenge').textContent=challenge
  $('progress').textContent=step+' / 6'
  Array.from(menu.children).forEach((b,n)=>b.setAttribute('aria-current',n===step-1?'step':'false'))
  $('before').disabled=step===1
  $('after').textContent=step===6?'从头再看':'下一步 →'
})
function change(i){
  select(i)
  $('stepTitle').scrollIntoView({block:'start'})
}
$('before').onclick=()=>change(step-1)
$('after').onclick=()=>change(step===6?1:step+1)
if(typeof acquireVsCodeApi==='function'){
  const api=acquireVsCodeApi()
  $('returnGame').onclick=e=>{e.preventDefault();api.postMessage({act:'back'})}
}
