'use strict'
// 参考解来自游戏本身。更改 rules.js 时，会同步改变对应的判题目标。
const Chapters=(function(rules,read){
  const all=[]
  function add(key,title,why,goal,hint,starter,cases,file,sample,tryIt){
    const [params,solution]=rules[key].toString().split('=>').map(s=>s.trim())
    const args=params.replace(/[()\s]/g,'').split(',')
    all.push({key,title,why,goal,hint,starter,cases,file,sample,tryIt,solution,args,params})
  }
  add('fraction','让相机找到赛道',
    'Three.js 的场景像一座摄影棚。相机决定从哪里看，渲染器把画面画在网页上。曲线用 0 表示起点、1 表示终点。JavaScript 里，箭头左边是输入，右边是计算结果。',
    '用里程 s 和总长 length 算出比例。走到 375 米时应得到 0.5。',
    '把路程除以总长。除法符号是 /，变量名区分大小写。','s',
    [[0,750],[375,750],[750,750],[40,160]],'track.js',
    'const curve = new THREE.CatmullRomCurve3(knots)\nconst p = curve.getPointAt(u)\ncamera.lookAt(p)\nrenderer.render(scene, camera)',
    '拖动下方里程，观察相机能否跟着曲线上同一段距离移动。')
  add('center','一块块铺木板',
    '循环从 0 开始给木板编号。每段长 step 米，第 i 段起点是 i × step。板的中心还要再往前半段。游戏里一米有两块板。',
    '让光标落在第 i 块木板的正中。step 为 0.5 时，第 0 块中心应为 0.25 米。',
    '先把编号加 0.5，再用 * 乘板长。括号里的运算优先执行。','i * step',
    [[0,.5],[1,.5],[5,.5],[4,1.6]],'track.js',
    'for (let j = 0; j < 2; j++) {\n  const m = frame(s + Rules.center(j, 0.5))\n  const bolt = m.at(4.79, 0.003)\n}',
    '从上方检查横线。改变木板编号，看看标记是否总在两条缝的中间。')
  add('hover','让岚的滑板悬浮',
    '场景的 y 轴朝上。Math.sin 会在 −1 和 1 之间往复。乘一个小振幅，再加固定高度，能让板子上下轻轻浮动。t 的单位是秒。',
    '让板底平均离地 0.38 米，上下各动 0.04 米。把 4 * t 传给正弦函数。',
    '先写 0.38 + 0.04 * …。Math 的 M 大写，sin 的参数放在括号里。','0.38',
    [[0],[Math.PI/8],[.88],[1.63],[3.6]],'rider.js',
    'const lift = Rules.hover(t)\npivot.position.y = lift + p.h\n// 人物和滑板同在 pivot 组内',
    '注视脚底和地面阴影。试着让滑板浮得更高，再调回目标。')
  add('advance','滑行速度与帧率',
    '浏览器用 requestAnimationFrame 请求下一帧。每帧相隔的时间会变化。用秒数 dt 乘以每秒米数 speed，就得到这一小步的位移。',
    '从旧里程 s 算出新里程。速度 18 米/秒，经过 0.5 秒应该前进 9 米。',
    '速度乘时间，再加到已有里程。把时间换成 0 时，里程应该不变。','s + speed',
    [[0,18,.5],[11,12,0],[140,30,1/120],[8,7,.3]],'race.js',
    'const tick = 1 / 120\np.s = Math.min(length,\n  Rules.advance(p.s, p.speed, tick))',
    '尝试改变每秒米数。比较码头两侧物体向后移动的速度。')
  add('follow','平滑的追尾镜头',
    '每次转向只移动相机与目标横向间距的一部分，叫插值。Math.exp(x) 求 e 的 x 次方。负指数会随时间衰减，剩余距离越来越短。',
    '镜头每步跟随的比例应是 1 减去 e 的 −7 × dt 次方，dt 为 0 时返回 0。',
    '使用 Math.exp(-7 * dt)。想想应该从哪个数里减去它。','Math.exp(-7 * dt)',
    [[0],[1/60],[.05],[.15],[.36]],'game.js',
    'camX += (p.x - camX) * Rules.follow(dt)\ncamera.position.copy(slope.at(camX, 4.59))',
    '信使会左右换线。对比相机瞬间跟上和逐渐跟上的感觉。')
  add('jump','起跳和落地',
    '滑板先下压 8 步，再用 9 步向上加速。离板后，上升速度每秒减少 21 米/秒。到顶后游戏改用 47 米/秒² 加快下落。每一步都只有 1/120 秒。',
    '补完上升阶段的速度公式。传入 vy 和 dt，返回按 21 米/秒² 减速后的速度。下降由另一个分支负责。',
    '每小步的速度变化量为 −21 * dt。到最高点时速度接近 0。','vy + 21 * dt',
    [[7.8,.1],[0,1/60],[-2,.3],[11.8,.25]],'race.js',
    'p.vy = p.vy > 0 ? Rules.jump(p.vy, dt) : p.vy - 47 * dt\np.h = Math.max(0, p.h + p.vy * dt)',
    '拖动起跳速度。观察下蹲、蹬板、升到最高点和快速回落，想一想为什么落下需要的时间更短。')
  add('inRing','穿过加速环',
    '通过光环的那一刻，只需检查信使与圆心在横向 x 和竖向 y 的偏差。小于号会产生布尔值 true 或 false，游戏用它决定是否提速。',
    '用平方距离判断是否进入半径 radius 以内。恰好落在边界上时返回 false。',
    '横向平方加竖向平方，小于半径平方。平方可写作 x * x。','x < radius',
    [[0,0,1.86],[2,0,1.86],[-2.2,0,1.86],[.6,1.9,2],[1,1,1.4],[3,4,5],[1,-1,2]],'race.js',
    'if (Rules.inRing(dx, p.h + 1.2 - o.h, 1.86)) {\n  p.rings++\n  p.boost = 1.55\n}',
    '向左右移动滑板，在圆心、边缘和环外分别检查命中状态。')
  add('fov','冲刺时拉开视野',
    '透视相机的 fov 是纵向视角，单位是度。冲刺强度 power 从 0 升到 1 时，视角会稍微变大，让路两侧的景物进入画面。',
    '普通滑行为 58°，全速冲刺为 69°，中间按直线变化。',
    '先算两个视角相差几度，差值乘以 power 再加起始值。','58 + power',
    [[0],[.15],[.5],[1]],'game.js',
    'camera.fov = Rules.fov(power)\ncamera.updateProjectionMatrix()',
    '拖动强度。相机站在原地，注意画面两侧能多看到多少。')
  add('wheel','让摩天轮转起来',
    'Three.js 的 rotation 用弧度表示角度。转一整圈是 2π。把经过的时间 t 除以周期 period，再换成弧度。吊舱同时向反方向转同样的角度，乘客才能坐正。',
    '算出匀速旋转的角度，转完一圈应为 2 * Math.PI。',
    'Math.PI 就是圆周率。t 经过半个周期，角度应该是 π。','t / period',
    [[0,42],[10.5,42],[42,42],[17,5]],'harbor.js',
    'rotor.rotation.z = Rules.wheel(t, 42)\ncabin.rotation.z = -rotor.rotation.z',
    '缩短周期，再盯住一个吊舱。观察它怎样抵消父组的旋转。')
  add('train','让观光列车循环',
    '轨道是一段有限的直线。% 取除法的余数，列车离开一端就能从另一端再次出现。把跳回起点的位置放在镜头外，乘客看不到接缝。',
    '用正时间 t、速度 speed 和线路长度 span 算出循环距离。跑完一整圈应回到 0。',
    '先用乘法算总路程，再对 span 取余。','t * speed',
    [[0,12,50],[2,12,50],[5,10,50],[14,9,41],[41,14,491]],'harbor.js',
    'const s = Rules.train(t, speed, span)\ntrain.position.x = s - span / 2',
    '调快小火车，观察车头滑过拱桥，全部车厢是否一起移动。')
  add('leap','海豚跃水曲线',
    '一次跳跃的进度 u 从 0 走到 1。u 和 1 − u 相乘，两端为 0，中间最大值是 0.25。这个对称曲线特别适合表现出水再入水。',
    '让海豚在 u 为 0.5 时正好高出起点 height 米，两端都回到起点。',
    '先将 u * (1 - u) 放大 4 倍，再乘 height。','height * u',
    [[0,4],[1,4],[.5,4],[.25,3.5],[.76,5]],'sea.js',
    'const y = Rules.leap(u, h) - 1\ng.position.set((u - 0.5) * 13, y, z)',
    '把跃起高度从 3 米调到 6 米，观察头部朝向如何随轨迹改变。')
  add('fade','做出发光尾迹',
    '游戏会记录板尾刚刚经过的位置，把相邻两点连成带子。age 是从 0 到 1 的归一化年龄。让亮度随年龄衰减，尾端就会消失在空中。',
    '计算剩余寿命的平方。新粒子亮度为 1，半程是 0.25，到终点为 0。',
    '剩余寿命是 1 - age。用括号包起来，再相乘。','1 - age',
    [[0],[.2],[.5],[.91],[1]],'effects.js',
    'const age = j / (steps - 1)\nconst alpha = Rules.fade(age)\ntints[j * 6 + i] = alpha',
    '查看弯道尾迹。拖动年龄，比较线性衰减和平方衰减。')
  add('pixelRatio','控制高分屏的工作量',
    '屏幕像素密度翻倍，绘制的像素可能变为四倍。先限制像素密度，再把不动的零件合成网格。摩天轮和火车需要运动，不能和桥墩合在一起。',
    '取设备倍率 device 与画质上限 cap 中较小的一个。设备倍率为 1 时不要额外放大。',
    '使用 Math.min(a, b) 返回两个数中的较小者。','Math.max(device, cap)',
    [[1,1.75],[2,1.5],[3,1],[.8,.8]],'art.js · game.js',
    'bake(platform)\nrenderer.setPixelRatio(Rules.pixelRatio(device, cap))\nrenderer.render(scene, camera)\nconsole.log(renderer.info.render.calls)',
    '改变倍率上限。对照实际画布分辨率和绘制调用数，分辨率改变不会使物体数量改变。')
  add('reward','设计连击分数',
    '每收一颗星会增加连击数 streak。为了不让后半程分数无限膨胀，奖励只累计前十次。漏掉一颗就会断连。',
    '每颗星基础 100 分，每次连击加 10 分，从第十次起最多得 200 分。',
    '用 Math.min(streak, 10) 取有上限的连击数。','100 + 10 * streak',
    [[1],[4],[10],[11],[24]],'race.js',
    'p.streak++\np.score += Rules.reward(p.streak)\np.energy = Math.min(5, p.energy + 1)',
    '拖到第 11 次，再和第 10 次比较。学完后可以导出项目，按搭建指南从空页重做。')

  function check(chapter,code){
    const run=read(code,chapter.args)
    const number=v=>typeof v==='boolean'?String(v):String(+v.toFixed(6))
    const tests=chapter.cases.map(values=>{
      const got=run(...values),want=rules[chapter.key](...values)
      const ok=typeof want==='boolean'?got===want:typeof got==='number'&&Math.abs(got-want)<1e-6
      return {ok,label:values.map((v,i)=>chapter.args[i]+'='+number(v)).join('，'),got:number(got),want:number(want)}
    })
    return {tests,passed:tests.every(t=>t.ok),run}
  }
  return {all,check}
})(typeof module==='undefined'?Rules:require('./rules'),typeof module==='undefined'?readFormula:require('./formula'))
if(typeof module!=='undefined')module.exports=Chapters
