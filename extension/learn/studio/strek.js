'use strict'
// 原码直接按 v0.2.4 的文件和行号取出，练习在独立的 main 函数中运行。
const fs=require('node:fs'),path=require('node:path')
const commit='24a7ba1ea827a22adf4bf3ef08a55dba501b0f8b'
const repo='https://github.com/HelgeSverre/strek'
const chapters=[],files=new Map()
const app='apps/gpui/src/',core='crates/editor_core/src/'
const editor=core+'editor.rs',precision=core+'precision.rs',grid=core+'snap.rs',vector=core+'path.rs'
const stages=['从零运行 Rust','从屏幕到网格','从锚点到贝塞尔曲线','把轮廓变成图层','保存并发布作品']
const main=s=>'fn main() {\n'+s.split('\n').map(line=>'    '+line).join('\n')+'\n}'
function lesson(title,plot,file,first,last,terms,why,flow,steps,example,exercise,type,answer,cases){
  const i=chapters.length
  if(!files.has(file))files.set(file,fs.readFileSync(path.join(__dirname,'strek/upstream',file),'utf8').split('\n'))
  const snippet=files.get(file).slice(first-1,last).join('\n')
  const location=file+' · '+first+'–'+last
  const tests=cases.map(([n,expected])=>({n,expected:String(expected)}))
  const input=type?('let n = std::env::args().nth(1).unwrap_or_else(|| "'+tests[0].n+'".into());\n'+
    (type==='str'?'':'let n: '+type+' = n.parse().unwrap();\n')):''
  const section=stages[i<3?0:i<8?1:i<14?2:i<19?3:4]
  chapters.push({kind:'strek',section,title,plot,file,first,last,snippet,location,
    origin:repo+'/blob/'+commit+'/'+file+'#L'+first+'-L'+last,
    knowledge:terms.split('|'),why,diagram:flow.split('|'),steps,example:main(example),exercise,
    starter:main(input+'// 在这里完成练习\nprintln!("待完成");'),solution:main(input+answer),tests,
    check:tests.map(t=>(t.n===undefined?'运行':t.n)+' → '+t.expected).join('　')})
}
lesson('打开 Strek，找到第一行 Rust','entry',app+'main.rs',6449,6451,
 'fn main|字符串|println! 宏',
 '双击 Strek 会先看到官方示例。程序从 main 进入，读取启动参数，再决定打开窗口还是执行命令。先让自己的小程序打印项目名，理解一份 Rust 文件如何运行。',
 '写下 main|rustc 编译|终端输出',
 ['启动原版，找出左侧 Layers、中间画布和右侧 Design。用 File 里的 New Document 新建文档。','示例中花括号围住函数体。把字符串改成自己的名字，再改回项目名。','在砺石点「运行并检查」。离线可在练习目录执行 rustc 01.rs，再运行 ./01，Windows 运行 .\\01.exe。'],
 'println!("Hello, Rust!");','只输出 Strek，保留首字母大写。引号圈定字符串，不会出现在结果里。','',
 'println!("Strek");',[[undefined,'Strek']])
lesson('按下 P，程序怎么选中钢笔','tools',app+'commands.rs',759,766,
 'let 绑定|match 分支|字符串切片',
 '工具栏的一支笔对应命令 tool.pen。commands.rs 把名称、快捷键和处理动作放在一起。练习里 n 是程序收到的按键名，as_str 让 match 按文字比较它。',
 '键盘输入|匹配命令|切换工具',
 ['在画布上依次按 V、R、O、P，观察亮起的图标。','先读原码中的 "p" 与 ToolPen。再看示例的匹配规则，_ 接住未列出的情况。','检查结果用小写英文。不要把界面显示的 Pen Tool 当成命令编号。'],
 'let key = "p";\nlet tool = match key { "p" => "pen", _ => "other" };\nprintln!("{tool}");',
 '按小写 p、r、o 分别输出 pen、rectangle、ellipse。其余输入都输出 other。','str',
 'let tool = match n.as_str() {\n    "p"=>"pen", "r"=>"rectangle", "o"=>"ellipse", _=>"other",\n};\nprintln!("{tool}");',
 [['p','pen'],['r','rectangle'],['o','ellipse'],['v','other']])
