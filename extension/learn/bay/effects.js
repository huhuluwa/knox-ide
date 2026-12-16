'use strict'
function makeEffects(scene,T,A,road){
  const {PI,TAU,vec,group,box,ball,cyl,hoop,badge,sheet,bake,glow,mesh,random,cos,sin}=A
  const rng=random(182),yellow='!#fff551',ice='!#80ffff',coral=0xfc4522,navy=0x173152,white=0xfff8db
  function star(){
    const g=group()
    badge(g,0,0,0,5,.43,.238,.092,0xf0880c,.042)
    badge(g,0,0,.072,5,.359,.194,.071,'!#ffdb12',.026)
    badge(g,0,0,.122,5,.24,.13,.022,'!#fff996',.016)
    bake(g)
    glow(g,0,0,-.1,1.46,1.46,0xffb420,.54)
    return g
  }
  function ring(){
    const g=group()
    hoop(g,0,0,0,1.92,.176,0x067caa,56)
    hoop(g,0,0,.087,1.868,.115,ice,56)
    hoop(g,0,0,.14,1.80,.035,'!#ffffff',56)
    for(let j=0;j<10;j++){
      const arm=group(g)
      arm.rotation.z=j*TAU/10
      hoop(arm,0,0,.117,2.004,.092,j%2?0x00beb6:yellow,10,.48)
      box(arm,2.08,0,0,.32,.13,.26,0x173d71,.47)
      box(arm,2.18,.037,.051,.131,.11,.29,ice,.47)
    }
    for(const k of [-1,1]){
      const x=1.97*k
      box(g,x,-.02,.03,.63,.54,.46,navy,.78)
      box(g,x,-.02,.27,.39,.39,.03,ice,.78)
      box(g,x,-.02,.29,.22,.22,.03,'!#ffffee',.78)
    }
    bake(g)
    for(const k of [-1,1])glow(g,k*1.94,0,.24,2.45,2.48,0x21f5ff,.78)
    return g
  }
  function barrier(moving=false){
    const g=group(),paint=moving?0xa83dff:coral
    for(const k of [-1,1]){
      box(g,k*1.03,.36,0,.16,.72,.18,navy)
      box(g,k*1.03,.095,0,.36,.19,.88,navy)
      cyl(g,k*1.03,1.04,0,.116,.131,.2,'!#ffc632',10)
    }
    box(g,0,.617,0,2.62,.696,.4,paint)
    box(g,0,.279,0,2.71,.103,.42,navy)
    box(g,0,.94,0,2.71,.082,.42,0xffac32)
    for(let i=-2;i<=2;i++){
      const x=i*.439
      sheet(g,[x-.271,.331,.208,x-.033,.331,.208,x+.258,.9,.208,x+.019,.9,.208],[0,1,2,0,2,3],white)
    }
    box(g,0,.668,.232,.725,.622,.083,navy)
    for(const k of [-1,1])box(g,k*.116,.68,.292,.37,.096,.045,white,-.82*k)
    if(moving)for(const k of [-1,1]){
      box(g,k*1.38,.53,0,.33,.95,.44,navy)
      box(g,k*1.39,.53,.23,.14,.82,.05,'!#f6a1ff')
      glow(g,k*1.38,.62,.35,1.95,2.2,0xc02bff,.75)
    }
    return bake(g)
  }
  function beam(){
    const g=group()
    box(g,0,.67,0,10,.78,.37,0xef4217)
    for(let i=-5;i<=5;i++){
      box(g,i,.65,.21,.46,.76,.06,white,-.45)
      if(i%2===0){
        box(g,i,.66,.25,.91,.83,.08,navy)
        for(const k of [-1,1])box(g,i+k*.137,.66,.31,.47,.119,.07,yellow,-.7*k)
      }
    }
    for(const x of [-4.8,-2.1,2.1,4.8])box(g,x,.15,0,.24,.3,.81,navy)
    box(g,0,1.07,0,10,.085,.42,'!#ffd33d')
    return bake(g)
  }
  function cargo(){
    const g=group()
    box(g,0,2.27,0,3.24,4.54,1.12,0x106aa8)
    for(const k of [-1,1]){
      box(g,k*1.49,2.27,0,.23,4.54,1.27,navy)
      box(g,k*1.49,2.26,.652,.094,4.2,.04,'!#67eaff')
      box(g,0,2.27+k*2.08,0,3.37,.29,1.32,navy)
      box(g,k*.94,2.32,.61,.11,4,.13,0x58acc4)
      for(let j=0;j<5;j++)box(g,k*.67,.66+j*.77,.585,1.22,.11,.04,0x1e84bb)
    }
    box(g,0,2.39,.74,1.43,1.43,.09,0xffc20f,PI/4)
    for(const k of [-1,1])box(g,0,2.39,.83,1.19,.225,.06,navy,k*PI/4)
    for(let n=-3;n<=3;n++)box(g,n*.434,4.35,.67,.22,.32,.07,yellow,-.45)
    return bake(g)
  }
  const models={star:star(),ring:ring(),bar:barrier(),wall:cargo(),beam:beam(),sweep:barrier(true)}
  const pickups=group(scene)
  const items=[]
  function select(level){
    pickups.clear();items.length=0
    for(const o of level.things){
      if(!models[o.type])continue
      const obj=models[o.type].clone(),base=road.place(group(pickups),o.s,o.type==='sweep'?0:o.x,o.h)
      base.add(obj);items.push({obj,base,o})
    }
    reset()
  }
  // 粒子共用一批实例。池满时循环复用，不随游戏次数增长。
  const count=210,particles=[]
  const chips=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial(),count)
  chips.frustumCulled=false;chips.instanceMatrix.setUsage(T.DynamicDrawUsage)
  chips.count=0;scene.add(chips)
  const dummy=new T.Object3D(),palette=[0xfc4043,0x38e5ea,0xffd534,0xff9f28,0xf773cf,0x55f491,0xffffff]
  function burst(pos,color,n,amount=1,confetti=false){
    for(let j=0;j<n;j++){
      const a=rng()*TAU,r=(2+rng()*3)*amount
      if(particles.length===count)particles.shift()
      particles.push({pos:pos.clone(),v:vec(cos(a)*r,(rng()*6+1.6)*amount,sin(a)*r),
        tint:new T.Color(color||palette[j%palette.length]),size:(.07+rng()*.115)*amount,
        span:confetti?1.95:.33+rng()*.37,age:0,confetti,a})
    }
  }
  // 历史点位连成连续的弧形尾流，过弯时它留在刚走过的路线。
  const trails=[]
  for(const k of [-1,1])for(const [width,color,opacity] of [[.23,0x00fdfa,.34],[.065,0xdfffff,.94]]){
    const steps=18,verts=new Float32Array(steps*6),tints=new Float32Array(steps*6),ids=[]
    for(let j=0;j<steps;j++){
      const alpha=Rules.fade(j/(steps-1))
      for(let i=0;i<6;i++)tints[j*6+i]=alpha
      if(j)ids.push(2*j-2,2*j-1,2*j,2*j,2*j-1,2*j+1)
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.BufferAttribute(verts,3).setUsage(T.DynamicDrawUsage))
    geo.setAttribute('color',new T.BufferAttribute(tints,3))
    geo.setIndex(ids)
    const ribbon=mesh(scene,geo,new T.MeshBasicMaterial({
      transparent:true,opacity,vertexColors:true,color,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending
    }))
    ribbon.frustumCulled=false
    trails.push({k,width,ribbon,verts,opacity})
  }
  const history=[]
  const pulse=mesh(scene,new T.RingGeometry(.935,1,48),new T.MeshBasicMaterial({
    color:0xbfffff,transparent:true,side:T.DoubleSide,depthWrite:false
  }))
  pulse.geometry.rotateX(-PI/2);pulse.visible=false
  let age=0,kick=1
  function hit(kind,p,o){
    const pos=road.frame(p.s).at(p.x,p.h+.57)
    switch(kind){
      case 'star':burst(road.frame(o.s).at(o.x,o.h),0xffe738,12,.69);break
      case 'clear':case 'ring':case 'dash':burst(pos,0x66fff1,25,1.12);break
      case 'crash':
        burst(pos,0xff5f20,38,1.34)
        burst(pos,0xffd439,34,1.65)
        burst(pos,0xfff6d9,23,1.13)
        break
      case 'jump':case 'land':case 'fly':
        kick=kind==='land'?p.impact:kind==='fly'?1.05:.52
        burst(pos,0xc1fffc,Math.ceil(kick*25),kick)
        road.place(pulse,p.s,p.x,.062)
        pulse.visible=true;age=0
        break
    }
  }
  let lastFire=0
  function update(p,t,dt,play,power,finale=false){
    pickups.visible=play
    if(play)items.forEach(({base,obj,o})=>{
      const d=o.s-p.s,i=o.index
      base.visible=d>-(o.width?1.12:3.6)&&d<(o.type==='star'?78:138)&&!p.taken.has(i)
      if(!base.visible)return
      if(o.type==='star'){
        obj.rotation.y=.59*sin(t*3.67+i*.52)
        obj.position.y=.096*sin(t*4.4+i*.31)
        obj.rotation.z=.13*sin(t*4+i*.72)
      }else if(o.type==='ring')obj.rotation.z=.126*sin(t*3)
      else if(o.type==='sweep')obj.position.x=Routes.hazardX(o,p.time)
      if(o.width&&p.crash?.at===o.s)obj.rotation.x=-.22*sin(Math.min(1,p.crash.age*2.4)*PI)
    })
    if(finale&&t-lastFire>.14){
      const side=rng()<.5?-1:1
      burst(road.frame(p.level.length+rng()*6-4).at(side*(2+rng()*4),.54),0,27,1.9,true)
      lastFire=t
    }
    if(pulse.visible){
      age+=dt/.38;pulse.scale.setScalar(.5+age*2.48*kick)
      pulse.material.opacity=Math.max(0,1-age)
      if(age>=1)pulse.visible=false
    }
    let live=0
    for(let j=particles.length-1;j>=0;j--){
      const b=particles[j]
      b.age+=dt/b.span
      if(b.age>1){particles.splice(j,1);continue}
      b.v.y-=dt*(b.confetti?10:15)
      b.pos.addScaledVector(b.v,dt)
      dummy.position.copy(b.pos)
      const size=b.size*(1-b.age)
      dummy.scale.set(size*.52,size,b.confetti?.006:size*.46)
      dummy.rotation.set(b.age*11,b.a+b.age*9,3*b.a+5*b.age)
      dummy.updateMatrix()
      chips.setMatrixAt(live,dummy.matrix);chips.setColorAt(live,b.tint)
      live++
    }
    chips.count=live
    if(live){chips.instanceMatrix.needsUpdate=true;chips.instanceColor.needsUpdate=true}
    if(play&&p.speed>1&&dt>0){
      const a=road.frame(p.s-.92)
      history.unshift({t,pt:a.at(p.x,p.h+Rules.hover(t)+.03),right:a.r})
      while(history.length>42||t-history.at(-1).t>.45)history.pop()
    }
    for(const {k,width,ribbon,verts,opacity} of trails){
      ribbon.visible=play&&!p.crash&&history.length>1
      if(!ribbon.visible)continue
      ribbon.material.opacity=opacity*(.62+.38*power)
      let sample=0
      for(let i=0;i<18;i++){
        const ratio=i/17,stamp=t-ratio*(.17+.17*power)
        while(sample+1<history.length&&history[sample+1].t>stamp)sample++
        const a=history[sample],b=history[sample+1]||a
        const center=vec().lerpVectors(a.pt,b.pt,Math.min(1,(a.t-stamp)/(a.t-b.t||1)))
        const spread=width*(1+.5*power)*(1-.68*ratio)
        const offset=.306*k
        for(let j=0;j<2;j++)vec().copy(center).addScaledVector(a.right,offset+spread*(2*j-1)).toArray(verts,6*i+3*j)
      }
      ribbon.geometry.attributes.position.needsUpdate=true
    }
  }
  function reset(){
    history.length=0;particles.length=0;pulse.visible=false;chips.count=0;lastFire=0
    for(const {obj,o} of items)if(o.width)obj.rotation.x=0
  }
  function fade(fn){
    for(const {ribbon} of trails){
      const tint=ribbon.geometry.getAttribute('color')
      for(let j=0;j<tint.count;j++){
        const value=fn(Math.floor(j/2)/(tint.count/2-1))
        tint.setXYZ(j,value,value,value)
      }
      tint.needsUpdate=true
    }
  }
  return {update,hit,reset,select,fade}
}
