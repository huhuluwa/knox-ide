'use strict'
// 四段按顺序连接就是一个可以独立运行的网页。示例与课程内的分步说明同源。
const steps=[
  ['准备画布','新建一个空文件，粘贴这段 HTML。给 canvas 设置宽高，浏览器才知道要开辟多大的画布。getContext 取得画笔。',`<!doctype html>
<meta charset="utf-8">
<title>我的第一张星图</title>
<style>
  body { margin: 0; background: #0b1120 }
  canvas { display: block; width: min(100%, 760px);
    margin: auto; touch-action: none }
</style>
<canvas id="sky" width="760" height="540"></canvas>
<script>
const canvas = document.getElementById('sky')
const ctx = canvas.getContext('2d')`],
  ['传入自己的坐标','接在上一步后面。这里用一圈点练习。换成你自己的作品时，把生成 points 的这几行替换成导出网页里的 const points 那一行。数组中的每一项都是一组 x、y、z。',`const points = []
for (let i = 0; i < 120; i++) {
  const t = 2 * Math.PI * i / 120
  points.push([Math.cos(t), Math.sin(t), 0])
}
let angle = 0`],
  ['从三维投影到屏幕','把每个点绕 y 轴转动，再按距离缩放。画布以左上角为原点，向下是正方向，所以屏幕上的 y 要用减法。试着把 170 改成 120。',`function draw() {
  ctx.clearRect(0, 0, 760, 540)
  ctx.fillStyle = '#79eaff'
  const c = Math.cos(angle), s = Math.sin(angle)
  for (const [x, y, z] of points) {
    const X = x * c + z * s
    const Z = z * c - x * s
    const k = 4 / (4 - Z)
    const u = 380 + 170 * X * k
    const v = 270 - 170 * y * k
    ctx.beginPath()
    ctx.arc(u, v, 2 * k, 0, 2 * Math.PI)
    ctx.fill()
  }
}
draw()`],
  ['加上拖动和复位','指针按下后，记住横坐标。每次移动用差值更新角度，再重画。把四段放进同一份 HTML，保存为 index.html 后双击打开。导出作品的说明里有完整代码。',`let lastX
canvas.onpointerdown = e => {
  canvas.setPointerCapture(e.pointerId)
  lastX = e.clientX
}
canvas.onpointermove = e => {
  if (!canvas.hasPointerCapture(e.pointerId)) return
  angle += (e.clientX - lastX) * 0.01
  lastX = e.clientX
  draw()
}
canvas.ondblclick = () => { angle = 0; draw() }
</script>`]
]
module.exports=steps