lesson('读懂一张方格纸的默认值','spacing',precision,60,65,
 '结构体字段|整数 u32|乘法',
 'GridSettings 把小格间距 spacing 和每几格画一条主线 major_every 放在一起。新文档默认间距 10，每 5 格一条主线。网格能否看见由窗口偏好另行控制。',
 '设置间距|数小格|算主线间距',
 ['点顶部磁铁右侧的小箭头，勾选 Show grid。放大到能分清小格。','对照原码的两个字段。沿横轴数 5 小格，算出两根主线之间的文档距离。','代码里的 n 是小格间距。试试 20，此时每 5 格就是 100。'],
 'let step = 10;\nlet every = 5;\nprintln!("{}", step * every);',
 '保持每 5 格一条主线，输入小格间距 n，输出主线间距。','u32','println!("{}", n * 5);',
 [[10,50],[20,100],[4,20],[1,5]])
lesson('为什么格距不能是零','validate',precision,79,86,
 'f32 浮点数|布尔表达式|Result',
 '间距为零会让吸附计算失去意义。原码先排除非有限值和非正数，再检查主线间隔是否在 1 到 10 之间。遇到错误时返回 Err，合法时返回 Ok。',
 '读取数值|检查边界|接受或拒绝',
 ['把 spacing 和 major_every 分开看，前者可以带小数，后者只能计数。','观察 || 如何把两种错误合并。反过来描述合法条件要用 &&。','用 -1、0、0.5 和 NaN 验证第一道检查，NaN 表示非数值。'],
 'let s: f32 = 0.5;\nprintln!("{}", s.is_finite() && s > 0.0);',
 '只检查 spacing。若 n 有限且大于零，输出 true，否则输出 false。','f32','println!("{}", n.is_finite() && n > 0.0);',
 [[0,false],[-1,false],[0.5,true],['NaN',false],['inf',false]])
lesson('缩放后，鼠标指向哪一点','world',core+'transform.rs',30,38,
 '屏幕坐标|逆变换|浮点除法',
 '画布放大时，图标本身的坐标不变。View 用逆矩阵把屏幕位置还原到文档。只看横轴，屏幕 x 等于文档 x 乘缩放率再加平移量，还原时先减后除。',
 '画布像素|减去平移|除以缩放',
 ['在同一条线上放大两次，观察线条变粗但文档宽度不变。','把屏幕位置设为 120，平移 20，放大 2 倍，文档坐标就是 50。','原码一次处理两个轴。练习先只算 x 轴，输入可以小于平移量。'],
 'let screen = 120.0;\nlet world = (screen - 20.0) / 2.0;\nprintln!("{world}");',
 '平移量为 20，缩放率为 2。给定屏幕横坐标 n，输出文档横坐标。','f32','println!("{}", (n - 20.0) / 2.0);',
 [[120,50],[20,0],[15,-2.5],[21,0.5]])
lesson('把矩形角吸到最近交点','snap',grid,425,431,
 'round 取整|网格间距|分轴计算',
 '想找最近的竖线，把 x 除以格距，四舍五入得到列号，再乘回格距。SnapEngine 分别处理 x 和 y，随后还要检查距离。这里先只找候选。',
 '坐标除以间距|取最近列号|乘回间距',
 ['打开 Show grid 和 Snapping，勾选 Grid。设置 Spacing 为 20，暂时关闭 Objects 和 Guides。','按 R，在交点附近按下鼠标，拖出矩形。比较落点和格线。','手算 103 ÷ 20 得到 5.15，最近第 5 列的坐标就是 100。'],
 'let x: f32 = 103.0;\nprintln!("{}", (x / 20.0).round() * 20.0);',
 '间距固定 20。给定 n，输出最近的竖线坐标。Rust 的 round 在恰好一半时朝远离零的方向取整。','f32','println!("{}", (n / 20.0).round() * 20.0);',
 [[103,100],[110,120],[9,0],[-10,-20]])
