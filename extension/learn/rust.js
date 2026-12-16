'use strict'
// 知识点先看小例子，后面用同样的语法做作品。示例与练习使用不同的数据。
const prompts={
  hello:['程序从哪里开始？','fn main() {\n    println!("海风");\n}','从 main 进入，花括号内的语句顺序执行。println! 会显示引号中的海风并换行，双引号本身不会显示。'],
  size:['这行会显示 4 还是 12？','let laps = 4;\nprintln!("{}", laps * 3);','输出 12。let 给值起名字，* 先做乘法，{} 再替换成算好的结果。'],
  input:['给程序传入 5，n 是多少？','let n: i32 = std::env::args().nth(1)\n    .and_then(|s| s.parse().ok()).unwrap_or(8);','第 0 项是程序名，第 1 项才是第一个参数。把文字 5 解析成整数得到 5。没有参数或给的不是整数，就回退到 8。'],
  if:['9 除以 4，余数是多少？','let lane = 9 % 4;\nif lane == 1 { println!("左"); }','余数是 1，于是输出左。= 用于赋值，== 用于判断是否相等。'],
  loop:['数字 4 会出现吗？','for i in 1..4 {\n    println!("{}", i);\n}','只会出现 1、2、3。范围的右端点默认不包含在内。要包含 4，写成 1..=4。'],
  function:['double(3) 会得到几？','fn double(x: i32) -> i32 {\n    x * 2\n}','结果是 6。函数接收 i32，返回 i32。最后的表达式不加分号才会把值送回去。'],
  array:['读取第二格应该用哪个下标？','let route = [5, 9, 2];\nlet view = &route;\nprintln!("{}", view[1]);','显示 9。下标从 0 开始。view 用 & 借用 route，读完仍能用原数组。'],
  line:['3 个点之间有几段空隙？','for i in 0..3 {\n    println!("{}", i as f64 / 2.0);\n}','两段，所以把编号除以 2。得到 0、0.5、1。将结果乘以 2 再减 1，就能挪到以 0 为中心的坐标轴。'],
  orbit:['从最右边转过四分之一圈后在哪里？','let a = std::f64::consts::PI / 2.0;\nprintln!("{:.2} {:.2}", a.cos(), a.sin());','接近 (0, 1)。整圈是 2π 弧度，四分之一圈就是 π/2。用两位小数避免看到余弦计算留下的微小误差。'],
  depth:['同一个点靠近相机后，看上去会怎样？','let z = 2.0;\nlet k = 4.0 / (4.0 - z);\nprintln!("{}", 3.0 * k);','结果是 6，原先的横向距离被放大两倍。距离相机越近，分母越小，放大倍数就越大。'],
  drag:['想把旋转角度限制在正负 60° 以内，会得到多少？','let angle: i32 = 45 + 30;\nprintln!("{}", angle.clamp(-60, 60));','输出 60。clamp 会把越界的值拉回最近的边界，范围内的值保持不变。'],
  html:['从哪里能找到画布？','<h1>夜空</h1>\n<canvas id="stars"></canvas>','标题显示为夜空。id 是元素在这一页里的唯一标记，脚本可用 document.getElementById("stars") 找到这块画布。'],
  css:['哪个颜色通道最亮？',':root { --accent: #33ccff; }','末尾 ff 是蓝色通道，数值最大。色值依次是红 33、绿 cc、蓝 ff。改动这个变量，引用它的元素会一起变色。'],
  js:['函数名后面为什么没写括号？','canvas.addEventListener("click", reset);','传入 reset 就把函数交给浏览器，在点击时调用。写成 reset() 会立即执行。练习里要把单击换成双击。'],
  ring:['绕一圈时，波峰出现几次？','let t = std::f64::consts::PI / 6.0;\nlet z = 0.4 * (3.0 * t).sin();','出现三次。3.0 决定频率，0.4 决定高度。当 t 为 π/6，正弦等于 1，z 就是 0.4。'],
  grid:['两行三列时，哪个编号变化得更快？','for j in 0..2 {\n    for i in 0..3 { println!("{} {}", i, j); }\n}','先看到 0 0、1 0、2 0，再到 0 1。内层的 i 每次都变，外层的 j 要等一行完成后才变。'],
  wave:['离原点的水平距离是多少？','let x: f64 = 3.0;\nlet z: f64 = 4.0;\nlet d = (x * x + z * z).sqrt();','距离是 5。x 和 z 构成直角边，勾股定理给出斜边长度。把这个距离送给正弦函数，等距的点就能一起起伏。'],
  sphere:['球顶的一圈为什么缩成一个点？','let y: f64 = 1.0;\nlet r = (1.0 - y * y).sqrt();','当 y 等于 1，半径 r 为 0。再试 y 等于 0 的赤道，半径会回到 1。两个极点之间的截面都是圆。'],
  free:['怎样让圆变成一圈圈的螺旋？','let t: f64 = 0.25;\nlet a = 6.0 * std::f64::consts::PI * t;\nlet p = (a.cos(), 2.0*t - 1.0, a.sin());','让 t 由 0 走到 1。水平方向绕三圈，同时 y 从 −1 增长到 1。试着改圈数或让半径随 t 变小。']
}
const input='    let n: i32 = std::env::args().nth(1)\n        .and_then(|s| s.parse().ok()).unwrap_or(8);\n'
const values=(ns,fn)=>ns.map(n=>({n,expected:String(fn(n))}))
const sequence=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('\n')
const reward=n=>100+10*Math.min(n,10)
const awards=sequence(10,i=>reward(i+1)).replaceAll('\n',' ')
const obstacles='bar 66 0\nbeam 126 0\nwall 232 -1\nsweep 278 1'
function jumpRows(launch,fall=47){
  let h=0,vy=0
  return sequence(121,i=>{
    if(i>8){
      vy+=i<=17?launch/9:-(vy>0?21:fall)/120
      h=Math.max(0,h+vy/120)
    }
    return String(Math.round(h*1000))
  })
}
const moduleIds=['setup','tuning','gates']
function assemble(parts,fill=false){
  const main=fill?'    setup(320, 18, 3);\n    tuning();\n    gates();':'    // 先调用 setup(长度, 速度, 光照) 设置航线\n    // 再调用 tuning() 设置跳跃与奖励\n    // 最后调用 gates() 放置障碍'
  return 'fn main() {\n'+main+'\n}\n\n'+moduleIds.map(k=>parts[k].trim()).join('\n\n')+'\n'
}
function extend(base){
  for(const lesson of base)if(prompts[lesson.id])lesson.read=prompts[lesson.id]
  const list=base.slice(0,7)
  let section='状态和数值'
  function add(id,title,why,goal,hint,read,solution,from,to,tests,extra={}){
    const starter=solution.replace(from,to)
    if(starter===solution)throw Error('缺失 Rust 起稿 '+id)
    list.push({id,title,section,why,goal,hint,read,starter,solution,tests,...extra})
  }
  const program=(body,helper='')=>helper+(helper?'\n\n':'')+'fn main() {\n'+input+body.split('\n').map(x=>'    '+x).join('\n')+'\n}\n'
  add('mutable','每帧更新里程','let 默认把值固定下来。加 mut 才能改变这个变量。每次循环都在上一次的里程上继续累加。',
    '起点为 3 米。每秒向前 6 米，经过 n 秒后输出总里程。','把每次覆盖旧值的赋值改成 +=，循环开始前只初始化一次。',
    ['第二次加速后速度是多少？','let mut speed = 4;\nspeed += 3;\nspeed += 3;','先从 4 加到 7，再到 10。重复改变同一个值，就是在维护状态。'],
    program('let mut meters = 3;\nfor _ in 0..n {\n    meters += 6;\n}\nprintln!("{}", meters);'),
    'meters += 6','meters += 3',[...values([3,0,7],n=>3+6*n)])
  add('decimal','保留半秒的距离','整数除法会舍去小数。先用 as f64 转换类型，再乘 0.5。{:.1} 会固定显示一位小数。',
    '速度是 n 米每秒，输出半秒前进的米数，保留一位小数。','先转换 n，再做除法。用 2.0 表示浮点数。',
    ['下列两次除法相差多少？','let a = 5 / 2;\nlet b = 5_f64 / 2.0;','a 是 2，b 是 2.5。写 (5 / 2) as f64 也找不回已经丢失的小数。'],
    program('let d = n as f64 / 2.0;\nprintln!("{:.1}", d);'),'n as f64 / 2.0','(n / 2) as f64',values([5,8,21],n=>(n/2).toFixed(1)))
  add('speedometer','小应用 1 · 航速表','一小时有 3,600 秒，一千米有 1,000 米。从米每秒换算到千米每小时，要乘 3.6。',
    '依次输出 0 到 n 米每秒对应的时速，保留一位小数。通过后拖动滑块，查看滑板的速度表。','用 ..= 包含最后一个速度。把每个整数转换为 f64 再换算。',
    ['速度表的指针该指到哪里？','let ms = 10.0;\nprintln!("{:.1}", ms * 3.6);','10 米每秒对应 36.0 千米每小时。网页会把每一行输出接到一个滑块刻度。'],
    program('for speed in 0..=n {\n    let kph = speed as f64 * 3.6;\n    println!("{:.1}", kph);\n}'),
    '* 3.6','* 1.0',values([36,5,0],n=>sequence(n+1,i=>(i*3.6).toFixed(1))),{app:'航速表'})
  section='所有权与数据结构'
  add('borrow','借用一张通行证','String 拥有一段文字。按值传给函数时所有权会移走。函数只需要看这段文字，可以接收 &str，让调用者继续拥有原来的 String。',
    '先把港口名借给 inspect，输出字节数，再用原变量打印港口名。保持函数参数为 &str。','使用 &port 借用原字符串。这里的英文名每个字符占一个字节。',
    ['为什么把 name 交给另一个变量后不能再用？','let name = String::from("Bay");\nlet view = &name;\nprintln!("{} {}", view, name);','String 的所有权可以转移。这里的 & 创建一个引用，view 只借看数据，所以两处都能读到 Bay。'],
    program('let port = format!("Bay{}", n);\nprintln!("{}", inspect(&port));\nprintln!("{}", port);','fn inspect(name: &str) -> usize {\n    name.len()\n}'),
    'inspect(&port)','inspect("Bay")',values([2,17,103],n=>'Bay'+n).map(({n,expected})=>({n,expected:expected.length+'\n'+expected})))
  add('refill','用可变借用充能','&mut 允许一个函数临时修改外部变量。*energy 访问引用指向的值，min(5) 把电量限制在五格。',
    '已有两格电量，收集 n 颗星。修改传入的变量，每颗星加一格，最多五格。','先做加法，再对整体调用 .min(5)。函数返回后再打印电量。',
    ['谁的数值发生了变化？','let mut score = 1;\nlet place = &mut score;\n*place += 2;','score 变成 3。place 指向它，并且在这次可变借用结束之前，不能再通过其他引用同时读写同一位置。'],
    program('let mut energy = 2;\ncharge(&mut energy, n);\nprintln!("{}", energy);','fn charge(energy: &mut i32, stars: i32) {\n    *energy = (*energy + stars).min(5);\n}'),
    '(*energy + stars).min(5)','*energy + stars',values([8,0,2,3],n=>Math.min(5,n+2)))
  add('slice','让星星排成一列','Vec 可以在循环里用 push 增长。函数参数 &[i32] 借用一段连续数据，既可接收数组的切片，也可接收 Vec 的切片。',
    '把前 n 个正整数放进 Vec，再遍历切片求和。n 可以是零。','把右端点包含在范围里。for &x in items 会把每个整数复制出来。',
    ['空的清单能追加吗？','let mut xs = Vec::new();\nxs.push(8);\nxs.push(3);\nlet first = &xs[..1];','能。追加后列表有两项。借用的切片从下标 0 到 1 之前，只包含 8。'],
    program('let mut xs = Vec::new();\nfor i in 1..=n { xs.push(i); }\nprintln!("{}", sum(&xs));','fn sum(items: &[i32]) -> i32 {\n    let mut total = 0;\n    for &x in items { total += x; }\n    total\n}'),
    '1..=n','1..n',values([4,0,1,10],n=>n*(n+1)/2))
  add('board','给滑板定义结构体','struct 用字段把同一件事的数据放在一起。impl 给结构体加方法，&self 借用当前对象，调用处用点号访问方法。',
    '滑板每秒走 18 米，已滑行 n 秒。在 distance() 里返回它走过的米数。','用 self.speed 和 self.seconds 读取两个字段。',
    ['同一类型能有几块滑板？','struct Board { speed: i32 }\nlet a = Board { speed: 16 };\nlet b = Board { speed: 20 };','能创建很多实例。a.speed 得到 16，b.speed 得到 20。字段的名称描述各个数的意义。'],
    program('let board = Board { speed: 18, seconds: n };\nprintln!("{}", board.distance());','struct Board { speed: i32, seconds: i32 }\n\nimpl Board {\n    fn distance(&self) -> i32 {\n        self.speed * self.seconds\n    }\n}'),
    'speed * self.seconds','speed + self.seconds',values([3,0,9],n=>18*n))
  add('signals','区分三种障碍','enum 让数据只能是列出的情况之一。match 给每种情况分配一种处理方式，缺一项时编译器会提醒你。',
    '0 表示矮栏，1 表示高货箱，其他数字表示长栏。分别输出 hop、turn、jump。','高箱无法跃过，要靠横移绕开。修正 Wall 分支。',
    ['图标应该配哪一个动作？','enum Light { Green, Red }\nlet light = Light::Green;\nlet go = match light {\n    Light::Green => true,\n    Light::Red => false,\n};','go 为 true。match 本身有结果，这个结果也可以用 let 接住。'],
    program('let gate = match n {\n    0 => Gate::Bar,\n    1 => Gate::Wall,\n    _ => Gate::Beam,\n};\nlet action = match gate {\n    Gate::Bar => "hop",\n    Gate::Wall => "turn",\n    Gate::Beam => "jump",\n};\nprintln!("{}", action);','enum Gate { Bar, Wall, Beam }'),
    'Wall => "turn"','Wall => "jump"',values([1,0,2,8],n=>n===0?'hop':n===1?'turn':'jump'))
  add('option','处理缺少的输入','parse::<u32>() 尝试把文字转成无符号整数。成功时得到 Ok，失败时得到 Err。ok() 再把它变成 Option，有值是 Some，没有值是 None。',
    '传入一个十进制电量。合法值上限为 5，负数或无效文字回退到 0。','用 .ok().unwrap_or(0) 处理失败，再用 .min(5) 限制上限。',
    ['输入问号时会发生什么？','let x = "?".parse::<u32>();\nlet n = x.ok().unwrap_or(2);','问号无法解析。ok() 得到 None，unwrap_or 返回默认值 2。这个写法也用在前面读取 n 的代码里。'],
    'fn main() {\n    let raw = std::env::args().nth(1).unwrap_or_default();\n    let value = raw.parse::<u32>().ok().unwrap_or(0);\n    println!("{}", value.min(5));\n}\n',
    'unwrap_or(0)','unwrap_or(1)',values([2,'?',-1,9,0],n=>Number.isInteger(n)&&n>0?Math.min(5,n):0))
  section='游戏规则与运动'
  add('combo','小应用 2 · 连击计分板','用一个纯函数计算每颗星的分值。把当前分数累加起来就是排行榜的总分。为避免奖励无限增长，只计算前十连。',
    '从 1 到 n 依次输出单星分值和累计分值，用空格分隔。基础 100 分，每连击增加 10 分，最多 200 分。','把连击次数和 10 比较，取两者的较小值。可以拖到第 11 颗看是否封顶。',
    ['第三颗星拿多少？','let points = 100 + 3 * 10;\nlet total = 110 + 120 + points;','单颗得 130，三颗总分为 360。单次奖励封顶后，累计总分仍会继续增加。'],
    program('let mut total = 0;\nfor i in 1..=n {\n    let points = reward(i);\n    total += points;\n    println!("{} {}", points, total);\n}','fn reward(combo: i32) -> i32 {\n    100 + 10 * combo.min(10)\n}'),
    'combo.min(10)','combo',values([24,3,11],n=>{let sum=0;return sequence(n,i=>{const a=reward(i+1);sum+=a;return a+' '+sum})}),{app:'连击计分板'})
  add('velocity','时间步与重力','把一秒拆成相同的小段。每步先更新速度，再用新速度更新位置。上升速度逐渐减到 0，之后速度为负，板开始落下。',
    '初速为 800 厘米每秒，每步 0.01 秒，每步竖直速度减少 21 厘米每秒。输出走过 n 步后的速度，保留负号。','循环内修改 vy。这里要减去每一步的速度变化，不要在最高点把它截断。',
    ['速度变负就到地面了吗？','let mut vy = 20;\nvy -= 21;','vy 等于 −1，表示已经开始下降。还要检查高度是否降到零才能判断落地。'],
    program('let mut vy = 800;\nfor _ in 0..n { vy -= 21; }\nprintln!("{}", vy);'),
    'vy -= 21','vy += 21',values([1,0,38,39,65],n=>800-n*21))
  add('jumpLab','小应用 3 · 跳跃实验室','每秒 120 步。前 8 步屈膝，第 9 至 17 步逐渐蹬板。为了慢起快落，游戏把上升和下降的加速度大小分别设为 21 和 47 米/秒²。现实中，同一地点的重力加速度不会因上升或下降而改变。',
    '修正下落分支，每步输出离地高度的整数毫米数。通过后拖到 883 毫秒，对比你的实线和下落仍用 21 的虚线。','vy 大于 0 表示上升，否则用 47.0。每步持续 1/120 秒。先用加速度改变速度，再用速度改变高度。',
    ['怎样只缩短下落时间？','let g = if vy > 0.0 { 21.0 } else { 47.0 };\nvy -= g * dt;\nh = (h + vy * dt).max(0.0);','增大下降阶段的加速度能更快落地，下一次起跳也能更早。max(0.0) 保持高度非负。只改下降分支，最高点就不会变。'],
    program('let mut h: f64 = 0.0;\nlet mut vy = 0.0;\nfor i in 0..=120 {\n    if i > 8 {\n        if i <= 17 {\n            vy += n as f64 / 9.0;\n        } else {\n            let g = if vy > 0.0 { 21.0 } else { 47.0 };\n            vy -= g / 120.0;\n        }\n        h = (h + vy / 120.0).max(0.0);\n    }\n    println!("{}", (h * 1000.0).round() as i32);\n}'),
    'else { 47.0 }','else { 21.0 }',values([9,8,10],jumpRows),{
      app:'跳跃实验室',compare:jumpRows(9,21),
      checkpoint:'本课实测　n = 9，轻按时第 106 步约为 883 毫秒。下降用 47 已落地，用 21 仍离地 1.209 米。两者最高都约 2.266 米。这里没有模拟空气阻力。相邻高度之差除以时间得到速度，再比较速度变化才能求加速度。'
    })
  list.push(...base.slice(7))

  section='终极项目 · 逐风海湾'
  const part=(name,entry)=>({part:true,entry:'\nfn main() {\n    '+name+'('+entry+');\n}\n'})
  add('setup','设置起点与终点','先写一段只负责航线设置的函数。println! 可以把多个变量按顺序填入一行。砺石会附上 main 调用你的函数，点击「运行入口」可以查看。',
    '让 setup 接收距离、速度和光照编号，依次输出 BAY、距离、速度、光照。四项之间各有一个空格。','示例 BAY 320 18 3 表示长 320 米、速度 18 米每秒、落霞。保留三个参数的顺序。',
    ['颜色编号有什么作用？','setup(480, 19, 4);','1 晴空，2 青潮，3 落霞，4 暮蓝，5 星夜，6 日出。这里要打印 BAY 480 19 4。'],
    'fn setup(length: i32, speed: i32, light: i32) {\n    println!("BAY {} {} {}", length, speed, light);\n}\n',
    'length, speed, light','length, light, speed',values([320,480,750],n=>'BAY '+n+' 18 3'),part('setup','std::env::args().nth(1).and_then(|s| s.parse().ok()).unwrap_or(320), 18, 3'))
  add('tuning','接入动力与奖励','把两个小应用里的规则带进游戏。第一行输出弹跳参数，第二行输出第 1 至 10 连的分数。第 11 颗开始沿用第 10 项。',
    '第一行输出 JUMP 9 47。再用 print! 逐项拼出 SCORE 和十个连击奖励，最后换行。','print! 不换行。先打印 SCORE，再输出十次空格和单星奖励。区间应该包含 10。',
    ['速度和重力分别影响什么？','println!("JUMP {} {}", 9, 47);\nprint!("SCORE");\nprint!(" {}", 110);','起跳速度越大，同样的上升重力下跳得越高。下降加速度越大，落地越快。分数表只影响连击计分。'],
    'fn tuning() {\n    println!("JUMP 9 47");\n    print!("SCORE");\n    for combo in 1..=10 {\n        print!(" {}", 100 + 10 * combo);\n    }\n    println!();\n}\n',
    '1..=10','1..10',[{expected:'JUMP 9 47\nSCORE '+awards}],part('tuning',''))
  add('gates','小应用 4 · 航线预览','一个元组可以把种类、里程和左右位置绑在一起。数组按前进顺序摆放元组。每次循环用模式 (kind, s, x) 同时取出三个值。',
    '把 4 个障碍按顺序摆好。66 米放居中矮栏，126 米放长栏，232 米放左偏 1 米的货箱，278 米放相位 1 的移动栏。',
    'bar 是矮栏，beam 是长栏，wall 是货箱，sweep 是移动栏。货箱的最后一项用 −1，移动栏的最后一项是摆动的起始相位。',
    ['负数是哪个方向？','let gate = ("wall", 232, -1);\nprintln!("{}", gate.2);','沿前进方向看，负数在左侧，正数在右侧。元组字段从 0 编号，gate.2 是第三个值。'],
    'fn gates() {\n    let items = [\n        ("bar", 66, 0),\n        ("beam", 126, 0),\n        ("wall", 232, -1),\n        ("sweep", 278, 1),\n    ];\n    for (kind, s, x) in items {\n        println!("{} {} {}", kind, s, x);\n    }\n}\n',
    '232, -1','232, 1',[{expected:obstacles}],{...part('gates',''),app:'航线预览'})
  const parts=Object.fromEntries(list.filter(l=>l.part).map(l=>[l.id,l.solution]))
  const text=assemble(parts,true)
  list.push({
    id:'finalBay',title:'终极项目 · 我的海湾',section,final:true,
    why:'Rust 生成关卡和规则，Three.js 负责绘制与交互。把前三个函数按顺序接到 main，检查通过后直接试跑，再导出你的完整游戏。',
    goal:'在 main 中调用 setup、tuning、gates。先用 320 米、18 米每秒、光照 3，跑通后自由改变参数。前面做完的模块可从「组装我的代码」载入。',
    hint:'依次写 setup(320, 18, 3) 和两个无参数函数调用，行末加分号。调整长度时注意给跳台前后留空，打开「设计规则」查看可用范围。',
    read:['这三个函数怎样组成一条赛道？','setup(320, 18, 3);\ntuning();\ngates();','先定义世界，再指定弹跳、计分和障碍。检查器读取你的真实输出。通过后试跑，看看刚才摆的四个障碍能否顺利越过。'],
    starter:assemble(parts),solution:text,tests:[{expected:'BAY 320 18 3\nJUMP 9 47\nSCORE '+awards+'\n'+obstacles}]
  })
  return list
}
module.exports={extend,assemble,moduleIds}
