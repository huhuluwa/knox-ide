'use strict'
function makeSea(scene,T,A,road){
  const {PI,TAU,random,sin,cos,vec,ball,group,bake,box,gem,mesh,sheet}=A
  const rng=random(506)
  scene.background=new T.Color(0xc9edff)
  scene.fog=new T.FogExp2(0xc2e6f9,.0046)
  const light=new T.DirectionalLight(0xffefcf,2.03)
  light.position.set(-70,110,34)
  const hemi=new T.HemisphereLight(0xfffaff,0xb0c8ec,2.03)
  scene.add(light,hemi)
  const back=new T.DirectionalLight(0xfff8de,.48)
  back.position.set(0,45,-110);scene.add(back)
  const clock={value:0}
  const atmosphere={horizon:{value:new T.Color()},zenith:{value:new T.Color()},sun:{value:vec()},night:{value:0},
    deep:{value:new T.Color()},shoal:{value:new T.Color()},time:clock}
  function lighting(mood){
    const [low,high,sea1,sea2,tint,x,y,night]=[
      [0xd1efff,0x0b79ed,0x0586d6,0x11dbdd,0xffefcf,-.59,.41,0],
      [0xb5fff0,0x147dd7,0x006eaa,0x13d5b1,0xfff3d2,.82,.37,0],
      [0xffb882,0x7546c8,0x434799,0x299fc0,0xffb468,.23,.206,.14],
      [0xe6aeed,0x293270,0x23327a,0x199fc2,0xffafac,-.76,.225,.48],
      [0x5163ab,0x080d36,0x05173f,0x0b608e,0x9fbaff,.19,.37,1],
      [0xffdbaf,0x3284dc,0x1767af,0x00cfc6,0xffc779,-.19,.19,.035]
    ][mood]
    const {horizon,zenith,deep,shoal,sun}=atmosphere
    for(const [u,c] of [[horizon,low],[zenith,high],[deep,sea1],[shoal,sea2]])u.value.setHex(c).convertLinearToSRGB()
    sun.value.set(x,y,mood===1||mood===3?1:-1).normalize()
    atmosphere.night.value=night
    scene.fog.color.setHex(low);scene.background.setHex(low)
    light.color.setHex(tint);light.intensity=2.03-.52*night
    hemi.color.setHex(night>.8?0x94b0f3:low);hemi.intensity=2.12-.82*night
    hemi.groundColor.setHex(night>.4?0x8395c1:0xb0c8ec)
    back.intensity=.48+.54*night
  }
  lighting(0)
  const sky=mesh(scene,new T.SphereGeometry(350,48,24),new T.ShaderMaterial({
    uniforms:atmosphere,side:T.BackSide,depthWrite:false,fog:false,
    vertexShader:`varying vec3 dir;
      void main(){ dir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader:`varying vec3 dir;
      uniform vec3 horizon,zenith,sun;
      uniform float night;
      void main(){
        vec3 d=normalize(dir);
        float a=max(0.,d.y);
        vec3 col=mix(horizon,zenith,pow(smoothstep(0.,.85,a),.49));
        vec2 star=d.xz/max(.05,d.y+.3)*78.;
        float noise=fract(sin(dot(floor(star),vec2(16.54,71.42)))*48718.18);
        col+=night*step(.973,noise)*smoothstep(.07,.28,a)*(1.-smoothstep(.02,.17,length(fract(star)-.5)));
        float edge=distance(d,sun);
        col+=mix(vec3(.62,.33,.09),vec3(.17,.33,.56),night)*exp(-edge*6.5);
        col+=vec3(.45,.3,.25)*exp(-edge*20.);
        col=mix(col,vec3(1.,1.,.91),1.-smoothstep(.067,.069,edge));
        gl_FragColor=vec4(col,1.);
      }`
  }))
  sky.renderOrder=-100
  const waterGeo=new T.PlaneGeometry(2050,2200,260,300)
  waterGeo.rotateX(-PI/2)
  const sea=mesh(scene,waterGeo,new T.ShaderMaterial({
    uniforms:atmosphere,
    vertexShader:`uniform float time;
      varying vec3 wp;
      void main(){
        vec3 w = (modelMatrix * vec4(position,1.)).xyz;
        w.y = .05*sin(.43*w.x + time)+.04*cos(.52*w.z + time*.79);
        wp=w;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
      }`,
    fragmentShader:`uniform float time,night;
      uniform vec3 deep,shoal,horizon,sun;
      varying vec3 wp;
      float hash(vec2 p){
        vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
        p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
                   mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }
      void main(){
        vec3 eye=cameraPosition-wp;
        float dist=length(eye);
        eye=normalize(eye);
        vec2 q=wp.xz*vec2(.33,1.13);
        float t=time*.53;
        float swell=noise(wp.xz*.069+vec2(t*.17,0.));
        float inner=sin(q.y*.71+t)*.3+cos(q.x*.7+t)*.25;
        q.y+=inner;
        float a=noise(q+vec2(0.,t));
        float b=noise(2.1*q-vec2(t*.41,t));
        float c=noise(q*vec2(3.7,5.6)+vec2(t*.5,t*1.6));
        float waves=.48*a+.36*b+.16*c;
        float lift=smoothstep(.13,1.,eye.y*.8+swell*.62);
        vec3 col=mix(deep,shoal,lift);
        col+=waves*vec3(.06,.13,.15)*(1.-.6*night);
        float fres=pow(1.-max(0.,eye.y),4.);
        col=mix(col,horizon,fres*.36);
        float rim=smoothstep(.71,.79,waves);
        float light=pow(max(0.,dot(vec3(-sun.x,sun.y,-sun.z),eye)),21.);
        col+=mix(vec3(.42,.224,.084),vec3(.14,.25,.44),night)*light;
        float glint=smoothstep(.745-light*.18,.806-light*.15, .52*b+.48*c);
        float shine=max(rim*.60,glint)*(1.-smoothstep(5.,165.,dist));
        col=mix(col,mix(vec3(.97,1.,1.),vec3(.27,.76,1.),night),shine);
        col=mix(col,horizon,1.-exp(-.000020*dist*dist));
        gl_FragColor=vec4(col,1.);
      }`
  }),0,0,-310)
  // 含波峰在内，海面最高 9 厘米。水上暗纹保持在它上方。
  const dark=new T.MeshBasicMaterial({color:0x16488e,transparent:true,opacity:.22,depthWrite:false,side:T.DoubleSide})
  const strips=[],tri=[]
  for(let s=-18;s<783;s+=2){
    if(road.gap(s))continue
    const index=strips.length/3
    for(const frame of [road.frame(s),road.frame(s+2)]){
      for(const k of [-1,1]){
        const p=frame.at(k*5.15)
        strips.push(p.x+.62*p.y,.103,p.z-.3*p.y)
      }
    }
    tri.push(index,index+1,index+2,index+1,index+3,index+2)
  }
  sheet(scene,strips,tri,dark)
  // 云和远山使用几层不同的轮廓，海平线上保持浅色。
  const clouds=[]
  for(let i=0;i<38;i++){
    const x=(i%2?1:-1)*(68+rng()*125),z=65-rng()*870
    const cl=group(scene,x,29+rng()*44,z),w=9+rng()*12
    ball(cl,0,0,0,w*1.35,2.95,w*.56,0xf1f3ff,12)
    for(let n=0;n<7;n++){
      const k=(n-3)/3,r=(.14+rng()*.14+(1-k*k)*.22)*w
      ball(cl,k*w,r*.58,rng()*3,r*1.05,r,r,0xfff7ec,10)
    }
    bake(cl);clouds.push([cl,x])
  }
  for(let i=0;i<8;i++){
    const mountains=group(scene,0,0,-i*112+30)
    for(let n=0;n<12;n++){
      const k=n%2?1:-1,x=k*(157+rng()*110),z=rng()*99
      const top=10+rng()*50
      gem(mountains,x,-6,z,31+rng()*45,top,39,0x6ca8bc).rotation.y=rng()*3
      gem(mountains,x+k*11,top*.49,z-6,21,top*.5,22,0x88c4bc).rotation.y=rng()*3
    }
    bake(mountains)
  }
  const foam=new T.MeshBasicMaterial({color:0xc5fff7,transparent:true,opacity:.68,side:T.DoubleSide,depthWrite:false})
  const trailGeo=new T.RingGeometry(.88,1,26)
  function ripple(g,x,z,w,d){
    const m=mesh(g,trailGeo,foam,x,.14,z)
    m.rotation.x=-PI/2;m.scale.set(w,d,1)
    return m
  }
  const dolphins=[]
  // 海豚以身体前方为 +x，身体的朝向跟随抛物线的切线。
  function dolphin(){
    const g=group(),blue=0x306694
    ball(g,0,0,0,1.08,.34,.34,blue)
    ball(g,.23,-.125,0,.83,.25,.32,0xe9f5ee)
    ball(g,.97,-.064,0,.42,.113,.145,blue)
    A.beam(g,vec(-.34,0,0),vec(-1.41,-.13,0),.304,blue,.06,10)
    for(const k of [-1,1]){
      ball(g,-1.26,-.112,k*.26,.21,.047,.38,blue,8).rotation.y=k*.64
      ball(g,.68,.038,k*.248,.052,.057,.04,0x072742,8)
      ball(g,.18,-.14,k*.33,.36,.064,.138,blue,8).rotation.y=k*.52
    }
    sheet(g,[.08,.27,0,-.44,.71,0,-.35,.41,0,-.54,.24,0],[0,1,2,0,2,3],blue)
    return bake(g)
  }
  const original=dolphin()
  for(const [s,side] of [[41,1],[114,-1],[164,1],[235,1],[320,-1],[403,-1],[486,1],[553,-1],[612,1],[710,-1]]){
    const pod=road.place(group(scene),s,side*12,0,true)
    pod.position.y=0
    for(let i=0;i<3;i++){
      const g=original.clone(),z=i*3.6
      pod.add(g);g.scale.setScalar(i===1?1.2:.9)
      const wave=ripple(pod,0,z,1,1)
      const spray=group(pod)
      for(let j=0;j<13;j++)ball(spray,rng()*2-1,rng()*1.35,rng()-.5,.06,.19,.055,0xe6fcff,5)
      bake(spray)
      dolphins.push({pod,g,wave,spray,z,side,phase:i*.093+s*.073})
    }
  }
  const flocks=[]
  for(let j=0;j<8;j++){
    const flock=road.place(group(scene),j*100+16,j%2?19:-22,10,true)
    const birds=[]
    for(let i=0;i<6;i++){
      const bird=group(flock,i*2-4,rng()*2,Math.abs(i-2)*1.9+rng())
      ball(bird,0,0,0,.1,.112,.33,0xfffdf7,7)
      A.cyl(bird,0,.05,-.3,0,.065,.24,0xff9932,6).rotation.x=-PI/2
      const wings=[]
      for(const k of [-1,1]){
        const wing=group(bird)
        sheet(wing,[0,0,-.19, k*.53,.155,-.06,k*1.02,.055,.26,0,0,.21,k*.48,.123,.16],[0,1,4,1,2,4,0,4,3],0xfffbef)
        wings.push(bake(wing))
      }
      birds.push(wings)
    }
    flocks.push({flock,birds,x:flock.position.x})
  }
  function update(t,camera,leap=Rules.leap){
    clock.value=t
    sky.position.copy(camera.position)
    for(const [cl,x] of clouds)cl.position.x=x+sin(t*.034)*6
    for(const {pod,g,wave,spray,z,side,phase} of dolphins){
      pod.visible=pod.position.distanceToSquared(camera.position)<10000
      if(!pod.visible)continue
      const u=(t*.33+phase)%1,dir=-side
      const h=3.8+z*.23
      g.position.set((u-.5)*dir*13,leap(u,h)-1,z)
      g.rotation.order='YXZ';g.rotation.y=dir>0?0:PI
      const rise=leap===Rules.leap?4*h*(1-2*u):(leap(u+.001,h)-leap(u-.001,h))/.002
      g.rotation.z=Math.atan2(rise,13)
      g.visible=g.position.y>-.6
      const v=(u+.11)%1
      wave.position.x=dir*5
      wave.scale.set(1.2+v*3,.61+v*1.9,1);wave.visible=v<.53
      spray.position.set(dir*5,.15,z);spray.visible=v<.32
      spray.scale.set(.9+v*4,Math.max(.01,sin(v*PI/.32)*1.7),1+v)
    }
    for(const {flock,birds,x} of flocks){
      flock.position.x=x+sin(t*.17)*22;flock.rotation.y=-cos(t*.17)*.86
      flock.visible=flock.position.distanceToSquared(camera.position)<26000
      if(flock.visible)birds.forEach(([l,r],i)=>{l.rotation.z=sin(t*4+i)*.48;r.rotation.z=-l.rotation.z})
    }
  }
  return {sea,update,ripple,dolphins,lighting}
}