lesson('离交点多近才会吸附','threshold',grid,428,434,
 'abs 绝对值|像素容差|严格小于',
 '吸附的手感由屏幕距离决定。原码把文档间距乘以缩放率，再和容差比较。等于阈值也不会进入候选分支，这和上一章只求最近线不同。',
 '取绝对值|换成屏幕像素|比较容差',
 ['看 distance_screen 这一行，注意末尾的 zoom。','设容差为 6 像素，放大两倍。偏开 2 个文档单位对应 4 像素，可以吸附。','再偏开 3 个文档单位，此时正好 6 像素。观察 < 和 <= 的差别。'],
 'let dx: f32 = -2.0;\nprintln!("{}", dx.abs() * 2.0 < 6.0);',
 '输入 n 为相对候选线的有符号偏移。放大 2 倍、容差 6 像素，输出是否进入候选。','f32','println!("{}", n.abs() * 2.0 < 6.0);',
 [[-2,true],[3,false],[-3,false],[2.5,true]])
lesson('同一块网格，两种落点','dispatch',editor,2271,2276,
 '工具状态|if 表达式|提前返回',
 'Strek v0.2.4 的钢笔直接接收 world_pos。矩形创建会先查询吸附候选。实测间距 20、缩放 100%、容差 6 时，从 x=103 按下，矩形起点为 100，钢笔为 103。',
 '选择工具|分派指针事件|比较实际落点',
 ['在空白处画一个矩形，再用 P 按相同位置落点。用主键加 Enter 结束钢笔绘制，至少需要两点。','在 editor.rs 搜索 Tool::Pen 和 start_snap.position，区分创建路径与创建矩形。','主键指 macOS 的 Command 或 Windows 的 Ctrl。精确画钢笔时先放大，再对准交点。'],
 'let tool = "pen";\nlet x = if tool == "pen" { 103 } else { 100 };\nprintln!("{x}");',
 '复现实测条件，只处理 pen 和 rectangle 两个工具。分别输出实际起点 103 和 100。','str',
 'let x = if n == "pen" { 103 } else { 100 };\nprintln!("{x}");',
 [['pen',103],['rectangle',100]])
lesson('四个角怎样变成夜空','rect',vector,126,135,
 '函数参数|局部坐标|结构体构造',
 'PathData::rect 用左上角、宽度和高度构造四个尖角锚点，最后把轮廓标记为闭合。屏幕 y 轴朝下，因此加上高度会落到下边。先做「潮汐」的深色背景。',
 '左上角|加宽和高|闭合四个角',
 ['新建文档，间距设 20。按 R 画出 16 × 16 格的正方形，大小为 320 × 320。','在 Design 里把填充改为 #101B3D，去掉描边，图层命名为「夜空」。','参考文档左上角是 (240,180)。实际绘制也可以选其他原点，后续坐标跟着平移。'],
 'let (x, y) = (240, 180);\nlet (w, h) = (320, 320);\nprintln!("{},{}", x + w, y + h);',
 '固定左上角 (240,180)，输入正方形边长 n，输出右下角 x,y，中间没有空格。','u32',
 'let (x, y) = (240, 180);\nprintln!("{},{}", x + n, y + n);',
 [[320,'560,500'],[20,'260,200'],[1,'241,181'],[100,'340,280']])
lesson('用四段曲线画一轮月亮','ellipse',vector,138,144,
 '半径|常量|浮点格式',
 '椭圆工具会生成四个平滑锚点。每一段使用两只手柄，长度约为对应半径的 0.5522848 倍。四段三次曲线可以近似圆形，在导出的 SVG 中也能看到这四段。',
 '直径除以二|计算手柄长度|拼四段曲线',
 ['按 O，从夜空左上角向右 5 格、向下 2 格处开始，画 6 × 6 格的圆。','填充 #FFCE72，关闭描边，命名为「月亮」。与 01-夜空.strek.json 对照。','直径 120 时半径为 60。先乘常量再保留三位小数，和导出的控制点比较。'],
 'let radius = 60.0_f32;\nprintln!("{:.3}", radius * 0.552_284_8);',
 '输入直径 n，输出圆形手柄长度，保留三位小数，包括末尾的零。','f32',
 'let radius = n * 0.5;\nprintln!("{:.3}", radius * 0.552_284_8);',
 [[120,'33.137'],[40,'11.046'],[200,'55.228'],[0,'0.000']])
