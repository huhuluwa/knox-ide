'use strict'
// 教室和导出页面共用这一份渲染器。坐标来自学习者的标准输出。
function particles(canvas,points,shape,{color='#80E8FF',speed=0.18,still=false}={}){
  const ctx=canvas.getContext('2d',{alpha:true})
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const controller=new AbortController()
  const listen=(name,fn)=>canvas.addEventListener(name,fn,{signal:controller.signal})
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
  const wave=shape==='wave',flat=wave||shape==='grid'
  const vectors=points.map(([x,y,z],i)=>({x,y,z,i,d:Math.hypot(x,z),u:0,v:0,k:1}))
  const colors=['#e9f7ff',color,'#968aff',color]
  let w=0,h=0,angle,tilt,zoom,t=0,drag,hover,frame=0,last=0,paused=reduced||still,visible=true
  const queue=()=>{if(!frame&&visible)frame=requestAnimationFrame(draw)}
  function reset(){
    angle=flat?-0.54:shape==='ring'?-0.32:0.18
    tilt=flat?0.49:shape==='sphere'?0.3:-0.21
    zoom=1;t=0;hover=null;queue()
  }
  function resize(){
    const dpr=Math.min(devicePixelRatio||1,2)
    w=canvas.clientWidth;h=canvas.clientHeight
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
    ctx.setTransform(dpr,0,0,dpr,0,0);queue()
  }
  function draw(now){
    frame=0
    const delta=Math.min((now-(last||now))/1000,0.05)
    last=now
    if(!paused&&!drag){t+=delta;angle+=delta*speed}
    if(!w||!h||!visible)return
    ctx.clearRect(0,0,w,h)
    const unit=Math.min(w,h)*(flat?0.32:shape==='ring'?0.34:0.39)*zoom
    const ca=Math.cos(angle),sa=Math.sin(angle),ct=Math.cos(tilt),st=Math.sin(tilt)
    const size=clamp(Math.min(w,h)/410,0.75,1.8)*(points.length<150?2.1:shape==='ring'?1.35:1)
    const radius=Math.min(w,h)*0.2
    // 先绕 y 轴，再绕 x 轴，最后做透视除法。
    for(const p of vectors){
      const y=wave?p.y+0.28*(Math.sin(8*p.d-t*1.8)-Math.sin(8*p.d)):p.y
      const x1=p.x*ca+p.z*sa,z1=p.z*ca-p.x*sa
      const y1=y*ct-z1*st,z2=y*st+z1*ct
      const k=p.k=4/(4-z2)
      p.u=w/2+x1*k*unit
      p.v=h/2-y1*k*unit
      if(hover&&!drag){
        const dx=p.u-hover.x,dy=p.v-hover.y,d=Math.hypot(dx,dy)
        if(d<radius){
          const push=(1-d/radius)**2*radius*0.46/(d+1)
          p.u+=dx*push;p.v+=dy*push
        }
      }
    }
    ctx.globalCompositeOperation='lighter'
    for(const p of vectors){
      const {u,v,k,i}=p
      const shimmer=0.92+0.08*Math.cos(t*2+i*11)
      const r=size*clamp(k*k,0.5,2.5)*shimmer
      ctx.fillStyle=colors[i%11===0?0:i%5===1?2:1]
      ctx.globalAlpha=clamp(k*1.24-0.64,0.19,0.98)*shimmer
      ctx.beginPath();ctx.arc(u,v,r,0,2*Math.PI);ctx.fill()
      if(k>1.04||i%7===0){
        ctx.globalAlpha*=0.11
        ctx.beginPath();ctx.arc(u,v,r*2.6,0,2*Math.PI);ctx.fill()
      }
    }
    ctx.globalAlpha=1
    ctx.globalCompositeOperation='source-over'
    if(!paused&&!drag)queue()
  }
  function scale(factor){zoom=clamp(zoom*factor,0.42,3.5);queue()}
  function rotate(dx,dy){angle+=dx;tilt=clamp(tilt+dy,-1.4,1.4);queue()}
  function toggle(){paused=!paused;queue();return paused}
  if(!still){
    listen('pointerdown',e=>{
      if(drag||e.button!==0)return
      canvas.setPointerCapture(e.pointerId)
      drag={id:e.pointerId,x:e.clientX,y:e.clientY};hover=null
    })
    listen('pointermove',e=>{
      if(drag?.id===e.pointerId){
        rotate((e.clientX-drag.x)*0.008,(e.clientY-drag.y)*0.008)
        drag.x=e.clientX;drag.y=e.clientY
      }else if(!drag&&e.pointerType==='mouse'){
        hover={x:e.offsetX,y:e.offsetY};queue()
      }
    })
    listen('lostpointercapture',()=>{drag=null;queue()})
    listen('pointerleave',()=>{hover=null;queue()})
    listen('wheel',e=>{e.preventDefault();scale(Math.exp(-0.001*e.deltaY))})
    listen('keydown',e=>{
      const map={ArrowLeft:()=>rotate(-0.1,0),ArrowRight:()=>rotate(0.1,0),ArrowUp:()=>rotate(0,-0.1),ArrowDown:()=>rotate(0,0.1),'+':()=>scale(1.15),'-':()=>scale(1/1.15),'0':reset}
      if(Object.hasOwn(map,e.key)){e.preventDefault();map[e.key]()}
    })
  }
  const resizeObserver=new ResizeObserver(resize)
  const visibility=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible)queue()})
  resizeObserver.observe(canvas);visibility.observe(canvas)
  reset();resize()
  return {reset,scale,toggle,get paused(){return paused},destroy(){
    controller.abort();resizeObserver.disconnect();visibility.disconnect();cancelAnimationFrame(frame)
  }}
}
if(typeof module!=='undefined')module.exports=particles
