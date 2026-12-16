'use strict'
// 用同一座海湾的不同区段、方向和光照比赛。关卡中的 s 和 x 永远以滑手为参照。
const Routes=(()=>{
  const gaps=[[184,196],[411,424],[615,630]]
  const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
  const types={
    bar:{name:'矮栏',width:1.65,height:.92,tip:'横移或跳跃'},
    wall:{name:'货箱',width:1.94,height:5,tip:'向空侧横移'},
    beam:{name:'长栏',width:6,height:1.03,tip:'跳过整排长栏'},
    sweep:{name:'移动栏',width:1.59,height:1.02,tip:'起跳或避开移动栏'}
  }
  const hazardX=(o,t)=>o.type==='sweep'?3.26*Math.sin(1.94*t+o.x):o.x
  const palette=['晴空','青潮','落霞','暮蓝','星夜','日出']
  const courses=[]
  function build(id,name,hint,start,end,speed,tone,hazards,custom){
    const direction=Math.sign(end-start),length=Math.abs(end-start)
    const skips=gaps.map(g=>g.map(s=>(s-start)*direction).sort((a,b)=>a-b)).filter(([s,e])=>s>0&&e<length).sort((a,b)=>a[0]-b[0])
    const things=[]
    function row(s,lane,n=5,step=4,to=lane){
      for(let i=0;i<n;i++)things.push({type:'star',s:s+i*step,x:lane+(to-lane)*i/Math.max(1,n-1),h:1.23})
    }
    function ring(s,x,h=1.32){things.push({type:'ring',s,x,h})}
    const blocks=hazards.map(([type,s,x=0])=>({type,s,x,h:0,...types[type]})).sort((a,b)=>a.s-b.s)
    things.push(...blocks)
    for(const [s] of skips)things.push({type:'ramp',s:s-1,x:0,h:0})
    if(id===6){
      row(9,0,5);ring(33,0)
      row(46,0,6,4,-2.9);ring(78,-2.9)
      row(92,-2.8,7,4,2.8);row(134,2.8);ring(161,2.8)
      row(169,2.7,4,3,0);ring(193,0,4.1)
      row(218,0,5,4,-3);ring(248,-3)
      row(263,-3,7,4,3);ring(301,3)
      row(317,3,6,4,0);ring(345,0)
      row(357,0,6,4,-3);row(387,-3,5,4,0);ring(421,0,4.3)
      row(445,0,5,4,3);ring(475,3)
      row(484,3,8,4,-3);ring(525,-3)
      row(537,-3,5,4,0);ring(570,0)
      row(581,0,7,4,0);ring(626,0,4.4)
      row(650,0,6,4,-3);ring(681,-3)
      row(690,-3,7,4,3);ring(722,3)
      row(729,3,5,4,0)
    }else{
      // 星线先指向空车道，经过整排横栏时抬高，标出一条能飞越的路线。
      const targets=blocks.map((o,i)=>{
        const hop=o.type==='beam'||o.type==='sweep'
        const x=hop?0:o.x>0?-3:o.x<0?3:i%2?3:-3
        return {s:o.s,x,hop}
      })
      const gates=[{s:0,x:0},...targets,...skips.map(([s])=>({s,x:0})),{s:length,x:0}].sort((a,b)=>a.s-b.s)
      function line(s){
        const i=gates.findIndex(g=>g.s>=s),a=gates[i-1],b=gates[i]
        const u=clamp((s-a.s-3)/Math.max(1,b.s-a.s-6),0,1)
        return a.x+(b.x-a.x)*u*u*(3-2*u)
      }
      for(let s=9;s<length-3;s+=5){
        if(skips.some(([a,b])=>s>=a-4&&s<=b+12))continue
        const o=targets.find(o=>o.hop&&Math.abs(o.s-s)<11)
        const h=o?1.23+1.83*(1-((s-o.s)/11)**2):1.23
        things.push({type:'star',s,x:line(s),h})
      }
      ring(33,line(33))
      for(let s=81;s<length-6;s+=60){
        if(!blocks.some(o=>Math.abs(o.s-s)<16)&&!skips.some(([a,b])=>s>=a-15&&s<=b+18))ring(s,line(s))
      }
      for(const [s] of skips)ring(s+10,line(s),4.25)
    }
    things.sort((a,b)=>a.s-b.s)
    things.forEach((o,i)=>o.index=i)
    const total=things.filter(o=>o.type==='star').length
    return {id,name,hint,start,direction,length,speed,tone,gaps:skips,things,blocks,total,
      silver:Math.ceil(total*.4),gold:Math.ceil(total*.7),timeLimit:Math.ceil(length/(speed+1.5))+2,
      launch:custom?.launch||8.55,gravity:custom?.gravity||47,rewards:custom?.rewards}
  }
  courses.push(
    build(1,'风帆初航','先跟星星绕过矮栏。遇到整排长栏，等「现在跳」亮起。',0,260,15,0,[
      ['bar',66],['beam',126],['bar',232,-1.15]]),
    build(2,'珊瑚回湾','沿海港反向滑行。蓝色货箱比跳跃更高，要提前换线。',380,40,16.4,1,[
      ['wall',58,.7],['wall',109,-.8],['bar',151,1],['wall',241,1],['wall',279,-.45],['bar',318,.55]]),
    build(3,'飞鱼浪尖','短按越过长栏，按住跳得更高。蓝色跳台会自动起飞。',111,551,17.6,2,[
      ['beam',43],['beam',130],['beam',177],['wall',222,.6],['beam',265],['beam',358],['beam',394],['bar',421,-.6]]),
    build(4,'列车追逐','逆向穿过车站。紫色栏杆左右移动，可以直接跳过。',722,202,18.5,3,[
      ['sweep',59,1.3],['wall',143,.5],['sweep',182,2.9],['bar',221,-.65],['sweep',262],['beam',351],['wall',388,-.65],['sweep',428,2],['wall',464,.4],['sweep',500]]),
    build(5,'灯塔夜航','沿灯光穿过夜湾。连续换线后准备起跳，冲刺也会撞毁。',110,720,19.8,4,[
      ['wall',43,.5],['sweep',133],['beam',167],['wall',207,-.7],['wall',240,.7],['sweep',274,1.2],
      ['sweep',356,2.4],['beam',389],['wall',421,.5],['wall',451,-.5],['sweep',482],['wall',560,.7],['beam',593]]),
    build(6,'逐风总决赛','一口气跑完全湾。三次腾跃、十四道光环，挑战 99 颗星。',0,750,21,5,[
      ['wall',68,.2],['bar',111,-1.4],['beam',146],['wall',239,.2],['sweep',285],['beam',327],['wall',381,.25],
      ['bar',464,-.5],['wall',514,1.85],['sweep',549,1.5],['beam',590],['wall',675,.4],['sweep',715,3.4]])
  )
  // Rust 编译出的文本只允许有限的赛道数据，不执行学习者输出的脚本。
  function workshop(raw){
    if(typeof raw!=='string'||raw.trim().length===0||raw.length>1800)throw Error('需要一份完整的航线文本。')
    const lines=raw.trim().split(/\r?\n/).map(s=>s.trim().split(/\s+/))
    function numbers(tag,count){
      const [name,...values]=lines.shift()||[]
      if(name!==tag||values.length!==count||values.some(x=>!Number.isFinite(Number(x))))throw Error(tag+' 行需要 '+count+' 个数。')
      return values.map(Number)
    }
    const [length,speed,tone]=numbers('BAY',3)
    if(!Number.isInteger(length)||length<240||length>750||gaps.some(([a,b])=>length>a-20&&length<b+30))
      throw Error('长度取 240 到 750 的整数，终点要避开跳台和断桥。试试 320、480 或 750。')
    if(speed<14||speed>23||!Number.isInteger(tone)||tone<1||tone>6)throw Error('速度为 14 到 23，海湾光照编号为 1 到 6。')
    const [launch,gravity]=numbers('JUMP',2)
    if(launch<8||launch>10||gravity<38||gravity>54)throw Error('起跳速度取 8 到 10，下降加速度取 38 到 54。')
    const rewards=numbers('SCORE',10)
    if(rewards.some((v,i)=>!Number.isInteger(v)||v<10||v>500||(i&&v<rewards[i-1]))||rewards[9]===rewards[0])
      throw Error('给出 10 个 10 至 500 间的整数奖励，连击越多奖励不能变少，末项要大于首项。')
    let prev=0
    const hazards=[]
    while(lines.length){
      const type=lines[0][0]
      if(!Object.hasOwn(types,type))throw Error('障碍可选 bar、wall、beam 或 sweep。')
      const [s,x]=numbers(type,2)
      if(!Number.isInteger(s)||s<42||s>length-14||s-prev<32)throw Error('障碍按里程递增，起点留 42 米，终点留 14 米，相邻至少 32 米。')
      if(Math.abs(x)>3||type==='beam'&&x!==0)throw Error('横向位置取 −3 至 3，整排长栏用 0。')
      if(gaps.some(([a,b])=>s>a-24&&s<b+33))throw Error(s+' 米离断桥太近，请给腾跃和落地预留空间。')
      hazards.push([type,s,x]);prev=s
    }
    if(hazards.length<3||new Set(hazards.map(h=>h[0])).size<2)throw Error('至少放 3 个障碍，包含 2 种不同类型。')
    return build(7,'我的海湾','你用 Rust 生成的赛道。试跑后可回到终极项目再调整。',0,length,speed,tone-1,hazards,{launch,gravity,rewards})
  }
  function scores(raw){
    const data={}
    for(let i=1;i<=7;i++){
      const r=raw?.[i]
      if(!r||!Number.isSafeInteger(r.score)||r.score<0||!Number.isFinite(r.seconds)||r.seconds<=0||
        !Number.isInteger(r.stars)||r.stars<0||!['铜翼','银翼','金翼'].includes(r.medal))continue
      data[i]={score:r.score,seconds:r.seconds,stars:r.stars,medal:r.medal}
    }
    return data
  }
  return {courses,gaps,types,palette,clamp,hazardX,workshop,scores}
})()
if(typeof module!=='undefined')module.exports=Routes
