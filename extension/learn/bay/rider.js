'use strict'
// 岚是一名海湾信使。脚固定在悬浮板上，膝盖的位置由脚踝和髋部共同决定。
function makeRider(scene,T,A){
  const {vec,PI,TAU,sin,cos,group,box,cyl,ball,beam,hoop,tube,badge,mesh,bake,glow,shade}=A
  const coral=0xf44028,orange=0xff8024,gold=0xffb821,mint=0x00c4bd,teal=0x007d92,navy=0x132746
  const white=0xfff7da,sky='!#affffe',skin=0xf6ad78,hair=0x4c2830,hair2=0x763423
  const root=group(scene),pivot=group(root),turn=group(pivot),deck=group(turn)
  const shadow=shade(root,0,.041,0,1.96,3.75,.66)
  const tips=[]
  // 用一系列逐渐收尖的截面构造上翘的板头，避免把滑板画成一块长方体。
  const outline=[[-1.13,.06,.174],[-1.0,.27,.089],[-.72,.34,.02],[-.33,.31,0],[.21,.29,0],[.76,.39,.045],[.965,.31,.102]]
  function layer(h,thickness,color,w=1){
    const vs=[],ix=[]
    for(const [z,r,y] of outline){
      const b=vs.length/3
      for(const dy of [0,-thickness])for(const k of [-1,1])vs.push(k*r*w,y+dy+h,z)
      if(b){
        for(const [u,v] of [[0,1],[2,0],[1,3],[3,2]])ix.push(b-4+u,b+u,b+v,b-4+u,b+v,b-4+v)
      }
      if(b===0)ix.push(b,b+2,b+1,b+2,b+3,b+1)
      if(b===4*(outline.length-1))ix.push(b,b+1,b+2,b+2,b+1,b+3)
    }
    A.sheet(deck,vs,ix,color)
  }
  layer(0,.101,navy);layer(.033,.033,sky,1.014);layer(.085,.055,coral,1.04);layer(.092,.006,0x133757,.73)
  for(const k of [-1,1]){
    box(deck,k*.171,.098,0,.026,.016,1.03,mint)
    const jet=group(deck,k*.302,.025,.686)
    cyl(jet,0,0,0,.118,.128,.48,navy,14).rotation.x=PI/2
    for(const [z,r,c] of [[.07,.132,white],[.18,.14,teal],[.25,.11,sky]])cyl(jet,0,0,z,r,r,.07,c,14).rotation.x=PI/2
    box(jet,k*.097,.105,.015,.044,.178,.34,orange).rotation.x=-.39
  }
  bake(deck)
  for(const k of [-1,1]){
    const g=glow(turn,k*.302,.02,1.006,.55,.52,0x00ffff,.85)
    const flame=ball(turn,k*.302,.02,1.02,.072,.072,.28,sky,10)
    tips.push([g,flame])
  }
  const body=group(turn,0,.727,0)
  const coat=group(body)
  const legs=[],arms=[]
  for(const k of [-1,1]){
    const boot=group(turn,k*.099,.18,k*.39)
    boot.rotation.y=.63-k*.16
    ball(boot,0,-.009,-.033,.13,.08,.208,navy)
    ball(boot,0,.021,-.048,.132,.074,.21,white)
    ball(boot,0,.064,-.04,.128,.098,.194,coral)
    ball(boot,0,.06,-.144,.118,.071,.114,white)
    cyl(boot,0,.115,.015,.111,.119,.123,teal)
    for(let j=0;j<2;j++)box(boot,0,.129,-.08-.046*j,.188,.022,.026,white,.02)
    bake(boot)
    const thigh=cyl(turn,0,0,0,.119,.103,1,0x263453,14)
    const shin=cyl(turn,0,0,0,.097,.086,1,navy,14)
    const pad=group(turn)
    ball(pad,0,0,0,.12,.128,.12,0x243954)
    ball(pad,-.04,.004,-.07,.107,.11,.088,teal)
    ball(pad,-.057,.006,-.1,.086,.079,.067,0xffc63b)
    bake(pad)
    legs.push({k,thigh,shin,pad,ankle:vec(k*.099,.307,k*.39)})
  }
  ball(coat,0,-.026,0,.226,.178,.189,navy,18)
  cyl(coat,0,.084,0,.225,.239,.112,teal,18)
  cyl(coat,0,.235,0,.226,.242,.356,gold,18)
  ball(coat,0,.345,0,.258,.174,.206,orange,18)
  cyl(coat,0,.138,0,.239,.241,.038,white,20)
  box(coat,0,.27,-.231,.04,.352,.024,0xf29632)
  box(coat,0,.28,-.248,.019,.351,.01,white)
  for(const k of [-1,1]){
    tube(coat,[[k*.138,.083,-.178],[k*.179,.34,-.166],[k*.159,.489,.033],[k*.187,.166,.175]],.028,navy)
    box(coat,k*.17,.247,-.17,.071,.082,.049,white)
    const arm=group(body,k*.224,.374,-.012)
    const upper=group(arm)
    ball(upper,0,-.104,0,.143,.192,.134,gold,16)
    cyl(upper,0,-.21,0,.131,.122,.066,white)
    bake(upper)
    const fore=group(arm,0,-.24,0)
    ball(fore,0,-.077,0,.111,.134,.114,orange)
    cyl(fore,0,-.163,0,.12,.113,.076,teal)
    cyl(fore,0,-.208,0,.112,.108,.031,white)
    ball(fore,0,-.272,0,.095,.115,.094,navy)
    ball(fore,-k*.053,-.264,-.058,.063,.068,.06,0x183658,10)
    ball(fore,k*.043,-.273,0,.071,.083,.075,mint)
    bake(fore)
    arms.push({k,arm,fore})
  }
  // 背包上的信封是从背面辨认角色的标记。
  ball(coat,0,.278,.204,.223,.248,.136,navy,18)
  box(coat,0,.265,.304,.338,.312,.121,teal)
  box(coat,0,.271,.371,.283,.189,.034,white)
  for(const k of [-1,1])box(coat,k*.066,.312,.391,.167,.019,.012,coral,.55*k)
  badge(coat,0,.263,.394,5,.049,.031,.014,0xf6a91f,.003)
  cyl(coat,0,.476,0,.14,.138,.181,skin)
  for(let j=0;j<3;j++)hoop(coat,0,.467+.038*j,0,.21-j*.009,.058,j===1?0xff5032:coral,28).rotation.x=PI/2+j*.088
  bake(coat)
  const head=group(body,0,.828,-.032),face=group(head)
  ball(face,0,.018,0,.389,.402,.366,hair,30)
  ball(face,0,-.063,-.11,.354,.34,.326,skin,32)
  ball(face,0,-.155,-.427,.033,.027,.024,0xe8895b)
  const eyes=[]
  for(const k of [-1,1]){
    const eye=group(head,k*.149,-.11,-.403)
    eye.rotation.y=-k*.375
    ball(eye,0,0,0,.07,.098,.023,white,18)
    ball(eye,-.004*k,.01,-.016,.058,.088,.019,0x2f1c2b,18)
    ball(eye,0,-.016,-.026,.044,.055,.012,0x0a7685,16)
    ball(eye,-.003,.013,-.035,.035,.056,.009,0x132541,14)
    ball(eye,.02,.046,-.046,.018,.022,.006,'!#ffffff')
    ball(eye,-.022,-.029,-.045,.009,.012,.004,'!#d4ffff')
    tube(eye,[[-.063,.038,-.024],[-.025,.09,-.024],[.038,.084,-.024],[.069,.044,-.021]],.01,hair,9)
    bake(eye);eyes.push(eye)
    ball(face,.213*k,-.196,-.341,.066,.023,.016,0xf48869).rotation.y=-k*.59
    ball(face,.301*k,-.047,-.232,.071,.186,.071,hair2,14).rotation.z=-k*.17
    ball(face,.251*k,-.235,.078,.137,.193,.142,hair,14).rotation.z=k*.36
    ball(face,.311*k,-.38,.142,.092,.127,.087,hair2).rotation.z=k*.52
    ball(face,.235*k,-.362,.171,.116,.062,.103,mint,12)
    ball(face,k*.153,.045,-.383,.069,.018,.025,hair).rotation.z=k*.11
  }
  tube(face,[[-.067,-.222,-.394],[-.033,-.238,-.392],[.016,-.242,-.39],[.066,-.218,-.393]],.009,0x7c383b,10)
  for(let i=-2;i<=2;i++){
    const k=i/2
    const fringe=ball(face,k*.214,.128+Math.abs(i)*.014,-.364+.057*k*k,.095,.15+(i===1?.054:0),.068,i%2?hair2:hair,16)
    fringe.rotation.z=-.49
  }
  // 半盔、护目镜、两侧的信使羽片。
  mesh(face,new T.SphereGeometry(.443,36,22,0,TAU,0,PI*.573),teal,0,.086,.003)
  mesh(face,new T.SphereGeometry(.45,36,22,0,TAU,0,PI*.527),mint,0,.09,.003)
  hoop(face,0,.048,.003,.44,.028,white,48).rotation.x=PI/2
  for(let i=-1;i<=1;i++){
    const stripe=[]
    for(let j=0;j<=22;j++){
      const a=j*PI/22
      stripe.push([i*.046,.087+.449*sin(a),.449*cos(a)])
    }
    tube(face,stripe,i===0?.031:.014,i===0?white:gold,28,7)
  }
  ball(face,0,.258,-.354,.346,.106,.06,navy,20)
  for(const k of [-1,1]){
    const lens=group(face,k*.166,.267,-.349)
    lens.rotation.y=-k*.394;lens.rotation.x=.35
    for(const [z,w,c] of [[0,.163,navy],[-.024,.147,gold],[-.043,.122,0x10405c],[-.056,.108,0x157593]]){
      ball(lens,0,0,z,w,w*.93,.053,c,20)
    }
    ball(lens,-.032,.043,-.106,.043,.021,.006,'!#b7ffff',12).rotation.z=.82
    const ear=group(face,k*.418,-.013,.005)
    for(const [x,w,c] of [[0,.158,navy],[.043,.14,white],[.076,.106,orange],[.101,.066,gold]]){
      cyl(ear,k*x,0,0,w,w,.059,c,20,PI/2)
    }
    for(let i=0;i<3;i++){
      const wing=ball(ear,k*.081,.068+i*.037,.198-i*.02,.031,.051,.143+i*.029,i===1?0xffda7b:white,12)
      wing.rotation.x=-.36-i*.19
    }
  }
  badge(face,0,.194,.453,4,.092,.043,.016,gold,.01).rotation.x=-.18
  bake(face)
  const scarf=[]
  let end=group(body,-.096,.491,.191)
  for(let i=0;i<10;i++){
    const seg=group(end,0,0,i===0?0:.128)
    box(seg,0,0,.064,.178-.005*i,.034,.152,i===7?gold:i===8?white:coral)
    scarf.push(seg);end=seg
  }
  const up=vec(0,1,0)
  function link(m,a,b){
    m.position.lerpVectors(a,b,.5)
    const d=vec().subVectors(b,a)
    m.scale.y=d.length()+.012
    m.quaternion.setFromUnitVectors(up,d.normalize())
  }
  function pose(t,p,look=0,power=0,lessonHeight,still=false){
    const lean=p.vx/10,air=Math.min(1,p.h*1.3)
    const load=p.load?1-p.load/BayRace.pressTime:Math.max(0,p.thrust/.075)
    const age=.36-p.land
    const crush=p.land?p.impact*Math.exp(-10*age)*sin(age*27)*1.67:0
    const pitch=Math.max(-1,Math.min(1,p.vy/10))
    const hit=p.crash
    const q=hit&&!still?Math.max(0,hit.age-.058):0
    const recoil=hit?Math.min(1,q*2.32):0
    const tumble=hit?hit.side*recoil:0
    const bounce=hit?Math.max(0,(4+hit.speed*.069)*q-11*q*q):0
    const flip=p.trick?TAU*(.5-.5*cos(PI*Math.min(1,p.air/.97))):0
    const lift=lessonHeight??Rules.hover(t)
    pivot.position.set(tumble*.65,lift+p.h*(1-recoil)+bounce-.11*load-.082*crush+.26*recoil,1.77*recoil)
    pivot.rotation.z=-lean*(.225+air*.12)+sin(1.9*t)*.016+.97*tumble
    pivot.rotation.x=.046*cos(3*t)+air*(.075+.27*pitch)-.097*crush+.105*load-.48*recoil
    turn.rotation.y=look*2.55+flip-.17*lean
    shadow.visible=!p.level.gaps.some(([a,b])=>p.s>=a&&p.s<=b)
    shadow.position.z=1.77*recoil;shadow.position.x=.65*tumble
    shadow.material.opacity=.64/(1+.96*p.h+bounce)
    shadow.scale.set(1.94+p.h*.27,3.6+p.h*.36,1)
    const crouch=.122*air+.068*power+.21*crush+.217*load+.025*sin(t*4)+.09*recoil
    body.position.set(.068*lean,.789-crouch,.047-crouch*.5)
    body.rotation.set(-.16-.23*power+.17*look-.26*load-.23*crush+.24*recoil,-.54+.18*lean-.14*air,-.108*lean-.32*tumble)
    head.rotation.set(.084+.12*power+.05*sin(t*2.6)-.14*pitch+.14*load,.57+.36*look-.29*lean+.055*sin(t*2),.056*sin(t*1.7)-lean*.16-.18*tumble)
    eyes.forEach(e=>e.scale.y=Math.min(1,.05+Math.abs((t+.91)%3.8-1.9)*17))
    for(const {k,arm,fore} of arms){
      arm.rotation.set(.21+k*.19-.87*power+.37*air-.49*load+.4*crush,k*.12,k*(.71+.68*air+.16*sin(t*3+k)-.18*look+.69*recoil)-lean*.26)
      fore.rotation.set(.64+.23*k+.38*load-.39*air,-.18*k,k*.24)
    }
    for(const {k,ankle,thigh,shin,pad} of legs){
      const hip=vec(k*.124,0,.063*k).applyEuler(body.rotation).add(body.position)
      const knee=pad.position.lerpVectors(ankle,hip,.5)
      const bend=Math.sqrt(Math.max(.004,.33**2-hip.distanceToSquared(ankle)*.25))
      knee.x+=k*.031-.55*bend
      knee.z-=.78*bend
      link(thigh,hip,knee);link(shin,knee,ankle)
    }
    scarf.forEach((m,i)=>{
      const a=t*7-i*.77
      m.rotation.x=.106*sin(a)+(i===0?.46-.25*power-.33*pitch:.003)
      m.rotation.y=(i===0?-.35-.42*lean:.008)+.108*cos(a)
      m.rotation.z=.1*sin(a*.7)+(i===0?.63:0)
    })
    for(const [g,m] of tips){
      m.scale.z=(.22+power*.39)*(.91+.16*sin(t*30))
      m.position.z=.952+m.scale.z*.7;g.material.opacity=.62+.36*power
    }
  }
  return {root,pose}
}
