'use strict'
// Read-only math diagrams. Coordinates come from trusted lesson IDs.
// User-provided text and code are never compiled to make a picture.
const Figures=(()=>{
  const stroke='#4768b5',green='#138578',muted='#677c99',orange='#c1693b'
  const labels={orbit:'圆周角',line:'点的数量',ring:'曲线进度',grid:'网格密度',wave:'波的相位',sphere:'球体角度',drag:'水平位移',depth:'点的深度 z',
    jumpLab:'起跳后时间',jump:'起跳后时间',velocity:'步数',speedometer:'速度',leap:'腾空进度',inRing:'水平偏差',fraction:'经过里程',wheel:'旋转角度',center:'木板数量',
    hover:'经过时间',train:'经过时间',advance:'经过时间',reward:'连击次数',combo:'连击次数',fade:'粒子年龄',follow:'跟随时间',
    buy:'买入股数',sell:'卖出股数',change:'当前价格',height:'当前价格',bounds:'当前价格',series:'时间进度',nextPrice:'时间进度',tick:'时间进度'}
  const strekLabels={entry:'运行步骤',tools:'工具',spacing:'网格间距',validate:'输入间距',world:'屏幕横坐标',snap:'落点横坐标',threshold:'文档横坐标',dispatch:'点击位置',rect:'正方形边长',ellipse:'月亮直径',drag:'指针位置',mirror:'出柄偏移',angle:'手柄方向',close:'距离起点',local:'世界横坐标',pairs:'锚点数',segment:'有效手柄数',cubic:'曲线参数 t',visible:'隐藏的层级',history:'操作进度',save:'保存步骤',svg:'命令进度'}
  for(const [key,value] of Object.entries(strekLabels))labels['strek-'+key]=value
  const idOf=(c,x)=>c.id==='strek'?'strek-'+x.plot:c.id==='speed'&&x.title==='什么时候值得建立索引'?'compare':x.key||x.fn
  function draw(c,x,percent=55){
    const k=idOf(c,x)
    if(!labels[k]&&k!=='compare')return ''
    const p=percent/100
    const list=[]
    const round=v=>+v.toFixed(2)
    function line(x1,y1,x2,y2,color=muted,w=1,a=.55){
      list.push(`<path d="M${round(x1)} ${round(y1)}L${round(x2)} ${round(y2)}" fill="none" stroke="${color}" stroke-width="${w}" opacity="${a}" stroke-linecap="round"/>`)
    }
    function dot(x,y,r=2,color=stroke,a=1){
      list.push(`<circle cx="${round(x)}" cy="${round(y)}" r="${round(r)}" fill="${color}" opacity="${round(a)}"/>`)
    }
    const desc=(s,t)=>list.push(`<g fill="#243e66" font-family="system-ui, sans-serif" font-size="14"><text x="380" y="50" font-weight="600">${s}</text><text x="380" y="80" fill="#446184">${t}</text></g>`)
    function path(n,get,until=n,color=stroke,width=2){
      let q=get(0)
      for(let i=1;i<=until;i++){
        const t=get(i/n)
        line(q[0],q[1],t[0],t[1],color,width,.92);q=t
      }
      return q
    }
    if(c.id==='strek'){
      const name=x.plot,idx=max=>Math.round(max*p)
      const label=(x,y,s,color=muted)=>list.push(`<text x="${x}" y="${y}" fill="${color}" text-anchor="middle" font-size="12" font-family="system-ui,sans-serif">${s}</text>`)
      const rect=(x,y,w,h,fill,rx=4)=>list.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"/>`)
      const curve=d=>list.push(`<path d="${d}" fill="none" stroke="${stroke}" stroke-linecap="round" stroke-width="3"/>`)
      const handle=(a,b)=>{line(...a,...b,orange,1.6,1);dot(...b,4,orange);dot(...a,4,green)}
      const boxes=(names,active)=>{
        const w=324/names.length
        names.forEach((s,i)=>{
          rect(19+i*w,43,w-7,39,i===active?stroke:'#dfe8f7',7)
          label(15+(i+.5)*w,67,s,i===active?'white':stroke)
        })
      }
      const ruler=(d=32)=>{
        for(let i=30;i<=342;i+=d)line(i,23,i,103,muted,.9,.32)
        for(let i=23;i<=103;i+=20)line(30,i,342,i,muted,.9,.25)
      }
      if(name==='entry'){
        const i=idx(2)
        boxes(['01.rs','rustc','Strek'],i)
        desc(['源文件','编译','终端输出'][i],['写好入口函数','检查语法并生成程序','运行后打印项目名'][i])
      }else if(name==='tools'){
        const i=idx(3)
        boxes(['V','R','O','P'],i)
        desc(['选择','矩形','椭圆','钢笔'][i],['tool.select','tool.rectangle','tool.ellipse','tool.pen'][i])
      }else if(name==='spacing'){
        const d=5+idx(20)
        ruler(d)
        for(let i=30;i<343;i+=5*d)line(i,23,i,103,stroke,2,.95)
        desc('小格 '+d+'　·　每 5 格一条主线','主线间距 '+5*d)
      }else if(name==='validate'){
        const s=idx(12)-2,ok=s>0
        line(35,65,332,65);line(84,65,332,65,green,4)
        for(let i=-2;i<=10;i+=2)label(35+(i+2)*24.75,93,i)
        dot(35+(s+2)*24.75,65,7,ok?green:orange)
        desc('间距 '+s,ok?'大于零，可以继续检查':'拒绝非正间距')
      }else if(name==='world'||name==='local'){
        const local=name==='local',v=idx(240)
        line(32,36,340,36);line(32,86,340,86)
        const a=local?60+v:52+v,b=local?60+v:32+v/2
        line(a,36,b,86,green,2);dot(a,36,5);dot(b,86,5,green)
        label(a,23,local?240+v:v+20);label(b,108,local?v:v/2)
        desc(local?'世界 x = '+(v+240):'屏幕 x = '+(v+20),local?'减去 240，局部 x = '+v:'先减 20 再除 2，得到 '+v/2)
      }else if(['snap','dispatch','threshold'].includes(name)){
        const v=name==='threshold'?90+idx(20):60+idx(80)
        const to=Math.round(v/20)*20,x=30+(v-60)*3.8,y=30+(to-60)*3.8
        ruler(76)
        line(y,23,y,103,stroke,2);line(x,45,y,83,muted,1.5)
        dot(x,45,6,orange);dot(y,83,5,stroke)
        const d=Math.abs(v-to),delta=d*2
        if(name==='threshold')desc('距离 '+d+' × 2 = '+delta+' 像素',delta<6?'小于 6，进入候选':'达到或超过 6，不吸附')
        else if(name==='dispatch')desc('钢笔 x = '+v,'矩形 x = '+(d<6?to:v)+'　·　容差 6')
        else desc('输入 x = '+v,'最近格线 x = '+to)
      }else if(name==='rect'){
        const n=1+idx(15),u=5*n
        ruler(20);rect(140,23,u,u,'#101b3d',0)
        dot(140,23,4,green);dot(140+u,23+u,4,orange)
        desc('边长 '+n+' 格 × 20','右下角 ('+(240+20*n)+', '+(180+20*n)+')')
      }else if(name==='ellipse'){
        const v=20+idx(130),r=v*.34,h=r*.5522848
        dot(178,63,r,'#ffce72')
        for(const s of [-1,1]){
          handle([178,63-r],[178+s*h,63-r])
          handle([178+s*r,63],[178+s*r,63+h])
        }
        desc('直径 '+v+'，半径 '+v/2,'手柄长约 '+(v*.5*.5522848).toFixed(3))
      }else if(name==='drag'||name==='mirror'||name==='angle'){
        const deg=name==='angle'?Math.round((p*180-90)/45)*45:0
        const arm=name==='angle'?48:idx(200)-100,r=deg*Math.PI/180
        const a=[180,63],b=[180+arm*Math.cos(r),63+arm*Math.sin(r)],d=[360-b[0],126-b[1]]
        curve('M30 97C70 97 '+d+' '+a+' C'+b+' 286 23 332 23')
        handle(a,b);handle(a,d)
        if(name==='angle')desc('输入 '+round(p*180-90)+'°','按住 Shift 得到 '+deg+'°')
        else if(name==='mirror')desc('出柄偏移 '+arm,arm?'入柄偏移 '+(-arm):'没有拖动，保持尖角')
        else desc('锚点 340　·　指针 '+(340+arm),'相减得到 '+arm)
      }else if(name==='close'){
        const d=idx(10)
        const x=65+6*d
        line(65,85,145,24,stroke,2);line(145,24,308,85,stroke,2);line(308,85,x,85,stroke,2)
        dot(65,85,24,green,.16);dot(65,85,5,green);dot(x,85,4,orange)
        desc('放大两倍　·　相距 '+d,d<=4?'在 4 个单位内，闭合':'继续添加锚点')
      }else if(name==='pairs'){
        const n=idx(8)
        for(let i=0;i<n;i++){
          if(i>0)line(40+(i-1)*40,65,40+i*40,65,stroke,2)
          dot(40+i*40,65,6,green);label(40+i*40,45,i)
        }
        desc(n+' 个锚点','相邻配对 '+Math.max(0,n-1)+' 组')
      }else if(name==='segment'){
        const n=idx(2),a=[42,95],b=[321,95],m=n?[88,15]:a,j=n===2?[270,15]:b
        curve(n?'M'+a+'C'+m+' '+j+' '+b:'M'+a+'L'+b)
        if(n)handle(a,m)
        if(n===2)handle(b,j)
        dot(...a,4,green);dot(...b,4,green)
        desc(n+' 只有效手柄',n?'用三次曲线 C':'用直线 L')
      }else if(name==='cubic'){
        const y=24*p*(1-p),x=42+270*p
        line(42,102,132,14);line(132,14,222,14);line(222,14,312,102)
        curve('M42 102C132 14 222 14 312 102')
        dot(132,14,4,orange);dot(222,14,4,orange);dot(x,102-y*11,6,green)
        desc('参数 t = '+p,'此处高度 '+round(y))
      }else if(name==='visible'){
        const i=idx(2),flags=['111','101','011'][i]
        boxes(['根','组','浪'],i===0?-1:i===1?1:0)
        desc('从根到浪 '+flags,i===0?'全部可见':'高亮层被隐藏，浪也不可见')
      }else if(name==='history'){
        const i=idx(4)
        boxes(['画 A','画 B','撤销','改画 C'],i-1)
        desc('可撤销 '+[0,1,2,1,2][i]+' 步','可重做 '+(i===3?1:0)+' 步')
      }else if(name==='save'){
        const i=idx(2)
        boxes(['文件名','扩展名','结果'],i)
        desc(['输入 tide','没有扩展名','补全后'][i],['检查最后一段路径','附加原生文档后缀','tide.strek.json'][i])
      }else if(name==='svg'){
        const i=idx(3)
        curve(['M56 94h.1','M56 94L118 34','M56 94L118 34C208 115 250 2 321 87','M56 94L118 34C208 115 250 2 321 87Z'][i])
        dot(56,94,5,green)
        desc(['M 定位','L 直线','C 三次曲线','Z 闭合'][i],['找到起点','连到下一个锚点','读取两个控制点','回到首点'][i])
      }
    }else if(k==='speedometer'){
      const speed=Math.round(p*36),point=u=>[178-79*Math.cos(Math.PI*u),102-79*Math.sin(Math.PI*u)]
      for(let n=0;n<=36;n++)dot(...point(n/36),n%6?1.8:3,muted,.72)
      line(178,102,...point(speed/36),green,3,.95);dot(178,102,4)
      desc(speed+' 米/秒','乘以 3.6 得到 '+(speed*3.6).toFixed(1)+' 千米/时')
    }else if(k==='velocity'){
      const point=u=>[26+300*u,18+85*u]
      line(26,18,26,105);line(26,18+85*800/1050,330,18+85*800/1050)
      path(20,point)
      const n=Math.round(p*50)
      dot(...point(n/50),5,orange)
      desc('第 '+n+' 步　·　'+(800-21*n)+' 厘米/秒','起点为 800，每步减去 21')
    }else if(k==='jumpLab'||k==='jump'){
      const curve=g=>{
        let vy=0,h=0
        return Array.from({length:121},(_,i)=>{
          if(i>8){
            vy+=i<=17?1:-(vy>0?21:g)/120
            h=Math.max(0,h+vy/120)
          }
          return h
        })
      }
      const values=curve(47),slow=curve(21),index=Math.round(p*120)
      const point=(i,a=values)=>[20+i*2.63,106-a[i]*38]
      line(14,106,342,106)
      for(let i=0;i<=120;i+=3)dot(...point(i,slow),1.8,muted,.62)
      path(60,u=>point(Math.round(120*u)),60,green)
      dot(...point(index),4,orange)
      desc(Math.round(index*1000/120)+' 毫秒　·　高度 '+Math.round(values[index]*1000)+' mm','初速 9 m/s，实线快落，点线恒定重力')
    }else if(k==='leap'){
      const point=u=>[26+306*u,102-78*4*u*(1-u)]
      line(16,102,343,102)
      for(let n=0;n<=16;n++)dot(...point(n/16),2.3,muted,.55)
      const [px,py]=point(p)
      line(px,102,px,py,orange,2)
      dot(px,py,5,green)
      desc('进度 '+percent+'%　·　'+(p===.5?'最高点':p<.5?'上升':'下降'),'高度比 '+round(4*p*(1-p)))
    }else if(['line','center'].includes(k)){
      const n=Math.round(3+p*10)
      line(24,65,339,65)
      for(let i=0;i<n;i++){
        const at=k==='center'?(i+.5)/n:i/(n-1)
        dot(24+at*315,65,5,i===0||i===n-1?green:stroke)
        if(k==='center')line(24+i*315/n,42,24+i*315/n,88)
      }
      if(k==='center')line(339,42,339,88)
      desc(n+(k==='center'?' 块木板':' 个点'),k==='center'?'第一个中心距起点半块木板':'首尾固定，中间有 '+(n-1)+' 段')
    }else if(['orbit','wheel','drag'].includes(k)){
      const dx=2*Math.round(250*p-150)
      const angle=k==='drag'?Math.max(-80,Math.min(80,30+dx/2)):round(p*360)
      const u=angle/360
      const point=v=>[176+47*Math.cos(v*Math.PI*2),62-47*Math.sin(v*Math.PI*2)]
      for(let j=0;j<36;j++)dot(...point(j/36),1.6,muted,.6)
      for(let i=0;i<(k==='wheel'?6:1);i++)line(176,62,...point(u+i/6),green,2,1)
      line(110,62,242,62);line(176,9,176,115)
      dot(...point(u),5,orange)
      if(k==='drag')desc('位移 '+dx+' 像素　·　旋转 '+angle+'°','先算 30 + n / 2，再限制到 ±80°')
      else desc('旋转 '+angle+'°','单位圆横坐标 '+round(Math.cos(u*Math.PI*2)))
    }else if(['wave','grid'].includes(k)){
      const n=k==='wave'?17:3+Math.round(p*13)
      for(let i=0;i<n;i++)for(let j=0;j<n;j++){
        const v=i/(n-1)-.5,w=j/(n-1)-.5,h=k==='grid'?0:13*Math.sin(16*Math.hypot(v,w)-2*p*Math.PI)
        dot(177+v*210+w*99,63+w*58-v*21-h,1.6,.15<h?green:stroke,.75+w*.45)
      }
      desc(n+' × '+n+'　·　'+n*n+' 个点',k==='grid'?'每次内层循环铺满一行':'离中心等距的点具有相同高度')
    }else if(k==='ring'){
      const point=u=>{
        const t=u*Math.PI*2,r=1+.24*Math.cos(3*t)
        return [167+r*Math.cos(2*t)*76,63+r*Math.sin(2*t)*38+9*Math.sin(3*t)]
      }
      for(let i=0;i<110;i++)dot(...point(i/110),1.7,muted,.4)
      dot(...path(100,point,percent),4,orange)
      desc('星轨结　·　'+percent+'%','角度逐步增加，半径周期变化')
    }else if(k==='depth'){
      const z=Math.round(4*p)-2,scale=4/(4-z),screen=Math.trunc(12*scale)
      for(let j=0;j<=6;j++)line(22+48*j,100,22+48*j,92)
      line(22,100,323,100)
      line(22,39,22+144,39,muted,6)
      line(22,73,22+12*12*scale,73,green,6,1)
      desc('z = '+z+'　·　放大系数 '+round(scale),'原坐标 12，投影取整后为 '+screen)
    }else if(k==='sphere'){
      for(let i=0;i<178;i++){
        const y=1-2*(i+.5)/178,r=Math.sqrt(1-y*y),a=i*2.399963+p*6.283
        const z=r*Math.sin(a)
        const scale=51
        dot(171+r*Math.cos(a)*scale,63+y*scale,1.9+.75*z,z>0?green:stroke,.68+.28*z)
      }
      desc('球面转动 '+round(360*p)+'°','近处的点更大、更亮')
    }else if(k==='inRing'){
      const dx=(p-.5)*6
      list.push(`<circle cx="177" cy="62" r="46" stroke="${stroke}" stroke-width="4" fill="none"/>`)
      dot(177,62);line(177,62,177+dx*23,62)
      dot(177+dx*23,62,6,Math.abs(dx)<2?green:orange)
      desc('横向距离 '+round(Math.abs(dx))+'　·　半径 2',Math.abs(dx)<2?'距离平方小于 4，位于圈内':'已触边或在圈外')
    }else if(['reward','combo','fade','follow'].includes(k)){
      const score=k==='reward'||k==='combo'
      const point=u=>[25+306*u,104-80*(score?Math.min(1,1.5*u):k==='fade'?(1-u)**2:1-Math.exp(-7*u))]
      line(25,16,25,104);line(25,104,331,104)
      path(45,point)
      const n=Math.round(15*p)
      dot(...point(score?n/15:p),5,orange)
      desc(score?'连续收集 '+n+' 次':'时间比例 '+p,score?'单次奖励 '+(100+10*Math.min(n,10))+' 分':k==='fade'?'剩余强度 '+round((1-p)**2):'累计跟随比例 '+round(1-Math.exp(-7*p)))
    }else if(k==='compare'){
      for(const [i,n] of [1,8,64,256].entries()){
        line(42,22+i*26,42+Math.log2(1+n)*35,22+i*26,stroke,5,.85)
        line(42,30+i*26,42+Math.log2(2+n/8000)*35,30+i*26,green,5,.9)
        list.push(`<text x="5" y="${30+i*26}" fill="#36567d" font-size="12">${n}</text>`)
      }
      desc('蓝色逐次扫描，绿色建表再查','工作量示意 · 横轴为对数尺度')
    }else if(['buy','sell'].includes(k)){
      const n=Math.round(10*p),amount=k==='buy'?n:10-n
      for(let i=0;i<10;i++)line(30+i*31,37,30+i*31,80,i<amount?green:stroke,19,.82)
      desc('持有 '+amount+' 股　·　现金 '+(10-amount)*10+' 元','示例股价 10 元，账户合计 100 元')
    }else if(['change','height','bounds','series','nextPrice','tick'].includes(k)){
      const series=[50,43,48,54,49,56,64,52,50,44,48,54,51,49,54,63,68,65,70,62,74]
      const index=Math.round(p*(series.length-1))
      const point=u=>[26+300*u,106-(series[Math.round(u*20)]-40)*2.4]
      for(let j=0;j<4;j++)line(25,23+j*26,330,23+j*26,muted,1,.24)
      path(20,point,20,muted,1.2);path(20,point,index,green,2.5)
      dot(...point(index/20),4.7,orange)
      const price=series[index]
      desc('样本 '+(index+1)+'　·　当前 '+price+' 元',k==='height'?'距顶部比例 '+round((74-price)/(74-43)):'对比起点 50 元，变化 '+(price-50)*2+'%')
    }else{
      const at=k==='train'?p*3%1:p
      const point=u=>[22+315*u,67-26*Math.sin(u*2*Math.PI)]
      path(52,point,52,muted,2)
      const t=k==='hover'?p:at,pos=point(t)
      if(k==='hover'){pos[1]-=14+8*Math.sin(4*Math.PI*p);line(pos[0],pos[1],...point(t),orange,1.5)}
      dot(...pos,5,green)
      if(k==='hover')desc('经过 '+round(p*Math.PI)+' 秒','悬浮高度 '+round(.38+.04*Math.sin(4*Math.PI*p))+' 米')
      else if(k==='advance')desc('速度 18 米/秒　·　经过 '+p+' 秒','从零前进至 '+round(p*18)+' 米')
      else desc(k==='train'?'循环位置 '+round(at):'经过 '+round(p*750)+' 米','路径比例 '+round(at))
    }
    return `<svg class="plot" viewBox="0 0 620 125" role="img" aria-label="${labels[k]||'工作量对比'}图解">${list.join('')}</svg>`
  }
  function figure(c,x,interactive){
    const start=c.id==='strek'?({entry:100,tools:100,spacing:25,validate:17,world:42,snap:54,threshold:65,dispatch:54,rect:100,ellipse:77,drag:80,mirror:70,angle:82,close:40,local:42,pairs:75,cubic:50,history:75,save:100,svg:100}[x.plot]??55):55
    const svg=draw(c,x,start),name=labels[idOf(c,x)]
    if(!svg)return ''
    return `<figure class="diagram"><div ${interactive?'id="plot"':''}>${svg}</div>${interactive&&name?`<label>${name}<input id="vary" aria-label="${name}" type="range" min="0" max="100" value="${start}"></label>`:''}</figure>`
  }
  return {draw,figure}
})()
if(typeof module!=='undefined')module.exports=Figures
