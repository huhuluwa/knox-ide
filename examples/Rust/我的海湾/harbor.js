'use strict'
// 海湾机械。轴心、吊舱和列车各自保留独立变换，避免每帧重造几何体。
function makeHarbor(scene,T,A,road,water){
  const {group,box,beam,cyl,ball,hoop,vec,sheet,bake,PI,TAU,sin,cos,badge,random}=A
  const rand=random(3212)
  const navy=0x16618c,foam=0xfff9e1,tomato=0xf54336,cyan=0x11b8ce,sky=0x9ffaff,gold=0xffbf2c
  const wheels=[],trains=[],balloons=[]
  const colors=[tomato,gold,cyan,0xfe87a2,0x6557db,0x0cabc0]
  function ferris(x,z,r,yaw){
    const base=group(scene,x,0,z)
    base.rotation.y=yaw
    base.scale.setScalar(r/15)
    const hubY=19.6
    const platform=group(base)
    box(platform,0,1.94,0,24,.91,11,0xffaf60)
    box(platform,0,1.44,0,24,.34,11,navy)
    for(const i of [-1,1]){
      for(let j=-3;j<=3;j++){
        cyl(platform,j*3.8,.29,i*4.75,.36,.38,3,navy)
        cyl(platform,j*3.8,2.99,i*4.75,.088,.088,1.22,foam)
      }
      box(platform,0,3.49,i*4.75,23,.11,.12,foam)
      for(const k of [-1,1]){
        beam(platform,vec(i*8,2.41,k*3.11),vec(0,hubY,k*2.1),.61,foam,.42,10)
        beam(platform,vec(i*8,2.4,k*3.11),vec(i*6.32,6,k*2.9),.7,navy)
      }
    }
    beam(platform,vec(0,hubY,-3),vec(0,hubY,3),.9,0x286585)
    bake(platform)
    const rotor=group(base,0,hubY)
    for(const k of [-1,1]){
      hoop(rotor,0,0,k*.67,15,.18,tomato,96)
      hoop(rotor,0,0,k*.67,13.74,.12,foam,80)
      hoop(rotor,0,0,k*.67,4.36,.16,cyan,40)
      const disc=cyl(rotor,0,0,k*3.14,2.42,2.42,.47,gold,24)
      disc.rotation.x=PI/2
      hoop(rotor,0,0,k*3.43,2.04,.21,foam)
      badge(rotor,0,0,k*3.48,5,1.69,.84,.51,'!#fffad0',.045)
    }
    for(let i=0;i<36;i++){
      const a=i*TAU/36
      const point=(r,d,h=0)=>vec(r*cos(a+h),r*sin(a+h),d)
      beam(rotor,point(1,0),point(14.82,i%2?.62:-.62),i%2?.055:.115,i%2?foam:tomato)
      beam(rotor,point(15,.67),point(13.74,.67,TAU/36),.064,foam)
      if(!(i%2))beam(rotor,point(15,-1),point(15,1),.11,navy)
      const p=point(15,1.07)
      ball(rotor,p.x,p.y,p.z,.17,.17,.16,'!#fffec0',7)
    }
    bake(rotor)
    const cars=[]
    for(let j=0;j<18;j++){
      const cabin=group(rotor),c=colors[j%colors.length]
      cyl(cabin,0,-.57,0,.11,.11,1.22,navy,6)
      cyl(cabin,0,-1.08,0,.79,1.27,.6,c,10)
      cyl(cabin,0,-1.86,0,1.12,1.16,1.01,0x427895,10)
      for(let k=0;k<6;k++)cyl(cabin,1.14*sin(k*PI/3),-1.84,1.14*cos(k*PI/3),.07,.07,1.06,foam,5)
      cyl(cabin,0,-2.57,0,1.2,.84,.68,c,10)
      cyl(cabin,0,-2.29,0,1.22,1.22,.16,foam,10)
      cars.push(bake(cabin))
    }
    wheels.push({base,rotor,cars})
  }
  ferris(-24,-62,16.5,.39)
  ferris(-63,-285,14,1.14)
  ferris(43,-455,19,-.61)
  ferris(-46,-635,16,.78)
  function rail(s,y,angle){
    const center=road.frame(s).p
    const railway=group(scene,center.x,0,center.z)
    railway.rotation.y=angle
    const bridge=group(railway)
    const span=37
    for(let i=-5;i<=5;i++){
      const x=i*span
      const finish=(a,b,k)=>{
        beam(bridge,a,b,.62,0xdde6ee)
        const mid=a.clone().lerp(b,.5)
        if(k%3===0)beam(bridge,mid,vec(mid.x,y-1.13,mid.z),.21,0xb9cbd6)
      }
      for(const k of [-1,1]){
        if(k>0||i===-5){
          const x0=x+k*span/2
          cyl(bridge,x0,y*.49,0,1.22,1.48,y,0xb9d4df,10)
          cyl(bridge,x0,1.1,0,1.87,2.13,2.61,navy,10)
          cyl(bridge,x0,2.58,0,1.83,1.83,.46,gold,10)
          box(bridge,x0,y-1.84,0,3.22,1.91,5.81,0xdde4e6)
          water.ripple(scene,center.x+x0*cos(angle),center.z-x0*sin(angle),3.4,3.4)
        }
        const arc=a=>vec(x+span*.5*cos(a),y-13+sin(a)*11.29,k*1.48)
        for(let j=0;j<22;j++)finish(arc(j*PI/22),arc((j+1)*PI/22),j)
        box(bridge,x,y-.42,k*2.43,span,.36,.25,0x457da2)
        box(bridge,x,y+.52,k*2.28,span,.106,.14,foam)
        for(let j=-4;j<=4;j++)box(bridge,x+j*span/9,y+.21,k*2.28,.11,.76,.15,foam)
      }
      box(bridge,x,y-.63,0,span,1.26,4.79,0xf6eee2)
    }
    bake(bridge)
    const train=group(railway,0,y+.48,0)
    for(let j=-3;j<=3;j++){
      const car=group(train,j*10.55,0)
      box(car,0,1.62,0,10.14,3.12,3.04,foam)
      box(car,0,3.16,0,10.18,.32,3.19,0x138caa)
      box(car,0,.04,0,10.48,.61,2.85,navy)
      for(const k of [-1,1]){
        box(car,0,.7,k*1.54,10.14,.55,.07,tomato)
        box(car,0,1.13,k*1.54,10.14,.19,.072,gold)
        for(let i=-3;i<4;i++)box(car,i*1.36,2.1,k*1.54,1.08,1.16,.09,0x194564)
        box(car,3.97*k,1.64,k*1.56,1.31,2.74,.1,0x2696ac)
        box(car,3.97*k,2.01,k*1.63,.76,1.17,.08,0x173455)
      }
      if(Math.abs(j)===3){
        const dir=Math.sign(j)
        ball(car,4.86*dir,1.57,0,2.1,1.56,1.55,foam)
        ball(car,5.43*dir,2.13,0,1.52,.87,1.47,navy)
        for(const k of [-1,1])ball(car,6.71*dir,1.24,k*.54,.18,.18,.18,'!#ffffaf',8)
      }
    }
    bake(train)
    trains.push({railway,train,s,span:span*11+84,dir:trains.length%2?-1:1})
  }
  rail(103,25.6,.155)
  rail(329,25.1,-.29)
  rail(554,25.8,.37)
  rail(733,26.7,-.32)
  function balloon(x,y,z,c,k){
    const g=group(scene,x,y,z);g.scale.setScalar(k)
    const geo=new T.SphereGeometry(1,32,20)
    const positions=geo.attributes.position
    for(let i=0;i<positions.count;i++){
      const v=vec().fromBufferAttribute(positions,i)
      const r=4.18*(1+.26*v.y)
      positions.setXYZ(i,v.x*r,v.y*4.97,v.z*r)
    }
    geo.computeVertexNormals()
    const ids=Array.from(geo.index.array)
    for(const [parity,col] of [[0,c],[1,foam]]){
      const panel=geo.clone()
      panel.setIndex(ids.filter((id,i)=>Math.floor((geo.attributes.uv.getX(ids[i-i%3])+geo.attributes.uv.getX(ids[i-i%3+1])+geo.attributes.uv.getX(ids[i-i%3+2]))/3*16)%2===parity))
      A.mesh(g,panel,col)
    }
    cyl(g,0,-4.58,0,1.69,1.04,1.22,c)
    for(const a of [-1,1])for(const b of [-1,1])beam(g,vec(.93*a,-4.37,.93*b),vec(.68*a,-6.9,.68*b),.043,navy)
    cyl(g,0,-7.29,0,1.14,.97,1.31,0xba6836,6)
    cyl(g,0,-6.63,0,1.23,1.23,.22,0xffaf48,6)
    balloons.push([bake(g),y])
  }
  for(let j=0;j<13;j++)balloon((15+rand()*47)*(j%2?-1:1),20+rand()*36,-55*j-37,colors[j%6],.65+rand()*.64)
  const blimp=group(scene)
  ball(blimp,0,0,0,12,4,4,foam,25);ball(blimp,0,0,0,12.17,.95,4.11,cyan,20)
  ball(blimp,-.4,-3.81,0,4.58,1.32,1.63,navy)
  box(blimp,-9.12,0,0,3.5,11,.44,cyan,.25)
  box(blimp,-9.68,0,0,3.42,.44,10,cyan)
  for(let i=-2;i<=2;i++)box(blimp,i*1.24,-4.06,1.42,.94,.61,.41,sky)
  bake(blimp)
  function update(t,cam,lesson){
    for(const {base,rotor,cars} of wheels){
      base.visible=base.position.distanceToSquared(cam.position)<165000
      if(!base.visible)continue
      rotor.rotation.z=lesson?.angle??Rules.wheel(t,42)
      cars.forEach((cabin,i)=>{
        const a=TAU*i/cars.length
        cabin.position.set(15*cos(a),15*sin(a),0)
        cabin.rotation.z=-rotor.rotation.z
      })
    }
    for(const {railway,train,dir,span,s} of trains){
      railway.visible=Math.abs(railway.position.z-cam.position.z)<350
      train.position.x=lesson?.railX??dir*(Rules.train(t+s*.137+3,14,span)-span/2)
    }
    balloons.forEach(([g,y],i)=>{g.position.y=y+sin(i+t*.48)*1.07;g.rotation.z=.1*sin(t*.36+i)})
    blimp.position.set(-35+sin(t*.053)*52,43+cos(t*.4),-188-3*t%377)
  }
  return {update,wheels,trains}
}
