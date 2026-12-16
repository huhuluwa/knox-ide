'use strict'
// 同一份交互画布用于砺石和离线导出。只把编译执行后的数据送给绘图函数。
function miniApp(root,id,table,compare){
  const rows=table.trim().split(/\r?\n/).map(s=>s.trim().split(/\s+/))
  const game=id==='finalBay',map=game||id==='gates'
  const blocks=game?rows.slice(3):rows
  const length=game?Number(rows[0][1]):320
  const [unit,min,max,initial]={
    speedometer:['速度 · 米 / 秒',0,rows.length-1,18],
    combo:['连续收集 · 颗',1,rows.length,11],
    jumpLab:['时间 · 毫秒',0,rows.length-1,94],
    gates:['里程 · 米',0,length,126],finalBay:['里程 · 米',0,length,0]
  }[id]
  const control=compare?.split('\n').map(Number)
  root.replaceChildren()
  function create(type,parent=root){
    const el=document.createElement(type)
    parent.append(el);return el
  }
  const head=create('div'),value=create('strong',head),note=create('span',head)
  const canvas=create('canvas'),ctx=canvas.getContext('2d')
  canvas.width=960;canvas.height=306
  canvas.setAttribute('aria-hidden','true')
  const label=create('label'),title=create('span',label),number=create('b',label)
  title.textContent=unit
  const slider=create('input')
  Object.assign(slider,{type:'range',min,max,step:1,value:initial})
  slider.setAttribute('aria-label',unit)
  const w=canvas.width,h=canvas.height,blue='#78aeff',aqua='#54f1db',gold='#ffd575',white='#eefbff'
  const stroke=(tint,width=4)=>{ctx.lineWidth=width;ctx.strokeStyle=tint;ctx.stroke()}
  function line(x,y,u,v,c,width){
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);stroke(c,width)
  }
  function dot(x,y,r,c){
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=c;ctx.fill()
  }
  function print(x,y,str,color=white){
    ctx.textAlign='center';ctx.font='bold 28px system-ui';ctx.fillStyle=color;ctx.fillText(str,x,y)
  }
  function draw(){
    ctx.clearRect(0,0,w,h)
    const n=Number(slider.value),row=rows[n-min]
    number.textContent=id==='jumpLab'?Math.round(n/120*1000):n
    if(id==='speedometer'){
      const x=w/2,y=278,r=223,theta=Math.PI*(1+n/max)
      value.textContent=row[0]+' km/h'
      note.textContent='每分钟 '+n*60+' 米'
      for(let j=0;j<=max;j++){
        const t=Math.PI*(1+j/max),a=Math.cos(t),b=Math.sin(t)
        line(x+r*a,y+r*b,x+(r-(j%6===0?44:22))*a,y+(r-(j%6===0?44:22))*b,j<=n?(j>24?gold:aqua):'#445876',10)
        if(j%6===0)print(x+(r+39)*a,y+(r+39)*b+11,String(j))
      }
      line(x,y,x+166*Math.cos(theta),y+166*Math.sin(theta),white,9)
      dot(x,y,21,aqua);dot(x,y,10,'#162c48')
    }else if(id==='combo'){
      value.textContent=row[1]+' 分'
      note.textContent='第 '+n+' 颗　+'+row[0]
      const dx=884/max
      rows.forEach(([amount],i)=>{
        const y=274-Number(amount)*1.21
        ctx.fillStyle=i===n-1?gold:i<n?aqua:'#334c73'
        ctx.fillRect(38+i*dx,y,dx-7,274-y)
      })
      line(34,32,921,32,'#fff6',2)
      print(150,80,'单星上限 200')
    }else if(id==='jumpLab'){
      const top=Math.max(...rows.map(x=>+x[0]))
      const x=i=>39+882*i/max,y=i=>269-223*rows[i][0]/top
      value.textContent=(row[0]/1000).toFixed(3)+' m'
      note.textContent='对照 '+(control[n]/1000).toFixed(3)+' m'
      slider.setAttribute('aria-valuetext',number.textContent+' 毫秒，实际 '+value.textContent+'，'+note.textContent)
      for(let i=0;i<4;i++)line(39,269-i*68,921,269-i*68,'#405777',2)
      const ref=i=>269-223*control[i]/top
      ctx.beginPath();ctx.moveTo(x(0),ref(0))
      for(let i=1;i<=max;i++)ctx.lineTo(x(i),ref(i))
      ctx.setLineDash([14,9]);stroke('#c9d5f1',5);ctx.setLineDash([])
      for(let i=1;i<=max;i++)line(x(i-1),y(i-1),x(i),y(i),i>n?'#59779a':+rows[i][0]>=+rows[i-1][0]?aqua:gold,8)
      line(x(n),ref(n),x(n),269,'#78aeff88',4)
      if(Math.abs(ref(n)-y(n))>12)dot(x(n),ref(n),10,'#c9d5f1')
      dot(x(n),y(n),24,'#d9fff533');dot(x(n),y(n),13,white)
      print(137,48,'实线 47',gold);print(805,41,'虚线 21','#c9d5f1')
    }else if(map){
      const x=s=>34+s/length*892
      const names={bar:'矮栏',wall:'货箱',beam:'长栏',sweep:'移动栏'}
      const next=blocks.find(o=>o[1]>=n)
      value.textContent=next?names[next[0]]+' · '+(next[1]-n)+' m':'前方终点'
      note.textContent=length+' m　'+blocks.length+' 个障碍'
      for(let j=0;j<3;j++){
        ctx.fillStyle=j%2?'#234978':'#1b395f';ctx.fillRect(34,42+74*j,892,72)
      }
      for(const [a,b] of [[184,196],[411,424],[615,630]])if(b<=length){
        ctx.fillStyle=aqua;ctx.fillRect(x(a),42,x(b)-x(a),220)
      }
      for(const [type,s,lane] of blocks){
        const y=type==='beam'||type==='sweep'?151:151+lane*25
        const size=type==='beam'?106:type==='wall'?43:29
        ctx.fillStyle=({bar:'#ff7647',wall:blue,beam:gold,sweep:'#bb88ff'})[type]
        ctx.fillRect(x(s)-11,y-size,22,2*size)
      }
      line(x(n),16,x(n),286,white,4);dot(x(n),151,14,white)
      print(60,31,'左');print(60,297,'右')
    }
  }
  slider.oninput=draw
  draw()
}
if(typeof module!=='undefined')module.exports=miniApp
