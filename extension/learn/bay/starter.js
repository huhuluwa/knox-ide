'use strict'
// 「搭建指南」和「第一条栈道」调用同一个函数。每段注释就是一道可动手的工序。
function makeDemo(renderer, step=6){
  // 01
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x83d6ff)
  const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 180)
  camera.position.set(0, 4, 7)
  camera.lookAt(0, 0, -5)
  const lamp = new THREE.HemisphereLight(0xfffafa, 0x9cbbd3, 2.4)
  scene.add(lamp)
  const sun = new THREE.DirectionalLight(0xffefbe, 1.7)
  sun.position.set(-7, 12, 5)
  scene.add(sun)
  function block(x, y, z, w, h, d, color, parent=scene) {
    const geo = new THREE.BoxGeometry(w, h, d)
    const mat = new THREE.MeshLambertMaterial({ color })
    const box = new THREE.Mesh(geo, mat)
    box.position.set(x, y, z)
    parent.add(box)
    return box
  }
  block(0, -1.6, -45, 160, 0.2, 160, 0x04aac3)
  // 02
  const length = 75
  if (step >= 2) {
    for (let i = -5; i < length; i++) {
      const color = i % 2 ? 0xf2b26b : 0xffce8a
      block(0, -0.12, -i, 7, 0.24, 0.97, color)
    }
    for (const x of [-3.5, 3.5]) {
      block(x, 0, -35, 0.2, 0.47, 80, 0xff6a32)
    }
  }
  // 03
  const rider = new THREE.Group()
  if (step >= 3) {
    block(0, 0, 0, 0.96, 0.16, 1.72, 0x083869, rider)
    block(0, 0.48, 0, 0.63, 0.88, 0.5, 0xffa32b, rider)
    block(0, 1.14, 0, 0.8, 0.7, 0.73, 0x006676, rider)
    block(0, 1.17, 0.38, 0.8, 0.12, 0.08, 0xffefc2, rider)
    scene.add(rider)
  }
  let t = 0
  function hover(dt) {
    t += dt
    rider.position.y = 0.4 + Math.sin(t * 4) * 0.06
  }
  // 04
  let s = 0
  function move(dt, steer) {
    if (step < 4) return
    s = Math.min(length, s + 7 * dt)
    rider.position.z = -s
    rider.position.x += steer * 5 * dt
    rider.position.x = Math.min(3, Math.max(-3, rider.position.x))
    camera.position.z = 7 - s
    camera.lookAt(0, 0, -s - 5)
  }
  // 05
  const stars = []
  let score = 0
  if (step >= 5) {
    for (let i = 0; i < 9; i++) {
      const x = 2 * Math.sin(i * Math.PI / 2)
      stars.push(block(x, 1, -8 - 7*i, 0.55, 0.55, 0.55, 0xffd000))
    }
  }
  function collect(dt) {
    for (const star of stars) {
      star.rotation.y += 2 * dt
      star.rotation.z = Math.PI / 4
      const dx = star.position.x - rider.position.x
      const dz = star.position.z - rider.position.z
      if (star.visible && dx*dx + dz*dz < 1) {
        star.visible = false
        score++
      }
    }
  }
  // 06
  if (step >= 6) {
    block(0, 3.5, -length, 7, 0.55, 0.3, 0xf45232)
    for (const x of [-3.4, 3.4]) block(x, 1.65, -length, 0.25, 3.4, 0.3, 0xffffff)
  }
  function draw(dt, steer) {
    hover(dt)
    move(dt, steer)
    collect(dt)
    renderer.render(scene, camera)
    if (s === length) return '抵达！　收集 '+score+' / '+stars.length
    return Math.floor(s)+' m　·　收集 '+score+' / '+stars.length
  }
  return { scene, camera, draw }
}

function startDemo(step, showSource){
  const canvas=document.getElementById('mini')
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true})
  renderer.setPixelRatio(Math.min(1.6,devicePixelRatio))
  const status=document.getElementById('miniStatus')
  const pressed=new Set()
  let demo,previous=0,started=false
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!demo||!w||!h)return
    renderer.setSize(w,h,false)
    demo.camera.aspect=w/h;demo.camera.updateProjectionMatrix()
  }
  function reset(next=step){
    if(demo)demo.scene.traverse(obj=>{
      if(obj.isMesh){obj.geometry.dispose();obj.material.dispose()}
    })
    step=next;demo=makeDemo(renderer,step)
    pressed.clear();started=false;previous=0;resize()
    for(const el of document.querySelectorAll('[data-dir]'))el.hidden=step<4
    document.getElementById('miniReset').textContent=step>=4?'开始滑行':'重新演示'
    showSource?.(step)
  }
  addEventListener('keydown',e=>{
    if(['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(e.code)){
      e.preventDefault();pressed.add(e.code);started=true
    }
  })
  addEventListener('keyup',e=>pressed.delete(e.code))
  addEventListener('blur',()=>pressed.clear())
  for(const button of document.querySelectorAll('[data-dir]')){
    button.onpointerdown=e=>{
      button.setPointerCapture(e.pointerId)
      pressed.add(button.dataset.dir);started=true
    }
    button.onlostpointercapture=()=>pressed.delete(button.dataset.dir)
  }
  document.getElementById('miniReset').onclick=()=>{reset();started=true}
  function tick(now){
    const dt=Math.max(0,Math.min((now-(previous||now))*.001,.05))
    previous=now
    const left=pressed.has('ArrowLeft')||pressed.has('KeyA')
    const right=pressed.has('ArrowRight')||pressed.has('KeyD')
    const info=demo.draw(started||step<4?dt:0,Number(right)-Number(left))
    status.textContent=step<4?'第 '+step+' 步　·　实时画面':started?info:'用 ← → 或 A D 移动'
    if(started&&step>=4)document.getElementById('miniReset').textContent='重新开始'
    requestAnimationFrame(tick)
  }
  new ResizeObserver(resize).observe(canvas)
  reset();requestAnimationFrame(tick)
  return reset
}
if(!document.getElementById('manual'))startDemo(6)
