'use strict'
// 固定 120 Hz。s 沿栈道、x 朝右、h 离板面，时间、米和秒用于所有关卡。
const BayRace=((math,routes)=>{
  const {clamp,hazardX}=routes
  const edge=4.55,pressTime=8/120,pushTime=9/120
  function fresh(level=routes.courses[0]){
    return {level,s:0,x:0,h:0,vx:0,vy:0,time:0,speed:0,stars:0,streak:0,longest:0,
      boost:0,energy:0,rings:0,score:0,done:false,crash:null,next:0,obstacle:0,air:0,
      queue:0,load:0,thrust:0,trick:false,land:0,impact:0,apex:0,taken:new Set()}
  }
  function jump(p,input,dt,emit){
    // 允许在触地前约 0.14 秒预输入下一跳。按住一键不会连续起跳。
    p.queue=input.jump?.14:Math.max(0,p.queue-dt)
    if(!p.h&&!p.load&&!p.thrust&&p.queue>0){
      p.queue=0;p.load=pressTime;emit('load')
    }
    if(p.load>0){
      p.load=Math.max(0,p.load-dt)
      if(p.load>1e-8)return
      p.load=0;p.thrust=pushTime;p.apex=0;p.land=0
      return
    }
    if(p.h<=0&&p.thrust<=0)return
    p.air+=dt
    if(p.thrust>1e-8){
      // 板底弹簧在 75 ms 内释放冲量，离地速度连续增长。
      if(p.thrust===pushTime)emit('jump')
      const step=Math.min(dt,p.thrust)
      p.thrust-=step;p.vy+=p.level.launch*step/pushTime
    }else if(p.vy>0){
      const glide=input.hold&&!p.trick&&p.air<.27
      p.vy=math.jump(p.vy,dt*(glide?.58:1))
    }else{
      p.vy-=(p.trick?37:p.level.gravity)*dt
    }
    p.h=Math.max(0,p.h+p.vy*dt)
    p.apex=Math.max(p.h,p.apex)
    if(p.h===0){
      // 由接触瞬间的竖直速度决定缓冲幅度和溅射，而不是固定播放同一个落地动作。
      p.impact=clamp(-p.vy/16,.24,1.32)
      p.land=.36;p.air=0;p.trick=false;p.vy=0;p.thrust=0
      emit('land')
    }
  }
  function step(p,input,dt,emit=()=>{}){
    if(p.done||p.crash)return
    const level=p.level
    p.time+=dt
    p.land=Math.max(0,p.land-dt)
    p.boost=Math.max(0,p.boost-dt)
    if(input.boost&&p.energy>=5){
      p.energy=0;p.boost=Math.min(3.7,p.boost+2.08);emit('dash')
    }
    const target=level.speed+(p.boost?9:0)
    p.speed+=(target-p.speed)*(1-Math.exp(-dt*(p.speed<12?4.8:2.8)))
    const turn=clamp(input.turn||0,-1,1)
    const grip=p.h>0?8.6:turn?14:17
    p.vx+=(turn*10-p.vx)*(1-Math.exp(-grip*dt))
    p.x=clamp(p.x+p.vx*dt,-edge,edge)
    if(Math.abs(p.x)>=edge)p.vx=0
    p.s=Math.min(level.length,math.advance(p.s,p.speed,dt))
    jump(p,input,dt,emit)
    // 检查整个滑板经过栏杆的区间。横向位置与画面使用同一时间，冲刺只改变速度。
    const block=level.blocks[p.obstacle]
    if(block&&p.s>=block.s-.85){
      const dx=p.x-hazardX(block,p.time)
      if(p.s<=block.s+.72){
        if(Math.abs(dx)<block.width&&p.h<block.height){
          p.crash={type:block.type,at:block.s,speed:p.speed,side:Math.sign(dx||p.vx||1),height:p.h,age:0}
          p.speed=0;p.boost=p.queue=p.load=p.thrust=0;p.vy=0;p.vx=0
          emit('crash',block)
          return
        }
        if(Math.abs(dx)<block.width)p.over=true
      }else{
        p.obstacle++
        if(p.over){p.score+=250;emit('clear',block)}
        p.over=false
      }
    }
    while(p.next<level.things.length&&level.things[p.next].s<=p.s){
      const i=p.next++,o=level.things[i],dx=Math.abs(p.x-o.x)
      if(o.type==='ramp'){
        // 提前起跳的人也能衔接坡面。高度折算为势能，避免在跳台处被拉回地面。
        p.h=Math.max(.22,p.h)
        p.vy=Math.sqrt(Math.max(8.4**2,11.8**2-2*21*(p.h-.22)))
        p.air=0;p.trick=true
        p.land=p.load=p.queue=p.thrust=0;p.apex=p.h
        p.speed=Math.max(p.speed,22);p.boost=Math.max(p.boost,.75)
        emit('fly',o)
      }else if(o.type==='star'){
        if(dx<1.42&&Math.abs(p.h+1.23-o.h)<2.13){
          p.stars++;p.streak++;p.longest=Math.max(p.streak,p.longest)
          p.energy=Math.min(5,p.energy+1)
          p.score+=level.rewards?.[Math.min(p.streak,10)-1]??math.reward(p.streak)
          p.taken.add(i);emit('star',o)
        }else p.streak=0
      }else if(o.type==='ring'&&math.inRing(dx,p.h+1.2-o.h,1.86)){
        p.rings++;p.score+=350;p.boost=Math.min(3,p.boost+1.55)
        p.taken.add(i);emit('ring',o)
      }
    }
    if(p.s>=level.length){
      p.done=true;p.score+=Math.max(0,Math.floor((level.timeLimit+10-p.time)*80))
      p.medal=p.stars>=level.gold&&p.time<level.timeLimit?'金翼':p.stars>=level.silver?'银翼':'铜翼'
      emit('finish')
    }
  }
  // 预测冲刺消退时的滑行距离，提示与实际速度使用同一条衰减曲线。
  function travel(p,seconds){
    const delta=p.speed-p.level.speed
    const burst=Math.min(seconds,p.boost)
    const coast=t=>-Math.expm1(-2.8*t)/2.8
    return p.level.speed*seconds+delta*coast(seconds)+9*(burst-coast(seconds)+coast(seconds-burst))
  }
  return {length:750,gaps:routes.gaps,edge,clamp,fresh,step,pressTime,travel}
})(typeof module!=='undefined'?require('./rules'):Rules,typeof module!=='undefined'?require('./route'):Routes)
if(typeof module!=='undefined')module.exports=BayRace