lesson('钢笔按下和拖动分别做什么','drag',editor,3328,3333,
 '可变变量|向量差|指针事件',
 '按下会添加一个尖角。拖动时原码从鼠标位置减去锚点位置，得到方向和长度。锚点留在原地，移动的是控制柄。松开鼠标后下一次点击才会增加锚点。',
 '按下新增点|拖动求偏移|松开固定手柄',
 ['按 P，从夜空左侧向下 7 格处点一下，开始画远浪。','到 (340,280) 按下，向右拖到 (400,280) 再松开。手柄为 (60,0)。','继续落笔前先观察预览，手柄越长，曲线越晚偏离当前方向。'],
 'let anchor = 340;\nlet mut handle = 0;\nhandle += 400 - anchor;\nprintln!("{handle}");',
 '固定锚点 x=340，输入鼠标横坐标 n，输出手柄的有符号水平偏移。','i32',
 'let handle = n - 340;\nprintln!("{handle}");',
 [[400,60],[340,0],[300,-40],[341,1]])
lesson('让曲线平滑穿过锚点','mirror',editor,3339,3346,
 'Option|Some 与 None|镜像手柄',
 '出柄指向下一段，入柄连接上一段。普通拖动产生一对相反的偏移。按住 Alt 拖动时，原码允许单侧手柄。Option 用 Some 保存存在的向量，用 None 表示这一侧没有手柄。',
 '出柄向右|入柄取反|保持切线连续',
 ['在 (500,360) 按下并向右拖到 (540,360)。观察波谷如何接上上一段。','出柄向右 40，镜像入柄会向左 40。两只手柄共线，位置仍然是同一个锚点。','另开练习文档试 Alt 拖动，macOS 对应 Option。不要在参考原稿上保存覆盖。'],
 'let incoming = Some(-40);\nprintln!("{}", incoming.unwrap_or(0));',
 '练习只看水平方向。输入出柄偏移 n，普通拖动输出其相反数。输入 0 时按无手柄处理，输出 none。','i32',
 'let incoming = (n != 0).then_some(-n);\nmatch incoming {\n    Some(x) => println!("{x}"),\n    None => println!("none"),\n}',
 [[40,-40],[-25,25],[0,'none'],[60,-60]])
lesson('按 Shift 会锁到哪个角度','angle',editor,3333,3338,
 '角度和弧度|atan2|方向约束',
 '原码先用 atan2 从向量求角度，再把角度除以 π/4，取整后乘回去。这样拖动长度保持不变，方向靠向最近的 45°。练习把弧度换成更直观的角度。',
 '求出角度|取整为八个方向|恢复原长度',
 ['在练习路径上按 Shift 拖出一个接近水平的手柄。再沿对角线拖一次。','60° 除以 45° 得到约 1.33，取整为 1，约束方向为 45°。','负角仍然可以取整。屏幕 y 向下，正角在画布上看起来朝顺时针。'],
 'let angle: f32 = 60.0;\nprintln!("{}", (angle / 45.0).round() * 45.0);',
 '输入角度 n，输出最接近的 45° 整数倍。保留原来的正负方向。','f32',
 'println!("{}", (n / 45.0).round() * 45.0);',
 [[60,45],[23,45],[-70,-90],[10,0]])
lesson('点回起点，闭合第一道浪','close',editor,3288,3295,
 '短路求值|距离阈值|闭合轮廓',
 '钢笔已有至少三个锚点，且落点与首点的距离不超过 8 个屏幕像素时，会提交闭合路径。原码把阈值除以缩放率，再和文档里的距离比较。',
 '至少三点|检测首尾距离|提交闭合路径',
 ['接着点 (560,340)、(560,500)、(240,500)，最后点回首点 (240,320)。','给这一层填 #5367EE，去掉描边，命名为「远浪」。用 02-远浪.strek.json 核对。','另画一条线，用主键加 Enter 收笔，比较它和闭合轮廓的最后一段。'],
 'let zoom = 2.0;\nlet tolerance = 8.0 / zoom;\nprintln!("{tolerance}");',
 '已有 6 个锚点，放大 2 倍。输入非负文档距离 n，判断这次是否闭合，输出 true 或 false。','f32',
 'let zoom = 2.0;\nprintln!("{}", n <= 8.0 / zoom);',
 [[4,true],[4.1,false],[0,true],[8,false]])
