'use strict'
const Bay = (function(){
  const $=id=>document.getElementById(id)
  const text=(id,str)=>{const el=$(id);if(el.textContent!==String(str))el.textContent=str}
  const T=THREE,A=Art,race=BayRace
  const {PI,vec,sin,cos,group}=A
  const stateKey='windward-bay/1'
  const editor=typeof acquireVsCodeApi==='function'?acquireVsCodeApi():null
  let save={}
  try{
    save=JSON.parse(editor?decodeURIComponent(document.body.dataset.restore):localStorage.getItem(stateKey))||{}
  }catch{}
  if(!save || Array.isArray(save) || typeof save!=='object')save={}
  save.scores=Routes.scores(save.scores)
  const levels=[...Routes.courses]
  let level,active,duration=2.1
  function install(text){
    levels[6]=Routes.workshop(text)
    if(save.workshop!==text)delete save.scores[7]
    save.workshop=text
  }
  if(save.workshop)try{install(save.workshop)}catch{delete save.workshop}
  if(MyBay&&!levels[6])try{install(MyBay)}catch{}
  level=levels.find(l=>l.id===save.stage)||levels[0]
  if(levels[6]&&(!save.stage||document.body.dataset.playtest))level=levels[6]
  function store(){
    if(editor)editor.postMessage({act:'save',data:save})
    else try{localStorage.setItem(stateKey,JSON.stringify(save))}catch{
      text('aria','浏览器禁用了本地存储，进度只在本页有效。')
    }
  }
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const touch=matchMedia('(pointer:coarse), (max-width:800px)')
  const canvas=$('ocean'),wind=$('wind'),ctx=wind.getContext('2d')
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(58,1,.075,400)
  let renderer
  try{
    renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
  }catch{
    $('loading').querySelector('b').textContent='无法启动 3D 画面'
    text('unavailable','需要 WebGL 2。请启用图形加速后重新打开，或在新版 Chrome、Edge 或 Safari 打开 index.html。')
    return null
  }
  const road=makeRoad(T,Rules,race,A)
  const sea=makeSea(scene,T,A,road)
  const path=group(scene),isles=group(scene),port=group(scene)
  road.deck(path)
  const islands=buildIslands(isles,T,A,sea),harbor=makeHarbor(port,T,A,road,sea)
  const rider=makeRider(scene,T,A),effects=makeEffects(scene,T,A,road)
  const sound=makeSound()
  const bars=[...document.querySelectorAll('.meter i')]
  const held=new Set(),pointer=new Map(),pads=[...$('touch').children]
  let mode='home',p=race.fresh(),jump=false,dash=false,unmuted=false
  let clock=2,spent=0,acc=0,notice=0,power=0,beeps=0,labCap=Infinity
  let aspect=1,width=0,height=0,camX=0,preview=null,last,stopped=false
  const view={w:0,h:0,frames:0,calls:0,triangles:0}
  const formatTime=secs=>{
    const c=Math.floor(secs*100+.000001)
    return [Math.floor(c/6000),Math.floor(c/100)%60,c%100].map(n=>String(n).padStart(2,'0')).join(':').replace(/:(\d\d)$/,'.$1')
  }
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    width=w;height=h;aspect=w/h
    camera.aspect=aspect
    renderer.setPixelRatio(Rules.pixelRatio(devicePixelRatio,Math.max(.75,Math.min(labCap,1.75,Math.sqrt(2600000/(w*h))))))
    renderer.setSize(w,h,false)
    wind.width=w;wind.height=h
    camera.updateProjectionMatrix()
    view.w=canvas.width;view.h=canvas.height
  }
  new ResizeObserver(resize).observe(canvas)
  resize()
  function clear(){
    held.clear();pointer.clear()
    pads.forEach(b=>b.classList.remove('down'))
    jump=dash=false
  }
  function setMode(next){
    const starting=mode==='countdown'&&next==='play'
    mode=next;document.body.dataset.mode=next;spent=0;acc=0
    if(!starting)clear()
    if(next!=='play')sound.move(0)
    if(next==='pause')$('resume').focus({preventScroll:true})
    else if(next==='results')$('nextCourse').focus({preventScroll:true})
    else if(next==='failed')$('retry').focus({preventScroll:true})
    else if(next!=='lab')canvas.focus({preventScroll:true})
  }
  const label=l=>(l.id===7?'RUST':String(l.id).padStart(2,'0'))+'  '+l.name
  function use(l){
    if(l===active)return
    road.select(l);sea.lighting(l.tone);effects.select(l);active=l
  }
  function info(){
    text('courseName',label(level));text('zone',label(level))
    text('wins',Routes.courses.filter(l=>save.scores[l.id]).length+' / 6')
    for(const el of document.querySelectorAll('[data-total]'))el.textContent=level.total
    for(const el of document.querySelectorAll('[data-length]'))el.textContent=level.length+' m'
    $('bar').max=level.length
    const best=save.scores[level.id]
    $('best').hidden=!best
    if(best)text('best',best.medal+'　'+best.score.toLocaleString()+' 分　·　'+formatTime(best.seconds))
  }
  function choose(l){
    level=l;save.stage=l.id;store();home()
  }
  function atlas(){
    const shell=$('stages')
    shell.replaceChildren()
    for(const l of levels){
      const record=save.scores[l.id],btn=document.createElement('button')
      btn.dataset.id=l.id;btn.dataset.tone=l.tone
      btn.setAttribute('aria-pressed',String(l===level))
      function part(tag,value){
        const el=document.createElement(tag);el.textContent=value;btn.append(el)
      }
      part('span',Routes.palette[l.tone]+'　/　'+l.length+' m　'+(l.direction===-1?'逆向':''))
      part('strong',label(l))
      part('em',l.hint)
      part('b',record?record.medal+'　'+record.score.toLocaleString()+' 分':'金翼　'+l.gold+' 星 · '+l.timeLimit+' 秒内')
      btn.onclick=()=>{$('atlas').close();choose(l)}
      shell.append(btn)
    }
    $('workshop').open=false
    $('courseText').value=save.workshop||''
    $('originalCourse').hidden=!MyBay
    text('importNote','')
    $('atlas').showModal()
    shell.querySelector('[aria-pressed=true]').focus()
  }
  $('levels').onclick=$('current').onclick=atlas
  $('closeMap').onclick=()=>$('atlas').close()
  $('workshop').ontoggle=()=>{
    if($('workshop').open)$('workshop').scrollIntoView({block:'nearest'})
  }
  $('originalCourse').onclick=()=>{$('courseText').value=MyBay;text('importNote','')}
  $('importCourse').onclick=()=>{
    try{install($('courseText').value.trim())}
    catch(e){text('importNote',e.message);$('importNote').scrollIntoView({block:'nearest'});return}
    $('atlas').close();choose(levels[6])
  }
  for(const btn of document.querySelectorAll('[data-map]'))btn.onclick=atlas
  if(editor)addEventListener('message',({data})=>{
    if(data?.type!=='workshop')return
    try{install(data.text)}catch{return}
    $('guide').close();$('atlas').close();choose(levels[6])
  })
  function normal(){
    if(preview){
      preview.reset?.()
      effects.fade(Rules.fade)
      labCap=Infinity
    }
    preview=null
    $('lab').hidden=$('lessonTag').hidden=true
    $('screen').classList.remove('preview')
    rider.root.visible=path.visible=isles.visible=port.visible=true
    scene.fog.density=.0046
  }
  function home(){
    normal();use(level);effects.reset()
    p=race.fresh(level);p.s=3
    notice=power=camX=0;info()
    setMode('home')
  }
  function begin(fast=false){
    normal();use(level);effects.reset();p=race.fresh(level)
    duration=fast===true?.66:2.1
    save.stage=level.id;store();info()
    text('brief',fast===true?level.name:level.hint)
    text('countdown',fast===true?'1':'3')
    beeps=power=notice=camX=0
    $('notify').style.opacity='0'
    setMode('countdown')
    text('aria','准备出发')
    display()
  }
  function pause(){
    if(mode!=='play')return
    setMode('pause')
    text('pauseText','已滑行 '+Math.floor(p.s)+' 米，收集了 '+p.stars+' 颗星。')
  }
  function resume(){
    if(mode==='pause'){setMode('play');last=performance.now()}
  }
  function results(){
    setMode('results')
    const record=save.scores[level.id]
    const best=!record||record.score<p.score
    if(best)save.scores[level.id]={score:p.score,seconds:p.time,stars:p.stars,medal:p.medal}
    if(record){
      const medals=['铜翼','银翼','金翼']
      const top=medals[Math.max(medals.indexOf(record.medal),medals.indexOf(p.medal))]
      save.scores[level.id].medal=top
    }
    store()
    $('newRecord').hidden=!best
    text('finishInfo','FINISH　/　'+level.length+' M')
    text('finishName',level.name+'通关')
    text('medal',p.medal);text('points',p.score.toLocaleString())
    text('elapsed',formatTime(p.time));text('collected',p.stars+' / '+level.total)
    const all=Routes.courses.every(l=>save.scores[l.id])
    text('chain',p.longest);text('goal',p.medal==='金翼'?(all?'六关已全部通关！':'本关获得金翼！')+' 穿环 '+p.rings+' 次。':'金翼目标是在 '+level.timeLimit+' 秒内收集至少 '+level.gold+' 颗星。')
    text('nextCourse',level.id<6?'下一关 · '+levels[level.id].name+' →':all?'六关已完成 · 查看航线图':'查看航线图')
    text('aria','完赛。'+p.medal+'，'+p.score+' 分')
  }
  function failed(){
    const o=Routes.types[p.crash.type]
    text('crashInfo',label(level)+'　/　'+p.crash.at+' M')
    text('hitWhat',o.name)
    text('hitHint',p.crash.type==='wall'?'高货箱跳不过。跟随星线，提前向空侧转向。':
      p.crash.type==='sweep'?'紫色栏杆会移动。看到「现在跳」就起跳，别追着空隙跑。':
      p.crash.type==='beam'?'长栏横跨整条路。看到「现在跳」就按住跳跃键，冲刺也要跳。':
      '先跟着星线横移，或等提示亮起再跳。冲刺无法撞碎栏杆。')
    $('crashPin').style.width=100*p.crash.at/level.length+'%'
    setMode('failed')
    text('aria','本次挑战失败，撞上'+o.name+'。按 R 重试。')
  }
  function say(label,seconds=.82){
    text('notify',label);notice=seconds
    $('notify').style.opacity='1'
  }
  function event(type,item){
    if(!reduced.matches)effects.hit(type,p,item)
    sound.play(type,type==='land'?p.impact:p.streak)
    const labels={dash:'全速冲刺',ring:'穿环加速',fly:'乘风腾跃',clear:'漂亮越栏  +250'}
    if(labels[type])say(labels[type])
    if(type==='crash')setMode('crash')
    if(type==='finish'){setMode('arrival');text('aria','抵达终点')}
  }
  function display(){
    text('timer',formatTime(p.time))
    text('stars',p.stars);text('score',p.score.toLocaleString())
    text('velocity',Math.round(p.speed*3.6))
    text('meters',Math.floor(p.s));$('bar').value=p.s
    text('streak',p.streak>2?'★  '+p.streak+' 连击':'')
    bars.forEach((m,i)=>m.classList.toggle('on',p.energy>i))
    const charged=p.energy===5
    $('gauge').classList.toggle('charged',charged)
    pads[2].classList.toggle('ready',charged)
    text('power',charged?(touch.matches?'点击闪电冲刺':'按 Shift 冲刺'):'集满 5 星可冲刺')
    const o=level.blocks[p.obstacle]
    const distance=o?o.s-p.s:Infinity
    const risk=o&&(o.type==='sweep'||Math.abs(o.x-p.x)<o.width+.14)
    const warn=risk&&distance>0&&distance<race.travel(p,o.type==='wall'?1.65:1.25)
    const now=warn&&o.type!=='wall'&&distance<=race.travel(p,.606)&&p.h<.25&&!p.load
    const label=now?'现在跳 ↑':o?.type==='wall'?(o.x>=p.x?'← 向左避让':'向右避让 →'):o?.name+' · 准备跳'
    text('cue',warn&&(o.type==='wall'||p.h<.62)?label:'')
    $('cue').classList.toggle('now',now)
    $('hints').classList.toggle('quiet',!!$('cue').textContent)
    let tip=''
    if(warn)tip=o.type==='wall'?'货箱不可跳跃':touch.matches?'轻触小跳，按住高跳':'轻按空格小跳，按住高跳'
    else if(p.s<28)tip=touch.matches?'按住左右键，沿星星路线滑行':'← → 或 A D 转向，跟随星星'
    else if(p.s<82&&charged)tip=touch.matches?'能量已满 · 点闪电冲刺':'能量已满 · 按 Shift 冲刺'
    else if(level.gaps.some(([s])=>s-p.s>1&&s-p.s<24))tip='踩上蓝色跳台，自动飞跃断桥'
    text('tip',tip)
  }
  async function toggleSound(){
    try{
      if(mode==="play")canvas.focus()
      await sound.enable(!unmuted)
      unmuted=!unmuted
      $('sound').querySelector('use').setAttribute('href',unmuted?'#i-sound':'#i-muted')
      const title=unmuted?'关闭声音':'打开声音'
      $('sound').setAttribute('aria-label',title);$('sound').title=title
      if(unmuted)sound.play('go')
    }catch{say('当前浏览器不支持音频');text('aria','当前浏览器不支持音频')}
  }
  $('sound').onclick=toggleSound
  $('expand').hidden=!document.fullscreenEnabled
  $('expand').onclick=async()=>{
    try{
      if(document.fullscreenElement)await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
      canvas.focus()
    }catch{$('expand').hidden=true}
  }
  $('start').onclick=()=>begin()
  $('restart').onclick=$('again').onclick=$('retry').onclick=()=>begin(true)
  $('nextCourse').onclick=()=>{
    if(level.id>=6)return atlas()
    level=levels[level.id];begin()
  }
  $('resume').onclick=resume;$('pause').onclick=pause
  $('home').onclick=$('back').onclick=$('quit').onclick=home
  $('help').onclick=()=>$('guide').showModal()
  $('gotIt').onclick=$('closeHelp').onclick=()=>$('guide').close()
  $('exit').hidden=!editor
  $('exit').onclick=()=>editor?.postMessage({act:'back'})
  if(editor&&!document.fullscreenEnabled)$('expand').hidden=true
  function press(key){
    if(key==='Space'||key==='ArrowUp'||key==='KeyW')jump=true
    if(key==='ShiftLeft'||key==='ShiftRight'){
      dash=true
      if(p.energy<5)say('还差 '+(5-p.energy)+' 颗星',.63)
    }
  }
  addEventListener('keydown',e=>{
    if(mode==='lab'||$('guide').open||$('atlas').open||e.ctrlKey||e.altKey||e.metaKey)return
    const key=e.code
    if(e.target.closest?.('button')&&['Enter','Space'].includes(key))return
    if(!['ArrowLeft','ArrowRight','KeyA','KeyD','Space','ArrowUp','KeyW','ShiftLeft','ShiftRight','KeyP','KeyR','Escape','Enter'].includes(key))return
    e.preventDefault()
    if(e.repeat)return
    if(['KeyP','Escape'].includes(key)){if(mode==='pause')resume();else pause();return}
    if(mode==='home'||mode==='results'){if(['Space','Enter'].includes(key))begin();return}
    if(mode==='pause'&&key==='Enter'){resume();return}
    if(['play','pause','failed','crash'].includes(mode)&&key==='KeyR'){begin(true);return}
    if(mode==='play'||mode==='countdown'){
      held.add(key)
      if(mode==='play')press(key)
    }
  })
  addEventListener('keyup',e=>held.delete(e.code))
  for(const pad of pads){
    pad.onpointerdown=e=>{
      if(mode!=='play')return
      e.preventDefault();pad.setPointerCapture(e.pointerId)
      pointer.set(e.pointerId,pad.dataset.key)
      pad.classList.add('down');press(pad.dataset.key)
    }
    pad.onlostpointercapture=pad.onpointerup=pad.onpointercancel=e=>{
      pointer.delete(e.pointerId)
      if(![...pointer.values()].includes(pad.dataset.key))pad.classList.remove('down')
    }
    pad.oncontextmenu=e=>e.preventDefault()
  }
  const down=(k,a)=>held.has(k)||held.has(a)||[...pointer.values()].includes(k)
  function freeze(){
    clear()
    if(mode==='play')pause()
    if(mode==='countdown')home()
  }
  addEventListener('blur',freeze)
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)freeze()
    last=performance.now()
  })
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();freeze();stopped=true;$('loading').hidden=false
    $('loading').querySelector('b').textContent='画面恢复中…'
  })
  canvas.addEventListener('webglcontextrestored',()=>{stopped=false;last=performance.now();$('loading').hidden=true})
  function run(dt){
    acc+=dt
    const tick=1/120
    const turn=Number(down('ArrowRight','KeyD'))-Number(down('ArrowLeft','KeyA'))
    while(acc>=tick&&mode==='play'){
      acc-=tick
      const hold=down('Space','KeyW')||held.has('ArrowUp')
      race.step(p,{turn,jump,hold,boost:dash},tick,event)
      jump=dash=false
    }
    if(mode!=='play')return
    sound.move(p.speed);display()
    power+=((p.boost>0?1:0)-power)*(1-Math.exp(-6*dt))
    notice-=dt
    if(notice<=0)$('notify').style.opacity='0'
  }

  function windLines(t){
    ctx.clearRect(0,0,width,height)
    if(reduced.matches)return
    if(mode==='crash'){
      const burn=ctx.createRadialGradient(width/2,height/2,0,width/2,height/2,Math.max(width,height)*.57)
      burn.addColorStop(.34,'#ff450000');burn.addColorStop(1,'rgba(255,62,28,'+Math.max(0,.82-spent)+')')
      ctx.fillStyle=burn;ctx.fillRect(0,0,width,height)
    }
    if(mode!=='play'||power<.045)return
    ctx.save();ctx.translate(width*.5,height*.464)
    for(let i=0;i<52;i++){
      const x=cos(i*2.392)*width*.76,y=sin(i*2.392)*height*.78
      const life=(t*(1.36+i%4*.31)+i*.437)%1,d=.39+life*.52
      ctx.beginPath();ctx.moveTo(x*d,y*d);ctx.lineTo(x*(d+.06+power*.14),y*(d+.06+power*.14))
      ctx.lineWidth=1+i%3;ctx.strokeStyle=i%3?'white':'#58ffff'
      ctx.globalAlpha=power*sin(life*PI)*.63;ctx.stroke()
    }
    ctx.restore()
  }
  function follow(dt){
    const portrait=aspect<1
    const behind=portrait?7.9:6.65
    const slope=road.frame(p.s-behind)
    camX+=(p.x-camX)*Rules.follow(dt)
    camera.position.copy(slope.at(camX*.84,4.59+p.h*.46+(portrait?.62:0)))
    camera.lookAt(road.frame(p.s+8.65).at(p.x*.59,1.66+p.h*.47))
    const bank=reduced.matches?0:p.vx*.006
    camera.rotateZ(-bank)
    camera.fov=Rules.fov(reduced.matches?0:power)+(portrait?10:0)
    if(!reduced.matches){
      const hit=p.crash,age=.36-p.land
      const bump=p.impact*Math.exp(-age*12)*sin(27*age)
      const pressure=p.load?1-p.load/race.pressTime:Math.max(0,p.thrust/.075)
      camera.translateY(-.13*pressure-.28*bump)
      camera.fov+=Math.min(2.3,p.h*.8)-pressure*.9
      if(hit){
        const j=hit.age,k=Math.exp(-j*7),ease=1-Math.exp(-j*4)
        camera.translateZ(2.15*ease)
        camera.rotateX(-.076*ease)
        camera.translateY(.18*k*sin(j*68)+ease*.36)
        camera.translateX(hit.side*(.17*k*sin(j*53)+ease*.46))
        camera.rotateZ(hit.side*(.09*k*cos(j*31)+ease*.066))
        camera.fov-=6*ease
      }
    }
  }
  function showcase(u,t){
    const portrait=aspect<=1
    const drift=reduced.matches?0:sin(t*.43)*.14
    const f=road.frame(p.s)
    const from=f.at(portrait?-.21:-.77+drift,portrait?1.81:1.91)
    const distance=portrait?Math.max(5.56,2.34/aspect):3.72
    from.addScaledVector(f.f,-distance)
    const target=f.at(portrait?0:-1.39*aspect/1.62,portrait?1.80:1.41)
    camera.position.lerp(from,u)
    const front=camera.position.clone().addScaledVector(camera.getWorldDirection(vec()),distance)
    camera.lookAt(front.lerp(target,u))
    camera.fov+=(54-camera.fov)*u
  }
  function draw(t,dt){
    let state
    const lab=mode==='lab'&&preview
    const arriving=mode==='arrival'||mode==='results'
    const ending=mode==='arrival'?Math.min(1,spent/1.65):mode==='results'?1:0
    let look=0,play=['play','countdown','pause','crash','failed'].includes(mode)
    if(lab){
      state=preview({T,road,scene,camera,rider,sea,harbor,path,port,isles,aspect,elapsed:spent,p,view,t,dt,effects})
      look=state?.look||0;play=state?.play||false
      if(state?.cap&&labCap!==state.cap){labCap=state.cap;resize()}
    }else{
      follow(dt)
      if(mode==='home')look=1
      if(mode==='countdown'){
        const progress=Math.min(1,spent/1.42)
        look=reduced.matches||duration<1?0:(.5+.5*cos(PI*progress))
      }
      if(arriving){
        p.s=level.length+5.75*(1-(1-ending)**3)
        p.x*=Math.exp(-dt*3);p.vx=0;p.h=0;p.trick=false;power=0
        look=reduced.matches?1:(.5-.5*cos(PI*ending))
      }
      if(look)showcase(look,t)
    }
    camera.updateProjectionMatrix()
    road.place(rider.root,p.s,p.x)
    rider.pose(t,p,look,power,state?.lift,reduced.matches)
    sea.update(t,camera,state?.leap)
    islands.update(t);harbor.update(t,camera,state)
    effects.update(p,t,dt,play,state?.power??power,arriving&&!reduced.matches&&spent<4)
    windLines(t)
    renderer.render(scene,camera)
    view.frames++;view.calls=renderer.info.render.calls;view.triangles=renderer.info.render.triangles
  }
  function tick(ms){
    requestAnimationFrame(tick)
    if(stopped||document.hidden||mode==='pause'||$('guide').open||$('atlas').open){last=ms;return}
    const delta=(ms-(last??ms))/1000
    // 首页与成绩页只需低频预览。减少动态效果时固定首页镜头。
    const idle=mode==='home'||mode==='results'||mode==='failed'
    if(idle&&delta<(reduced.matches?1/6:1/31)&&last!==undefined)return
    last=ms
    const dt=Math.max(0,Math.min(.1,delta))
    spent+=dt
    const frameDt=mode==='crash'&&!reduced.matches?(spent<.058?0:dt*.58):dt
    if(!idle||!reduced.matches)clock+=frameDt
    if(mode==='countdown'){
      const n=Math.ceil((duration-spent)/.7)
      if(n!==beeps&&n>0){beeps=n;sound.play('tick');text('countdown',n)}
      if(n<=0){setMode('play');sound.play('go');say('出发！',.62)}
    }else if(mode==='play')run(dt)
    else if(mode==='crash'){
      p.crash.age=spent;power=0
      if(spent>(reduced.matches?.18:.86))failed()
    }
    else if(mode==='arrival'&&spent>1.82)results()
    draw(clock,frameDt)
  }
  function demo(callback){
    normal();use(levels[5]);sea.lighting(0);effects.reset();p=race.fresh(levels[5]);power=0
    active=null
    preview=callback
    setMode('lab')
    $('lab').hidden=$('lessonTag').hidden=false
    $('screen').classList.add('preview')
    resize()
  }
  home();draw(clock,0);$('loading').hidden=true
  requestAnimationFrame(tick)
  return {home,begin,demo,save,store,editor,view}
})()
