'use strict'
const {course,languages}=require('../lessons')
const bay=require('../bay/chapters')
const byId={
  hello:'程序入口|文本输出|一行代码 显示文字 检查拼写',
  size:'变量|整数计算|点的个数 代入变量 输出答案',
  input:'程序参数|默认值|读取参数 转为数字 得到尺寸',
  if:'条件|比较运算|输入数值 判断条件 选择分支',
  loop:'循环|计数器|起始编号 逐个递增 到达上限',
  function:'函数|参数与返回值|传入参数 执行变换 返回结果',
  array:'数组|下标|坐标列表 读取元素 逐项输出',
  mutable:'可变绑定|状态更新|初始里程 逐帧更新 累计里程',
  decimal:'浮点数|时间单位|速度 乘上秒数 得到距离',
  speedometer:'单位换算|格式化输出|米每秒 乘以3.6 千米每小时',
  borrow:'所有权|共享借用|持有字符串 借用读取 继续使用',
  refill:'独占借用|修改原值|初始能量 借用并修改 读回能量',
  slice:'切片|遍历|一组坐标 借用其中一段 排成一列',
  board:'结构体|字段访问|滑板的属性 构建实例 访问字段',
  signals:'枚举|模式匹配|障碍类型 逐项匹配 选择动作',
  option:'Option|缺省值|读取参数 有值或为空 返回有效值',
  combo:'累计状态|上限|连续命中 计算奖励 更新总分',
  velocity:'时间步|竖直速度|初始速度 扣除重力 更新速度',
  jumpLab:'运动积分|快落与触地|起跳上升 越过最高点 回到地面',
  line:'线性插值|三维坐标|序号i 归一化 坐标x',
  orbit:'弧度|正弦与余弦|序号 转为角度 圆周坐标',
  depth:'透视除法|深度|空间位置 按距离缩放 屏幕坐标',
  drag:'角度|二维旋转|水平拖动 改变角度 旋转点阵',
  html:'语义标签|页面结构|标题文字 填入标签 网页骨架',
  css:'十六进制颜色|自定义属性|选取颜色 改变变量 更新图案',
  js:'事件|交互参数|发现动作 运行函数 更新画面',
  ring:'参数曲线|三维点列|参数t 周期变化 星轨结',
  grid:'嵌套循环|网格映射|行列编号 映射到xz 等距网格',
  wave:'半径|波函数|平面点 计算距离 高度起伏',
  sphere:'黄金角|球面分布|纬度 分配角度 星尘球面',
  free:'坐标约束|网页导出|构思形状 写生成器 互动网站',
  setup:'函数参数|关卡配置|长度和速度 输出配置 创建赛道',
  tuning:'物理参数|计分规则|起跳与重力 输出参数 控制手感',
  gates:'障碍布局|间距检查|设置障碍 检查分布 预览路线',
  finalBay:'函数组合|验收测试|配置赛道 加入规则 试玩关卡'
}
const tags=['曲线采样|比例','实例与变换|中心点','正弦运动|悬浮高度','时间步长|速度','指数衰减|插值','重力|分段加速度','距离平方|碰撞判定','视场角|投影矩阵','角速度|周期','取余|循环运动','二次函数|归一化时间','透明度|衰减','像素密度|性能预算','连击|奖励上限']
function native(lang){
  const info=languages[lang]
  const setup={
    c:'在砺石点「打开本章实操与判题」，在左侧编辑区写代码。用终端时，先用 cc --version 确认有 C 编译器。在空目录将代码存为 main.c，再运行 cc -std=c17 main.c -o demo 和 ./demo。',
    python:'在砺石点「打开本章实操与判题」，在左侧编辑区写代码。用终端时，先用 python3 --version 确认已安装 Python 3。在空目录保存 main.py，运行 python3 main.py。Windows 上也可试 py main.py。',
    rust:'在砺石点「打开本章实操与判题」，在左侧编辑区写代码。用终端时先运行 rustc --version。在空目录保存 main.rs，用 rustc --edition=2021 main.rs -o demo 编译，再执行 ./demo。Windows 用 .\\demo.exe。'
  }
  const introduction={c:'用 C 生成点阵坐标，接上可拖动的星轨结、潮汐矩阵和星尘球面网站。',python:'用 Python 生成三维曲线，设计能调整颜色和速度的粒子网页。',rust:'依次完成航速表、连击计分板、跳跃实验室与航线预览，最后亲手写规则，让滑手在海湾试跑。'}
  const chapters=course(lang).map((x,i)=>{
    const [a,b,d]=byId[x.id].split('|')
    const sample=x.tests[0]||{}
    const check=sample.expected?.length<112?'预期输出'+(sample.n?'（n = '+sample.n+'）':'')+'为 '+sample.expected.trim()+'。':
      x.web?'在课堂运行，确认右侧预览响应刚才的修改。':
      '在课堂完成 '+x.tests.length+' 组检查'+(sample.n!=null?'，从 n = '+sample.n+' 开始':'')+'。'+(x.shape?'拖动图形，检查空间分布。':x.final?'查看障碍间距后试跑。':'核对所有输出行。')
    return {title:x.title,section:x.section,key:x.id,kind:'native',knowledge:[a,b,x.file||info.tag],diagram:d.split(' '),why:x.why,
      steps:[...(i===0?[setup[lang]]:[]),x.read?.[0]||'先运行起始程序，把实际结果与目标比较。',x.read?.[2]||x.hint,
        x.read?x.hint:'先只修改一处，再次运行，确认变化来自这一处。'],
      example:x.read?.[1]||x.starter.trim(),starter:x.starter.trim(),exercise:x.goal,check,solution:x.solution.trim()}
  })
  return {id:lang,track:info.name,title:{c:'C · 空间坐标',python:'Python · 粒子绘图',rust:'Rust · 从零到海湾'}[lang],level:'零基础',summary:info.intro,project:introduction[lang],chapters}
}
const three={id:'bay',track:'Three.js',level:'选修 · JavaScript 基础',title:'Three.js · 逐风海湾',
  summary:'用现成的 Three.js、本地角色和海湾场景，亲手计算移动、镜头、跳跃、碰撞、光效和积分。',project:'先看搭建指南，再把 14 个表达式填入练习版 logic.js。刷新页面进行检查，全部完成后让自写公式驱动六关游戏。',chapters:bay.all.map((x,i)=>{
    const tests=bay.check(x,x.solution).tests
    const test=tests[Math.min(1,tests.length-1)]
    return {title:x.title,kind:'bay',section:i<3?'搭起场景':i<8?'操作与物理':i<12?'让海湾动起来':'优化与计分',key:x.key,knowledge:tags[i].split('|').concat(x.file),why:x.why,
      diagram:[x.args.join(' / '),x.key,'结果 '+test.want],steps:['在 '+x.file+' 里查看 '+x.key+' 的用途。示例展示它如何接到画面上。',x.hint,x.tryIt],
      example:x.sample,starter:x.starter,exercise:x.goal,check:test.label+' 时应得到 '+test.want+'。通过全部 '+tests.length+' 组检查。',solution:'const '+x.key+' = '+x.params+' => '+x.solution}
  })}
const builtins=['c','python','rust'].map(native).concat(require('./html'),require('./javascript'),three,require('./speed'),require('./strek'))
for(const c of builtins){c.version=1;c.sources??=[]}
module.exports={builtins,byId}