lesson('把世界位置换成图层坐标','local',editor,1482,1490,
 '边界框|点与向量|局部原点',
 '提交钢笔路径时，Strek 取边界框最小角作图层原点，把世界坐标转换成相对位置。平移会改变点的位置，却不会改变手柄这个方向向量。这样移动一整层时只需改变变换。',
 '计算边界|减去图层原点|保留手柄偏移',
 ['在 02-远浪.svg 搜索第三条 path，找出 transform 中的 240 和 280。','世界 x=340 的锚点在局部坐标里是 100，向右的出柄仍为 60。','用 V 移动整个图层，观察形状保持不变。随后撤销移动。'],
 'let (world, origin) = (340, 240);\nlet handle = 60;\nprintln!("{},{}", world - origin, handle);',
 '图层原点 x=240，出柄偏移为 60。输入世界横坐标 n，输出局部横坐标和出柄偏移，用逗号隔开。','i32',
 'println!("{},60", n - 240);',
 [[340,'100,60'],[240,'0,60'],[500,'260,60'],[180,'-60,60']])
lesson('相邻锚点如何组成线段','pairs',vector,229,231,
 'Vec 容器|切片|windows 迭代',
 '一排锚点组成有顺序的列表。windows(2) 每次借出两个相邻的点，从 A、B、C 得到 AB 和 BC。闭合路径还要专门补上末点回到首点的一段。',
 '存放锚点|相邻配对|按需补末段',
 ['数一数「远浪」闭合前的 6 个锚点。先不算回起点的一段。','示例中窗口沿列表每次移动一格，B 会同时出现在第一对和第二对里。','对空列表和只有一个点的列表也试一次，二者都没有完整的配对。'],
 'let points = ["A", "B", "C"];\nfor pair in points.windows(2) {\n    println!("{}{}", pair[0], pair[1]);\n}',
 '输入 0 到 100 之间的锚点数 n，构造 0..n 的列表，并输出开放路径的相邻配对数。','usize',
 'let points: Vec<_> = (0..n).collect();\nprintln!("{}", points.windows(2).count());',
 [[6,5],[1,0],[0,0],[3,2]])
lesson('一段路径该用直线还是曲线','segment',vector,372,380,
 'Option 判空|逻辑与|控制点',
 '决定一段路径形状的，是前点的出柄和后点的入柄。两边都缺失时用直线。有一边带柄就能画曲线，缺少的那只控制柄用零向量补齐，控制点就落在锚点上。',
 '检查两侧手柄|缺失的一侧补零|写出 L 或 C',
 ['在夜空左上角为原点的 16 格画板上，用 P 从 (0,11) 开始画「浪尖」。','到 (4,12) 向右拉 3 格，再到 (13,6) 向右拉 2 格。依次点 (16,7)、(16,16)、(0,16) 并闭合。','填 #58E3CF，关闭描边。第一段只有一侧有手柄，最后一条竖线两侧都没有。'],
 'let out: Option<i32> = None;\nlet input = Some(-60);\nprintln!("{}", out.is_none() && input.is_none());',
 'n 是相关的两只手柄中实际存在的数量，取 0、1 或 2。没有手柄输出 L，其余输出 C。','u8',
 'let cmd = if n == 0 { "L" } else { "C" };\nprintln!("{cmd}");',
 [[0,'L'],[1,'C'],[2,'C']])
