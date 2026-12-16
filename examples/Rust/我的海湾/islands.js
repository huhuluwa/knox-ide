'use strict'
function buildIslands(scene,T,A,water){
  const {group,vec,bake,ball,gem,box,cyl,hoop,beam,sheet,mesh,PI,TAU,sin,cos}=A
  const rand=A.random(1923),pick=a=>a[Math.floor(rand()*a.length)]
  const cream=0xfff6d9,red=0xf05339,blue=0x166a90,navy=0x22445d
  const tiles=[0xea5b38,0xd7403b,0x17b1a7,0x2377b6,0xff9233]
  const greens=[0x31a968,0x63b941,0x009673,0x74cd61,0x109b72]
  function palm(g,x,y,z,h=4){
    const p=group(g,x,y,z);p.rotation.y=rand()*TAU;p.scale.setScalar(h/5)
    const curve=i=>vec(.013*i*i,.59*i,0)
    for(let i=0;i<8;i++)beam(p,curve(i),curve(i+1),.21-i*.012,i%2?0xbb7440:0xde914b,.16-i*.01,6)
    const head=group(p,.83,4.67,0)
    for(let j=0;j<11;j++){
      const leaf=group(head)
      leaf.rotation.y=j*2.4
      leaf.rotation.z=j<6?.21+rand()*.24:-.26+rand()*.32
      const len=j<6?1.84:2.4
      const verts=[],tri=[]
      for(let i=0;i<=6;i++){
        const f=i/6,w=sin(PI*f)*.47,y=sin(PI*f)*.75-f*.45
        verts.push(f*len,y-w*.42,w,f*len,y,0,f*len,y-w*.42,-w)
        const b=i*3
        if(i)tri.push(b-3,b,b+1,b-3,b+1,b-2,b-2,b+1,b+2,b-2,b+2,b-1)
      }
      sheet(leaf,verts,tri,pick(greens))
    }
    for(let j=0;j<3;j++)ball(head,.22*cos(j*2),-.2,.22*sin(j*2),.17,.21,.17,0x997236,7)
  }
  function house(g,x,y,z,k=1,angle=0){
    const home=group(g,x,y,z);home.scale.setScalar(k);home.rotation.y=angle
    const h=2.5+rand()*2.8,tile=pick(tiles),wall=pick([0xffe5bb,cream,0xffbe72,0xfea594,0x94e1d0,0xfff4da])
    box(home,0,h/2,0,4,h,3,wall)
    box(home,0,.22,0,4.15,.44,3.18,0xe48a57)
    box(home,0,h,0,4.35,.26,3.37,cream)
    const roof=cyl(home,0,h+.7,0,.53,3.08,1.45,tile,4);roof.rotation.y=PI/4;roof.scale.z*=.79
    box(home,1.13,h+1.1,.18,.5,1.3,.57,wall)
    box(home,1.13,h+1.73,.18,.64,.22,.65,tile)
    for(const k of [-1,1]){
      for(let i=-1;i<2;i++){
        box(home,i*1.25,h-.86,k*1.526,.72,1.25,.085,cream)
        box(home,i*1.25,h-.82,k*1.59,.52,.94,.09,blue)
        box(home,i*1.25,h-.79,k*1.66,.58,.065,.06,0x8cd9e1)
      }
      box(home,2.02*k,h-.91,0,.08,1.2,1,blue)
    }
    box(home,0,.95,1.56,.9,1.9,.14,navy)
    for(let i=-2;i<=2;i++){
      const aw=box(home,i*.49,1.92,1.94,.49,.16,.9,i%2?cream:tile)
      aw.rotation.x=.28
    }
  }
  function lighthouse(g,x,y,z,scale){
    const tower=group(g,x,y,z);tower.scale.setScalar(scale)
    cyl(tower,0,.5,0,2.5,3.15,1,navy,16)
    for(let i=0;i<5;i++){
      cyl(tower,0,1.93+1.86*i,0,2.24-.213*(i+1),2.24-.213*i,1.86,i%2?red:cream,22)
      for(let j=0;j<4;j++)if((i+j)%2===0){
        const detail=group(tower);detail.rotation.y=j*PI/2
        box(detail,0,1.94+i*1.86,2.18-i*.213,.45,.89,.1,navy)
      }
    }
    cyl(tower,0,10.49,0,2.03,1.26,.46,navy,20)
    cyl(tower,0,11.8,0,1.12,1.12,2.3,'!#ffdd78',16)
    for(let i=0;i<10;i++){
      const post=group(tower);post.rotation.y=i*PI/5
      cyl(post,1.16,11.89,0,.064,.064,2.58,navy,6)
      cyl(post,1.92,11.15,0,.046,.046,.88,navy,6)
    }
    hoop(tower,0,11.56,0,1.91,.056,navy,24).rotation.x=PI/2
    cyl(tower,0,13.55,0,.1,1.79,1.65,red,16)
    cyl(tower,0,14.78,0,.044,.073,1.1,navy)
    ball(tower,0,15.37,0,.21,.21,.21,0xffcd60)
    sheet(tower,[0,15.3,0,1.43,14.96,0,0,14.49,0],[0,1,2],red)
    house(g,x+2.34*scale,y,z+1.2*scale,scale*.7,-.45)
  }
  function umbrella(g,x,y,z,c){
    const u=group(g,x,y,z);u.rotation.y=rand()*PI
    cyl(u,0,1.22,0,.04,.065,2.47,0xbd7d4b,6)
    const point=a=>[1.66*cos(a),2.22,1.66*sin(a)]
    for(let i=0;i<10;i++)sheet(u,[0,2.92,0,...point(i*PI/5),...point((i+1)*PI/5)],[0,1,2],i%2?cream:c)
    box(u,0,.22,.63,.87,.1,1.74,c).rotation.x=-.13
  }
  function island(x,z,r,kind,rot=0){
    const g=group(scene,x,0,z)
    g.rotation.y=rot
    const height=r<14?1.25:2.3
    const sand=0xffd68e
    cyl(g,0,height/2-.18,0,r*.83,r,height+.47,sand,28)
    cyl(g,0,.4,0,r*.97,r*1.03,.64,0xffe7ac,28)
    cyl(g,0,.06,0,r*1.13,r*1.19,.23,0x36d3c9,28)
    const foam=water.ripple(scene,x,z,r*1.07,r*1.07)
    foam.position.y=.222
    const green=kind!=='beach'
    if(green)cyl(g,0,height+.24,-r*.17,r*.59,r*.69,.78,0x81cf62,22)
    if(kind==='tower')lighthouse(g,0,height+.61,-.5,Math.min(1.4,.111*r))
    if(kind==='village'||kind==='hill'){
      const tier=kind==='hill'?3:2
      for(let layer=0;layer<tier;layer++){
        const s=r*(.47-.125*layer),h=r*.16,y=height+.47+h*(layer+.5),z=-r*(.29+.075*layer)
        cyl(g,0,y,z,s*.96,s*1.05,h+.18,0xd7a075,11)
        cyl(g,0,y+h/2,z,s,s*.99,.7,0x85cc59,11)
        const count=5-layer
        for(let j=0;j<count;j++){
          const a=(j/(count-1)-.5)*PI*1.4
          house(g,s*.74*sin(a),y+h/2+.3,z+cos(a)*s*.78,.65+rand()*.43,a)
        }
      }
      for(let j=-2;j<=2;j++)house(g,j*r*.25,height+.46,r*(.34-rand()*.17),.7+rand()*.3,j*.19)
    }
    for(let i=0;i<Math.ceil(r*.63);i++){
      const a=rand()*TAU
      if(i%3===0)gem(g,r*.9*cos(a),.57,r*.9*sin(a),1+rand()*2,1+rand()*1.45,2.1,pick([0xb67d61,0xc38b58,0xe7b478]))
      if(kind!=='tower'||i>2)palm(g,r*.71*cos(a),height-.13,r*.71*sin(a),2.7+rand()*3)
      if(green)for(let l=0;l<2;l++)gem(g,(.45+rand()*.2)*r*cos(a),height+.83,(.4+rand()*.22)*r*sin(a),2,1.24+rand(),1.85,pick(greens))
    }
    if(kind==='beach'||kind==='village'){
      for(let j=-1;j<=1;j++)umbrella(g,j*r*.33,height+.02,r*.59,pick(tiles))
    }
    bake(g)
  }
  // 通过赛道留出的视线依次看到灯塔、岛城、绵延的浅滩。
  const isles=[
    [29,-38,13,'tower',-.6],[-47,-14,17,'beach'],[-73,-89,32,'village',1.2],
    [83,-91,29,'village',-.8],[7,-124,10,'beach'],[-84,-160,24,'hill',.74],
    [90,-201,32,'hill',-1],[22,-202,20,'village',-.74],[-65,-229,17,'tower',.6],
    [56,-248,11,'beach'],[-46,-298,30,'village',.7],[92,-316,25,'tower'],
    [4,-319,16,'beach'],[-108,-375,45,'hill',1.9],[85,-395,29,'hill',-1.4],
    [38,-400,15,'beach'],[-83,-454,27,'village',1.4],[10,-441,22,'village',-.49],
    [84,-492,25,'beach'],[-47,-525,31,'hill',1.4],[5,-537,13,'tower'],
    [73,-584,17,'village',-1.5],[-66,-601,25,'beach'],[37,-651,22,'village',-1],
    [-22,-684,34,'tower',.4],[-114,-712,26,'hill',.8]
  ]
  for(const args of isles)island(...args)
  const mills=[]
  function windmill(g){
    cyl(g,0,2.35,0,1.07,1.72,4.7,cream,10)
    cyl(g,0,5.36,0,.04,1.66,1.87,red)
    box(g,0,.72,1.59,.78,1.44,.24,blue)
    const wheel=group(g,0,4.23,1.74)
    for(let i=0;i<4;i++){
      const blade=group(wheel);blade.rotation.z=i*PI/2
      box(blade,0,1.88,0,.09,3.68,.12,0x8c593f)
      box(blade,.34,2.43,0,.58,2.61,.12,cream)
      box(blade,.34,3.47,.078,.56,.16,.04,0xf45b3c)
    }
    ball(wheel,0,0,0,.32,.32,.29,0xffb63f)
    mills.push(bake(wheel));g.remove(wheel)
    return wheel
  }
  const floating=[]
  for(const [x,y,z,k] of [[-61,35,-119,1.22],[67,32,-180,1.15],[19,28,-291,.79],[-83,40,-334,1.49],[-4,33,-410,.86],[78,35,-555,1.16],[-45,31,-642,1.42]]){
    const g=group(scene,x,y,z);g.scale.setScalar(k)
    cyl(g,0,-4.2,0,6.25,.54,9,0xc98860,8)
    cyl(g,0,-.26,0,6.34,5.42,1.67,0x65c760,10)
    for(let i=0;i<8;i++){
      const a=i*PI/4
      gem(g,4.35*cos(a),-2,4.35*sin(a),1.65,2+rand()*3,1.9,0xe9ae71)
      gem(g,4.36*cos(a),.42,4.36*sin(a),1.9,1.1,1.8,pick(greens))
    }
    palm(g,-3,.54,-1,4);palm(g,3,.54,0,5.3)
    const wheel=windmill(g)
    bake(g);g.add(wheel)
    floating.push([g,y])
  }
  const boats=[]
  function sailboat(x,z,size,angle){
    const ship=group(scene,x,.36,z)
    ship.rotation.order='YXZ';ship.rotation.y=angle;ship.scale.setScalar(size)
    const c=pick(tiles)
    cyl(ship,0,0,0,1,.67,.81,blue,10).scale.z*=2.65
    cyl(ship,0,.43,0,1.06,1,.2,cream,10).scale.z*=2.65
    box(ship,0,.74,.16,1.16,.53,1.42,c)
    cyl(ship,0,3.6,0,.04,.073,6.37,0xa56941,6)
    sheet(ship,[0,6.52,0,0,1.26,0,.38,1.26,2.34,.49,3.95,1.3],[0,1,3,1,2,3],cream)
    sheet(ship,[0,5.99,-.15,0,1.24,-.15,.32,1.24,-2.09],[0,1,2],c)
    sheet(ship,[0,6.83,0,0,6.24,0,0,6.4,.96],[0,1,2],red)
    bake(ship)
    const ring=water.ripple(scene,x,z,size*2.92,size*1.36);ring.rotation.z=angle+PI/2
    boats.push([ship,ring])
  }
  for(const p of [[-11,-28,1.05,.95],[16,-19,.68,-.86],[36,-70,.9,.36],[-10,-142,1.2,-1.4],[33,-165,1.25,.84],[-49,-190,.8,1.52],[-11,-213,.76,1.1],[23,-237,.85,1.96],[26,-298,.63,.75],[74,-359,.96,.88],[-33,-360,.9,-1.4],[-55,-398,1.3,.68],[-11,-418,.7,.76],[-42,-480,.78,1.45],[55,-512,1.12,1.6],[-14,-556,1.5,.7],[62,-552,.81,2.1],[4,-568,.79,-.83],[-25,-618,1.1,1.26]])sailboat(...p)
  function update(t){
    mills.forEach(m=>m.rotation.z=-t*.59)
    floating.forEach(([g,y],i)=>g.position.y=y+sin(i+t*.52)*.57)
    boats.forEach(([ship,ring],i)=>{
      ship.position.y=.36+sin(t*1.56+i)*.092
      ship.rotation.z=sin(i+t)*.088;ship.rotation.x=cos(i+t*.83)*.043
      ring.scale.x=ship.scale.x*(2.97+.21*sin(i+2*t))
    })
  }
  return {update,isles,palm}
}
