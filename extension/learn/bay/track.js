'use strict'
function makeRoad(T, math, race, art){
  const {vec,group,box,ball,cyl,beam,strut,sheet,bake,mesh,hoop,PI,random,texture}=art
  // 左右、离水高度、向前距离。用弧长而不是 z 坐标计里程，弯道和坡道也算在 750 米内。
  const knots=[
    [0,5.7,0],[0,5,38],[13,4.8,77],[36,5.8,124],[21,8.5,158],[-18,8.8,202],
    [-35,5,250],[-9,4.5,293],[33,5.7,324],[47,7.8,369],[28,10.8,412],[-22,10,452],
    [-44,5.4,493],[-34,4.8,534],[14,6,578],[41,8.8,614],[34,9.2,649],[5,7.8,685],[-4,6.6,723]
  ].map(([x,y,s])=>vec(x,y,-s))
  const curve=new T.CatmullRomCurve3(knots)
  curve.arcLengthDivisions=4096
  const ratio=race.length/curve.getLength()
  for(const p of knots)p.multiplyScalar(ratio)
  curve.updateArcLengths()
  const length=race.length
  const axisUp=vec(0,1,0)
  let start=0,dir=1
  const pads=[],gates=[]
  function frame(s){
    s=start+s*dir
    const u=math.fraction(race.clamp(s,0,length),length)
    const p=curve.getPointAt(u),f=curve.getTangentAt(u)
    if(s<0||s>length)p.addScaledVector(f,s<0?s:s-length)
    if(dir<0)f.negate()
    const r=vec().crossVectors(f,axisUp).normalize()
    const up=vec().crossVectors(r,f).normalize()
    const at=(x=0,h=0)=>p.clone().addScaledVector(r,x).addScaledVector(up,h)
    return {p,f,r,up,at}
  }
  function place(obj,s,x=0,h=0,flat=false){
    const a=frame(s)
    obj.position.copy(a.at(x,h))
    if(flat)obj.rotation.set(0,Math.atan2(-a.f.x,-a.f.z),0)
    else obj.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(a.r,a.up,a.f.negate()))
    return obj
  }
  const gap=s=>race.gaps.some(([a,b])=>s>=a&&s<b)
  function deck(parent){
    const rng=random(418)
    const wood=[0xf0bd80,0xf6ca92,0xedb97e,0xf3c289,0xf9d297,0xf4c48a,0xe9b57c]
    const steel=0x276186,cream=0xfff5db
    // 同一块板的两端分别贴合路径，内外弯不会开裂。
    function slab(g,from,to,lo,hi,y,c){
      const v=[from.at(lo,y),to.at(lo,y),to.at(hi,y),from.at(hi,y)]
      sheet(g,v.flatMap(p=>p.toArray()),[0,2,1,0,3,2],c)
    }
    for(let start=-24;start<length+30;start+=24){
      const g=group(parent)
      for(let s=start;s<start+24;s++){
        if(gap(s))continue
        const a=frame(s),b=frame(s+1),middle=frame(s+.5)
        slab(g,a,b,-5.34,5.34,-.023,0xad6d4a)
        for(let j=0;j<2;j++){
          const l=j?middle:a,r=j?b:middle,m=frame(s+math.center(j,.5))
          const lt=frame(s+j*.5+.012),rt=frame(s+(j+1)*.5-.012)
          const c=wood[Math.floor(rng()*wood.length)]
          slab(g,lt,rt,-5.19,5.19,0,c)
          const crack=(rng()-.5)*6
          strut(g,l.at(crack,.001),r.at(crack,.001),.012,.002,0xc79668)
          if(rng()<.64){
            const t=s+j*.5+.07+.34*rng(),p=frame(t),x=-4.5+rng()*7.5
            strut(g,p.at(x,.003),p.at(x+rng()*1.35,.003),.028,.005,0xe2a774)
          }
          for(const side of [-1,1]){
            const p=m.at(4.79*side,.003)
            cyl(g,p.x,p.y,p.z,.044,.044,.009,0xb88d65,6)
          }
        }
        for(const side of [-1,1]){
          const x=5.18*side
          const c=Math.floor(s/3)%2?0xff6344:cream
          strut(g,a.at(x,-.065),b.at(x,-.065),.51,.53,c)
          slab(g,a,b,Math.min(x-.26,x+.26),x+.26,.21,c)
          strut(g,a.at(x,-.44),b.at(x,-.44),.44,.39,steel)
          slab(g,a,b,side*4.30,side*4.40,.009,0xfff4ca)
          if(s%4===0){
            const p=a.at(x,.28)
            box(g,p.x,p.y,p.z,.24,.31,.24,steel)
            cyl(g,p.x,p.y+.18,p.z,.08,.11,.11,'!#fff7bb',8)
          }
          if(s%8===0||gap(s-1)||gap(s+1)){
            const p=a.at(side*4.42,-.35)
            cyl(g,p.x,p.y/2-.2,p.z,.34,.45,p.y+.5,0x527b91,8)
            cyl(g,p.x,1,p.z,.49,.53,1.75,0x345875,8)
            cyl(g,p.x,1.8,p.z,.5,.5,.16,0xffca51,8)
            beam(g,vec(p.x,p.y-2.25,p.z),a.at(side*1.22,-.45),.12,steel)
            if(side<0)beam(g,a.at(-5,-.44),a.at(5,-.44),.28,steel)
          }
        }
      }
      bake(g)
    }
    for(const [s] of race.gaps){
      const g=group(parent),parts=[]
      pads.push({g,parts})
      for(let j=0;j<5;j++){
        const base=place(group(g),s-8.5+j*1.67,0,.035)
        parts.push([base,-8.5+j*1.67,0,.035])
        box(base,0,0,0,9.66,.045,1.67,j%2?0x007ab2:0x098cca)
        for(const x of [-3,0,3])for(const k of [-1,1]){
          strut(base,vec(x,.033,-.50),vec(x+k*1.12,.033,.21),.27,.27,'!#8dffff')
        }
        bake(base)
      }
      for(const side of [-1,1]){
        const flag=place(group(g),s-.4,5.25*side)
        parts.push([flag,-.4,5.25*side,0])
        cyl(flag,0,1.77,0,.07,.095,3.74,cream)
        box(flag,side*.48,2.8,0,.96,1.52,.06,0xff673e)
        for(let i=0;i<2;i++)for(const k of [-1,1])
          box(flag,side*.48+k*.15,2.5+i*.55,.05,.44,.11,.02,cream,-k*.63)
        bake(flag)
      }
    }
    for(const s of [-4,75,150,225,300,375,450,525,600,675,746]){
      const g=place(group(parent),s)
      for(const side of [-1,1]){
        const x=side*5.3
        cyl(g,x,2,0,.079,.116,4,cream)
        cyl(g,x,1.1,0,.134,.134,1.3,0x1d76a4)
        ball(g,x,4.08,0,.13,.15,.13,0xffbe52,8)
        const v=[]
        for(let j=0;j<=6;j++){
          const p=j/6,z=.28*Math.sin(p*6)
          v.push(x+side*p*1.55,4-.16*p,z,x+side*p*1.55,2.74+.36*p,z)
        }
        const ix=[]
        for(let i=0;i<12;i+=2)ix.push(i,i+1,i+2,i+1,i+2,i+3)
        sheet(g,v,ix,side>0?0xf94d42:0x00bccf)
      }
      bake(g)
    }
    // 起终点的格纹、两侧扬起的彩带和终点门。
    for(const s of [0,750]){
      const g=place(group(parent),s)
      gates.push(g)
      for(let i=0;i<20;i++)for(let j=0;j<2;j++)box(g,(i-9.5)*.48,.012,-.48*j,.48,.006,.48,(i+j)%2?0xfff9e8:0x214063)
      if(s>0){
        for(const side of [-1,1]){
          const x=side*5.55
          cyl(g,x,3.4,0,.18,.32,7,steel)
          for(let i=0;i<4;i++)cyl(g,x,1.15+i*.83,0,.34,.34,.48,i%2?cream:0xff6453)
          for(let i=0;i<4;i++)ball(g,x+side*(.34+i*.32),6.1+(i%2),0,.53,.69,.53,[0xffb13b,0xff5d41,0xffffff,0x16c7d3][i])
        }
        box(g,0,6.56,0,11.5,1.9,.4,0x1b4269)
        for(let i=0;i<28;i++)box(g,(i-13.5)*.4,7.46,.24,.4,.32,.08,i%2?cream:steel)
        const map=texture(1024,128,(ctx,w,h)=>{
          ctx.fillStyle='#113351';ctx.fillRect(0,0,w,h);ctx.fillStyle='#fff9e5';ctx.font='italic 900 96px system-ui';ctx.textAlign='center';ctx.fillText('F I N I S H',w/2,99)
        })
        mesh(g,new T.PlaneGeometry(11.4,1.425),new T.MeshBasicMaterial({map}),0,6.5,.23)
      }
      bake(g)
    }
    for(const s of [20,107,204,275,387,448,579,653,729]){
      const g=place(group(parent),s)
      for(const k of [-1,1]){
        cyl(g,k*5.6,3.48,0,.075,.12,7,0x23769a)
        ball(g,k*5.6,7.1,0,.17,.18,.17,0xfcae47,8)
      }
      function rope(x){return 5.94+.032*x*x}
      for(let i=0;i<22;i++){
        const x=(i-11)*.51,y=rope(x),y2=rope(x+.51)
        beam(g,vec(x,y,0),vec(x+.51,y2,0),.019,cream,.019,4)
        sheet(g,[x+.04,y,0,x+.47,y2,0,x+.24,y-.61,.14],[0,1,2],[0xff583e,0xffc439,0xfffada,0x00b4c2,0x1670bd][i%5])
      }
      bake(g)
    }
  }
  // 桥、岛屿、火车只建一次。选关时重定位跳台和起终点，不复制场景。
  function select(level){
    start=level.start;dir=level.direction
    pads.forEach(({g,parts},i)=>{
      g.visible=!!level.gaps[i]
      if(g.visible)for(const [obj,off,x,h] of parts)place(obj,level.gaps[i][0]+off,x,h)
    })
    place(gates[0],0);place(gates[1],level.length)
  }
  return {frame,place,deck,curve,gap,select}
}