lesson('在波浪上找一个准确的位置','cubic',vector,417,423,
 '三次贝塞尔|参数 t|powi 乘方',
 '同一条曲线可以在任意比例 t 处取样。四项权重依次作用在起点、两个控制点和终点。分别对 x、y 计算就得到平面坐标。t 等于 0.5 表示参数过半，未必是弧长的一半。',
 '给定四个坐标|计算四项权重|得到曲线上一点',
 ['先只看高度。让起点、终点高度都为 0，两只控制点高度都为 8。','把参数从 0 拖到 1，曲线高度先升后降。t=0.5 时算出 6，低于控制点。','照 03-潮汐.strek.json 再画两层近浪。逐格坐标和颜色见课程里的「跟画潮汐」。'],
 'let t = 0.5_f32;\nlet u = 1.0 - t;\nprintln!("{}", u.powi(3) + t.powi(3));',
 '四个高度依次是 0、8、8、0。输入参数 n，把原码两项非零部分相加，输出曲线高度。','f32',
 'let t = n;\nlet u = 1.0 - t;\nlet y = 3.0*u*u*t*8.0 + 3.0*u*t*t*8.0;\nprintln!("{y}");',
 [[0,0],[0.25,4.5],[0.5,6],[0.75,4.5],[1,0]])
lesson('隐藏父图层，孩子去哪了','visible',core+'lib.rs',576,585,
 '父子关系|迭代器 all|可见性',
 '图层列表组成一棵树。一个节点自己可见且未删除，同时所有祖先也满足这个条件，画面上才会出现它。锁定会限制编辑，单独锁定不会让图层消失。',
 '检查自己|沿着父链上行|决定是否绘制',
 ['在练习副本中选两道波浪并编组。先隐藏其中一层，再隐藏整个组。','恢复组的可见性，确认刚才单独隐藏的波浪仍然隐藏。','从当前层向根读一串标记。把 1 当作可见且未删除，0 当作该层被隐藏。'],
 'let chain = [true, true, false];\nprintln!("{}", chain.iter().all(|v| *v));',
 '输入非空字符串 n，每位为 1 或 0。只有整条链都是 1 时才输出 true。','str',
 'let visible = n.chars().all(|c| c == \u00271\u0027);\nprintln!("{visible}");',
 [['111',true],['101',false],['01',false],['1',true]])
lesson('用两个栈理解撤销和重做','history',core+'history.rs',145,155,
 '后进先出|push 与 pop|分支历史',
 '原码撤销时从 undo_stack 取最后一条命令，反向应用，再放入 redo_stack。撤销后如果做了新改动，旧的重做路线就会被清空。这个规则可以用一小串字母验证。',
 '记录操作|撤销取栈顶|新改动清空重做',
 ['在副本里改变两次月亮颜色，再撤销一次。重做应该能恢复第二次颜色。','再撤销一次，换成第三种颜色。看 history.rs 第 93 行如何清理重做栈。','用 D 表示新增一次操作，U 表示撤销，R 表示重做。空栈弹出会得到 None。'],
 'let mut stack = vec![1, 2];\nstack.pop();\nprintln!("{}", stack.len());',
 '读入操作串 n，从空状态开始。输出最终可撤销条数和可重做条数，用逗号隔开。','str',
 'let (mut a, mut b) = (0, 0);\nfor op in n.chars() {\n    match op {\n        \u0027D\u0027 => { a += 1; b = 0; }\n        \u0027U\u0027 if a > 0 => { a -= 1; b += 1; }\n        \u0027R\u0027 if b > 0 => { a += 1; b -= 1; }\n        _ => {}\n    }\n}\nprintln!("{a},{b}");',
 [['DDU','1,1'],['DDUR','2,0'],['DUDR','1,0'],['UR','0,0']])
lesson('保存能继续编辑的原生文档','save',app+'document_io.rs',196,207,
 'Path 路径|文件扩展名|保存与重开',
 '原生文档把图层、锚点、变换和网格设置写进 JSON。普通新文档的文件名没有扩展名时会补 .strek.json。导入 SVG 后的保存另有保护逻辑，避免覆盖原图。',
 '命名文档|写入原生格式|重新打开检查',
 ['把自己的版本另存为 我的潮汐.strek.json，保留参考文档。','关闭后重新打开，检查六层名称、月亮颜色和网格间距。用 V 选中「远浪」，双击路径尝试编辑锚点。','在原文件里搜 normalize_imported_document_path，区分普通保存与导入后的保存。练习只处理普通文件名。'],
 'let p = std::path::Path::new("tide");\nprintln!("{}", p.extension().is_none());',
 '输入普通文件名 n。已有扩展名时原样输出，否则在后面加 .strek.json。不要真正写磁盘。','str',
 'let path = std::path::Path::new(&n);\nif path.extension().is_none() {\n    println!("{n}.strek.json");\n} else {\n    println!("{n}");\n}',
 [['tide','tide.strek.json'],['月亮','月亮.strek.json'],['a.json','a.json'],['x.strek.json','x.strek.json']])
