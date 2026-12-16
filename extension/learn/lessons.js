'use strict'
// 课程与判题共用一份定义。代码只由学习者主动运行，预览只接收有限数值。
const languages={
  c:{name:'C 语言',file:'main.c',tag:'C17',intro:'看懂类型、循环和数组，亲手算出每个点的位置。'},
  python:{name:'Python',file:'main.py',tag:'Python 3',intro:'先用几行代码看到结果，再用函数描绘曲线。'},
  rust:{name:'Rust',file:'main.rs',tag:'Rust 2021',intro:'从零开始，做 4 个小应用和粒子网站，最终设计自己的海湾游戏。'}
}
const sequence=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
const tau=2*Math.PI
const shapes={
  line:n=>sequence(n,i=>[2*i/(n-1)-1,0,0]),
  orbit:n=>sequence(n,i=>[Math.cos(i*tau/n),Math.sin(i*tau/n),0]),
  ring:n=>sequence(n,i=>{
    const t=tau*i/n,r=1+0.24*Math.cos(3*t)
    return [r*Math.cos(2*t),r*Math.sin(2*t),0.24*Math.sin(3*t)]
  }),
  grid:n=>sequence(n*n,i=>[i%n*2/(n-1)-1,0,Math.floor(i/n)*2/(n-1)-1]),
  wave:n=>shapes.grid(n).map(([x,_,z])=>[x,0.28*Math.sin(8*Math.hypot(x,z)),z]),
  sphere:n=>sequence(n,i=>{
    const y=1-2*(i+0.5)/n,r=Math.sqrt(1-y*y),a=i*Math.PI*(3-Math.sqrt(5))
    return [r*Math.cos(a),y,r*Math.sin(a)]
  }),
  free:n=>sequence(n,i=>{
    const u=i/(n-1),t=u*tau*4
    return [0.78*Math.cos(t),2*u-1,0.78*Math.sin(t)]
  })
}
function course(lang){
  if(!Object.hasOwn(languages,lang))throw Error('请选择 C、Python 或 Rust。')
  const pick=(c,p,r)=>({c,python:p,rust:r})[lang]
  const lines=(s,n)=>s.split('\n').map(line=>' '.repeat(n)+line).join('\n')
  function program(body,input=false,pre=''){
    const head=pre?pre+'\n\n':''
    return pick(
      '#include <stdio.h>\n'+(input?'#include <stdlib.h>\n#include <math.h>\n':'')+'\n'+head+
        'int main('+(input?'int argc, char **argv':'void')+') {\n'+(input?'    int n = argc > 1 ? atoi(argv[1]) : 8;\n':'')+lines(body,4)+'\n    return 0;\n}\n',
      (input?'import sys, math\n\n':'')+head+(input?'n = int(sys.argv[1]) if len(sys.argv) > 1 else 8\n':'')+body+'\n',
      head+'fn main() {\n'+(input?'    let n: i32 = std::env::args().nth(1)\n        .and_then(|s| s.parse().ok()).unwrap_or(8);\n':'')+lines(body,4)+'\n}\n')
  }
  const out=expr=>pick('printf("%d\\n", '+expr+');','print('+expr+')','println!("{}", '+expr+');')
  const point=(x,y,z)=>pick(`printf("%.7f %.7f %.7f\\n", ${x}, ${y}, ${z});`,`print(${x}, ${y}, ${z})`,`println!("{} {} {}", ${x}, ${y}, ${z});`)
  const loop=(v,s)=>pick('for (int '+v+' = 0; '+v+' < n; ++'+v+') {\n'+lines(s,4)+'\n}', 'for '+v+' in range(n):\n'+lines(s,4),'for '+v+' in 0..n {\n'+lines(s,4)+'\n}')
  const def=(v,x)=>pick('double ','','let ')+v+' = '+x+pick(';','',';')
  const f=v=>pick('(double)'+v,v,'('+v+' as f64)')
  const trig=(name,x)=>pick(name+'('+x+')','math.'+name+'('+x+')','('+x+').'+name+'()')
  const pi=pick('acos(-1.0)','math.pi','std::f64::consts::PI')
  const list=[]
  let section='起步'
  function add(id,title,why,goal,hint,solution,from,to,tests,more={}){
    const starter=solution.replace(from,to)
    if(starter===solution)throw Error('练习缺失 '+id)
    list.push({id,title,section,why,goal,hint,starter,solution,tests,...more})
  }
  const cases=(nums,fn)=>nums.map(n=>({n,expected:String(fn(n))}))
  const once=expected=>[{expected:String(expected)}]
  add('hello','点亮第一行',pick(
    '程序从 main 开始。尖括号里的 stdio.h 提供 puts，它会把双引号中的文字输出到屏幕并换行。每条语句用分号结束。',
    'Python 从上到下执行。print 是输出函数，括号里的双引号把文字标成字符串。改完后点「运行并检查」。',
    '程序从 fn main() 的花括号里开始执行。println! 是输出一行文字的宏，双引号包住内容，行末保留分号。'),
    '把 Hello 改成 Knox，运行后检查大小写。','只替换引号里的文字。Knox 的第一个字母 K 大写，后面的 nox 小写。保留引号和括号。',
    program(pick('puts("Knox");','print("Knox")','println!("Knox");')),'Knox','Hello',once('Knox'))
  add('size','变量与点数',pick(
    'int 保存整数。rows 是行数，cols 是每行的点数。printf 中的 %d 会被后面的整数替换，\\n 表示换行。',
    '等号把右侧的值存到左侧的名字里。变量可以相乘，再把结果交给 print。',
    'let 声明变量，默认不可变。println! 中的 {} 会显示后面的表达式，整数类型可由编译器推断。'),
    '一行 12 个点，一共 8 行。用 rows 和 cols 算出点阵总数。','用 * 乘法。试着先心算 8 × 12，再核对结果。',
    program(pick('int rows = 8, cols = 12;','rows = 8\ncols = 12','let rows = 8;\nlet cols = 12;')+'\n'+out('rows * cols')),'rows * cols','rows + cols',once(96))
  const inputNote=pick('argv[1] 是运行时送来的第一个参数，atoi 把文字变成整数。','sys.argv[1] 取到第一个参数，int 把文字变成整数。','nth(1) 取到第一个参数，parse 把文字转成 i32，缺少有效值时用 8。')
  add('input','让尺寸可变',inputNote+' 以后练习会自动给 n 传入不同数值。暂时保留读取它的那一行。',
    '让边长为 n 的正方形点阵输出总点数。测试会改变 n。','把常量换为 n，正方形的两条边一样长。',
    program(out('n * n'),true),'n * n','n * 2',cases([8,3,17],n=>n*n))
  add('if','按条件分流','余数运算符 % 可以把粒子分组。n % 2 是除以 2 后的余数，== 判断两边是否相等。'+pick('判断条件要用圆括号包住。','冒号后的分支缩进四个空格。','条件必须是布尔值，两个分支用花括号。'),
    '偶数输出 A，奇数输出 B。用余数修好判断条件。','偶数除以 2 的余数是 0。',
    program(pick('if (n % 2 == 0) {\n    puts("A");\n} else {\n    puts("B");\n}','if n % 2 == 0:\n    print("A")\nelse:\n    print("B")','if n % 2 == 0 {\n    println!("A");\n} else {\n    println!("B");\n}'),true),'% 2 == 0','% 2 == 1',cases([8,3,0,11],n=>n%2?'B':'A'))
  add('loop','重复生成粒子',pick('for 先令 i = 0，每轮检查 i < n，轮末 ++i 让 i 加一。','range(n) 会依次给出 0 到 n−1。循环体的缩进决定哪些语句会重复。','0..n 会依次给出 0 到 n−1，循环体每次拿到一个新的 i。'),
    '为 n 个点编号，从 1 到 n，每行只输出一个编号。','循环第一次 i 等于 0。输出时加一，循环次数保持不变。',
    program(loop('i',out('i + 1')),true),'i + 1','i',cases([5,1,9],n=>sequence(n,i=>i+1).join('\n')))
  add('function','写一个变换函数',pick('函数名之前的 int 是返回类型，参数 int x 是它接收的数，return 把结果交还给调用者。','def 定义函数，调用 shift(n) 时会把 n 绑定到参数 x，return 交回计算结果。','参数和返回值都用 i32 标明类型。函数最后一行的表达式不加分号就会成为返回值。'),
    '把坐标放大两倍，再向左平移 3。把公式写进 shift。','用 x 表示原坐标。先乘 2，再减 3。',
    program(out('shift(n)'),true,pick('int shift(int x) {\n    return 2 * x - 3;\n}','def shift(x):\n    return 2 * x - 3','fn shift(x: i32) -> i32 {\n    2 * x - 3\n}')),'2 * x - 3','x',cases([4,0,-5,11],n=>2*n-3))
  add('array',pick('用数组存坐标','用列表存坐标','数组与借用'),pick('数组把同一类型的数据相邻存放。第一个元素下标为 0，访问界外位置会带来未定义行为。','列表可以按位置取值。第一个位置是 0，三维位置可以按 x、y、z 的顺序放进列表。','&p 创建借用，读取它不会移走原数组。下标从 0 开始，三维坐标按 x、y、z 排列。'),
    '把第一个坐标 x 与最后一个坐标 z 相加，输出结果。',lang==='rust'?'用借用的别名 q，取第一个值用 q[0]，取第三个用 q[2]。':'取第一个值用 p[0]，取第三个用 p[2]。',
    program(pick('int p[3] = {n, 5, -2};','p = [n, 5, -2]','let p = [n, 5, -2];\nlet q = &p;')+'\n'+out(pick('p[0] + p[2]','p[0] + p[2]','q[0] + q[2]')),true),'[2]','[1]',cases([3,10,-1],n=>n-2))
  section='空间坐标'
  function lab(id,title,why,goal,hint,body,from,to,ns,project){
    add(id,title,why,goal,hint,program(body,true),from,to,ns.map(n=>({n})),{shape:id,project})
  }
  const fraction=v=>'2.0 * '+f(v)+' / '+f('(n - 1)')+' - 1.0'
  lab('line','从编号到坐标','每行输出 x y z 三个数，空格分隔。x 指左右、y 指上下、z 指前后。'+pick('用 double 和 2.0 保留小数，%.7f 输出七位小数。','用 / 得到小数，print 的多个参数会用空格隔开。','用 as f64 把整数转成浮点数，才能进行小数运算。'),
    '把 n 个点均匀排在 x 轴的 −1 到 1 之间，y、z 为 0。','两端也有点，所以 n 个点之间只有 n−1 段。先把 i 映射到 0 到 2，再减 1。',
    loop('i',def('x',fraction('i'))+'\n'+point('x','0.0','0.0')),'- 1.0','- 0.0',[17,5])
  const angle=def('t','2.0 * '+pi+' * '+f('i')+' / '+f('n'))
  lab('orbit','画出单位圆','一圈是 2π 弧度。角度 t 从 0 逐步接近 2π，cos(t) 给出水平位置，sin(t) 给出垂直位置。末尾不用再画一次起点。',
    '让 x 取 cos(t)，y 取 sin(t)，z 保持 0，观察直线如何变成圆。','现在两轴用了同一种三角函数。将 y 的 cos 改成 sin。',
    loop('i',[angle,def('x',trig('cos','t')),def('y',trig('sin','t')),point('x','y','0.0')].join('\n')),trig('sin','t'),trig('cos','t'),[96,13])
  add('depth','给远近加上透视','相机放在 z = 4 的位置。把屏幕上的 x、y 乘以 k = 4 / (4 − z)，离相机越近的点看起来越大。渲染器会按这个原理计算每一帧。',
    '已知 x = 12，z 由 n 给出。算出投影的 x 坐标，取整数部分。','修正分母。z 为 0 时应输出 12，z 为 2 时应该放大两倍。',
    program(def('z',lang==='rust'?'n as f64':f('n'))+'\n'+def('k','4.0 / (4.0 - z)')+'\n'+out(pick('(int)(12.0 * k)','int(12.0 * k)','(12.0 * k) as i32')),true),'4.0 - z','4.0 + z',cases([2,0,-2,1],n=>Math.trunc(48/(4-n))))
  add('drag','把拖动变成旋转','鼠标每移动一像素，视角就变化一小段。假设起始角度为 30°，每 2 像素转 1°，向右为正，向左为负。把角度限制在 −80° 到 80° 之间，就能避免上下翻转。',
    '输入 n 是水平位移，题目只给偶数。先把它换算成角度，加上初始值，再限制到允许的范围。','n 可以为负数。把 30 加在 n / 2 的外面，再用两个条件分别检查上限和下限。',
    program(pick('int angle = 30 + n / 2;\nif (angle > 80) angle = 80;\nif (angle < -80) angle = -80;','angle = 30 + n // 2\nif angle > 80:\n    angle = 80\nif angle < -80:\n    angle = -80','let mut angle = 30 + n / 2;\nif angle > 80 { angle = 80; }\nif angle < -80 { angle = -80; }')+'\n'+out('angle'),true),'30 + n','n',cases([20,-80,200,-300],n=>Math.max(-80,Math.min(80,30+n/2))))
  section='网页与交互'
  function web(id,title,why,goal,hint,file,solution,from,to){
    add(id,title,why,goal,hint,solution,from,to,[],{file,web:true})
  }
  web('html','搭建网页骨架','接下来三课共用浏览器语言。HTML 决定网页里有哪些元素。h1 是大标题，canvas 是能画图的空白画布。脚本通过 id 找到它。',
    '为作品取一个名字。保留一行 h1，再补全第二行的 canvas，让它的 id 为 sky。','开始标签里写 id="sky"，结束标签写 </canvas>。标题可用 1 到 24 个中英文字、数字、空格或短横线。',
    'index.html','<h1>星海漫游</h1>\n<canvas id="sky"></canvas>','<canvas id="sky"></canvas>','<canvas></canvas>')
  web('css','定制粒子颜色','CSS 用选择器指定样式范围。:root 是整页的根。--accent 是自定义色值，标题装饰和粒子会一起读取它。六位十六进制颜色依次表示红、绿、蓝。',
    '把 --accent 换成喜欢的六位十六进制色值，给颜色加上 #。','试试 #70E6FF、#FFAB72 或 #BF9BFF。保留大括号。',
    'style.css',':root {\n  --accent: #70E6FF;\n}','#70E6FF','70E6FF')
  web('js','给画布绑定动作','JavaScript 处理交互。addEventListener 把事件名和回调函数连起来。渲染器已经准备好 reset，用它能恢复视角。speed 控制每秒自转的弧度。',
    '让双击画布恢复视角。把事件名改成 dblclick，设定 0.05 到 1 之间的转速。','把函数名 reset 交给事件监听器，别加 ()。页面里的拖动和滚轮由渲染器处理。',
    'interaction.js',"const speed = 0.18;\ncanvas.addEventListener('dblclick', reset);",'dblclick','click')
  section='互动网站'
  lab('ring','作品一 · 星轨结','把单位圆绕两遍，同时让半径振荡三次。我们已经有平面曲线，只需加上 z 方向的起伏，交叉点就能从不同深度穿过。拖动预览检查。',
    '用 0.24 乘以 sin(3t) 作为 z。运行后导出第一座网站，双击 index.html 试试旋转和复位。','半径用 cos，深度用 sin。保留 x、y 的双倍角，这样交叉处才分得开。',
    loop('i',[angle,def('r','1.0 + 0.24 * '+trig('cos','3.0 * t')),def('x','r * '+trig('cos','2.0 * t')),def('y','r * '+trig('sin','2.0 * t')),def('z','0.24 * '+trig('sin','3.0 * t')),point('x','y','z')].join('\n')),'0.24 * '+trig('sin','3.0 * t'),'0.0',[720,79],'星轨结')
  const grid=s=>loop('j',def('z',fraction('j'))+'\n'+loop('i',def('x',fraction('i'))+'\n'+s))
  lab('grid','铺开二维网格','外层循环决定行 j，内层循环决定列 i。每走完一行就让 z 变化，重新从 x = −1 开始。两个循环一共输出 n² 个点。',
    '修正 z 对应的行编号，在 xz 平面铺开方格。先点运行，观察现有代码为什么挤成了一条线。','外层用 j 计算 z，内层用 i 计算 x。它们都从 −1 均匀变化到 1。',
    grid(point('x','0.0','z')),fraction('j'),'0.0',[17,4])
  lab('wave','作品二 · 潮汐矩阵','到中心的水平距离 d = √(x² + z²)。让距离相同的点等高，就能画出同心圆波纹。0.28 决定波高，8 决定波纹密度。网页用时间推动波相。',
    '先补出距离 d，再让 y 按 0.28 × sin(8d) 变化。拖动到侧面观察起伏，导出第二个网站。','把 x * x 和 z * z 相加后开平方。再改动 y 的系数，观察波峰间距。',
    grid([def('d',trig('sqrt','x * x + z * z')),def('y','0.28 * '+trig('sin','8.0 * d')),point('x','y','z')].join('\n')),trig('sqrt','x * x + z * z'),'x + z',[41,6],'潮汐矩阵')
  const y='1.0 - 2.0 * ('+f('i')+' + 0.5) / '+f('n')
  const radius=trig('sqrt','1.0 - y * y')
  const golden=f('i')+' * '+pi+' * (3.0 - '+trig('sqrt',pick('5.0','5.0','5.0_f64'))+')'
  lab('sphere','作品三 · 星尘球面','想象从上到下切一颗球。高度 y 的截面半径为 √(1−y²)。让相邻点沿经度错开黄金角 π(3−√5)，星点就不会挤在极点。',
    '根据 y 算出截面半径 r，再用角度 a 的正弦求 z。拖动、缩放，观察球面分布。','套用单位圆的做法，不过这次在 xz 平面。x = r × cos(a)，z = r × sin(a)。',
    loop('i',[def('y',y),def('r',radius),def('a',golden),def('x','r * '+trig('cos','a')),def('z','r * '+trig('sin','a')),point('x','y','z')].join('\n')),radius,'1.0',[1250,31],'星尘球面')
  list.at(-1).starter=list.at(-1).starter.replace(def('z','r * '+trig('sin','a')),def('z','0.0'))
  section='独立创作'
  lab('free','设计你的粒子网站','从空画布开始，把一个编号变为三个坐标。可以把前面几课的公式组合起来，试试四圈螺旋、花瓣或三维心形。这里没有唯一答案，样式来自你的网页练习。',
    '让 n 个点在三个方向都有变化，所有坐标都在 −2 到 2 之间。运行、拖动测试，然后导出自己的作品。','可以先令 u = i / (n−1)，t = 8πu。用 cos 和 sin 描圆，把 y 设为 2u−1 就能螺旋上升。可参考「星轨结」的循环。',
    loop('i',[def('u',f('i')+' / '+f('(n - 1)')),def('t','8.0 * '+pi+' * u'),def('x','0.78 * '+trig('cos','t')),def('y','2.0 * u - 1.0'),def('z','0.78 * '+trig('sin','t')),point('x','y','z')].join('\n')),/[\s\S]+/,program(loop('i',point('0.0','0.0','0.0')),true),[960,37],'我的星图')
  return lang==='rust'?require('./rust').extend(list):list
}
module.exports={course,languages,shapes}