lesson('读懂 SVG，交付自己的图标','svg','crates/render_svg/src/lib.rs',624,641,
 '枚举匹配|SVG 路径|导出与验收',
 '原版用 match 把移动、直线、三次曲线和闭合命令写成 M、L、C、Z。导出后不再需要编辑器就能在网页上显示。发布前还要保留原生稿，方便回头改锚点。',
 '读取绘制命令|写出 SVG 的 d|检查矢量和位图',
 ['从原版导出 SVG 和 PNG。打开 SVG 文本，找出月亮的四个 C 和远浪最后的 Z。','缩小到 32 像素看轮廓，再放大检查转折。参考版本有六条 path，PNG 为 320 × 320。','独立改出第二枚图标。改变月亮位置和波浪曲率，保存原生稿，再导出两种格式。若装有 Cargo，可运行随附的源码实验核对原库。'],
 'let x = 12.0;\nprintln!("M{:.3} {:.3}", x, 0.0);',
 '模拟写出 SVG 直线命令，给定 x=n、y=40，保留三位小数。L 后直接接 x，坐标间空一格。','f32',
 'println!("L{:.3} {:.3}", n, 40.0);',
 [[0,'L0.000 40.000'],[20,'L20.000 40.000'],[3.5,'L3.500 40.000'],[-7,'L-7.000 40.000']])
module.exports={
  id:'strek',track:'Rust',title:'Strek · 拆解 Rust 矢量编辑器',level:'从零到读懂源码',
  summary:'打开原版 Strek，从空白画布起笔。沿着一次钢笔拖动，读懂 Rust 如何记录锚点、生成曲线、保存图层和导出 SVG。',
  project:'从零画出一枚六层「潮汐」图标，再独立设计一枚新图标。交付可编辑的原生文档、SVG 和 PNG。',
  follow:[
    "按 R 画 16 × 16 格夜空，填 #101B3D。按 O 从 (5,2) 拖到 (11,8)，月亮填 #FFCE72。",
    "按 P 画远浪。从 (0,7) 到 (5,5)→3、(13,9)→2、(16,8)，填 #5367EE。",
    "浪尖沿 (0,11)、(4,12)→3、(13,6)→2、(16,7)，填 #58E3CF。",
    "近浪沿 (0,11)、(4,13)→3、(13,9)→2、(16,10)，填 #1184CE。",
    "深水沿 (0,11)、(4,14)→4、(12,12)→2、(16,13)，填 #1B3F94。"
],
  chapters,commit,release:'0.2.4',artwork:['01-夜空','02-远浪','03-潮汐'],
  sources:[repo+'/tree/'+commit,repo+'/releases/tag/v0.2.4','https://doc.rust-lang.org/book/'],
  research:[
    ['IconYard','https://masashi-desu.github.io/IconYard/','深色方格上逐点连线，选中直线后还能指定圆弧经过点。最贴近「点交点画图标」的线索。'],
    ['Dotgrid','https://github.com/hundredrabbits/Dotgrid','点阵绘制，直线、弧线、贝塞尔曲线和镜像。适合比较线段如何变成 SVG。'],
    ['Strek','https://github.com/HelgeSverre/strek','本课程的原生 Rust 项目。用 GPUI 展示工具和图层，编辑核心和导出库可单独测试。'],
    ['Graphite','https://github.com/GraphiteEditor/Graphite','另一条 Rust 路线，适合继续探索节点式图形处理和更复杂的插画。'],
    ['Penpot','https://github.com/penpot/penpot','适合多人协作、原型和设计系统，偏向 Figma 的团队设计流程。'],
    ['OpenPencil','https://github.com/open-pencil/open-pencil','支持 .fig 文件与界面设计，可用来比较 Figma 式的布局和组件工作流。']
  ]
}
