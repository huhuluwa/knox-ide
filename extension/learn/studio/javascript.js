'use strict'
const Market=require('./market/market')
const chapters=[]
function add(fn,title,knowledge,why,example,diagram,steps,exercise,cases,needs=[]){
  const code=Market[fn].toString()
  const sample=JSON.stringify(cases[0]).slice(1,-1)
  const expected=JSON.stringify(Market[fn](...cases[0]))
  const i=chapters.length
  chapters.push({title,section:i<3?'让数据开口':i<7?'把数字画出来':i<10?'维护账户': '把应用连起来',
    knowledge:knowledge.split('|'),why,example,diagram:diagram.split('|'),steps,exercise,
    check:'调用 '+fn+'('+sample+') 应得到 '+expected+'。再运行全部 '+cases.length+' 组检查。',
    starter:code.split('\n')[0]+'\n  // 在这里写逻辑\n}\n',solution:code,kind:'js',fn,cases:cases.map(args=>[args,Market[fn](...args)]),
    helpers:needs.map(key=>Market[key].toString()).join('\n')})
}
add('yuan','先让 4250 变成 42.50','浏览器控制台|数字与字符串|函数和返回值',
  '直接在下面的练习区写函数即可。要单独试示例，双击项目里的 index.html，在 Chrome 里按 Ctrl + Shift + J，Mac 用 ⌥ + ⌘ + J。逐行输入并回车。const 给固定的值取名，console.log 显示结果。函数给计算过程取名，括号里接收数据，return 把结果交给调用者。应用以整数分保存金额，显示时才换成元。',
  'const cents = 1234\nconsole.log(cents / 100)           // 12.34\nconsole.log((1200 / 100).toFixed(2)) // "12.00"',
  '4250 分|除以 100|显示 42.50',
  ['在本页练习区找到 yuan 函数。把小括号里的 cents 当作一个没填数字的格子。','用 / 做除法，把运算放在括号里，再接 .toFixed(2)。注意返回类型是字符串。','换成 5 分和 0 分，留意开头和末尾的零。'],
  '写完 yuan，返回保留两位小数的元数字符串，不带货币符号。',[[4250],[5],[0],[-275]])
add('change','给行情算一个涨跌幅','参数|算术顺序|if 与提前返回',
  '若从 200 分变成 210 分，增加的 10 分占起点的 5%。先算差值，再除以起点。起点为零或负数时没有我们需要的百分比，用 null 表示缺失，避免界面出现无穷大。',
  'function ratio(a, b) {\n  if (b === 0) return null\n  return a / b\n}\nconsole.log(ratio(10, 200))',
  '200 → 210|差值 ÷ 起点|上涨 5%',
  ['用 now 和 first 表示现价与基准价。','先处理不能除的情况，再写正常分支。','乘以 100 返回数值。正负号和 % 留给显示层。'],
  '完成 change。对非正基准返回 null，对合法输入返回百分数。',[[210,200],[90,100],[50,50],[520,0],[400,-1]])
add('valid','把不合法的订单挡在门外','布尔值|短路与|安全整数',
  '表单读出的 3 和字符串 "3" 不相同。页面用 Number 转为数字后，账户层仍要检验数量。Number.isSafeInteger 同时排除非数字、小数和无法精确表示的整数。用 && 让两个条件都成立。',
  'const n = Number("3")\nconsole.log(Number.isSafeInteger(n))  // true\nconsole.log(n > 0 && n < 10)',
  '输入数量|整数且大于 0|接受或拒绝',
  ['先检查 Number.isSafeInteger(size)。','增加正数判断，禁止 0 股和负数。','对照 3、"3" 和 3.5，解释表单层为何要做转换。'],
  '只在输入为正的安全整数时返回 true。',[[3],[0],[-1],[3.5],['3'],[9007199254740992]])
add('nextPrice','从一个价格走到下一个','基点|Math.round|最小值保护',
  '模拟器用万分之一作一档，也叫一个基点。上涨 50 档就是乘以 1.005。结果四舍五入到分，再用 Math.max 设定最低价，避免价格跑到零。',
  'const move = -100\nconst factor = 1 + move / 10000\nconsole.log(Math.round(2000 * factor)) // 1980',
  '2000 分|上涨 50 档|2010 分',
  ['算出 1 + move / 10000。','乘上 last 后再四舍五入，提前取整会消掉微小波动。','把结果与 1 取较大者。'],
  '写出单步价格函数。极端下跌仍至少保留 1 分。',[[2000,50],[2000,-100],[1,-10000],[1520,0]])
add('series','把连续报价排成数组','数组|for…of|push 与下标',
  '折线图需要一组按时间排列的报价。数组第一个位置的编号是 0，最后一个位置的编号是长度减 1。每次从最后一个价格出发，算出下一项并追加。练习时已提供上一章的 nextPrice。',
  'const points = [10]\nfor (const n of [2, 4]) {\n  points.push(points[points.length - 1] + n)\n}\nconsole.log(points) // [10, 12, 16]',
  '起点 1000|依次涨跌 1%|1000、1010、1000',
  ['创建一个含有 first 的新数组。','循环读取 moves，取出当前最后一个报价。','调用 nextPrice 并 push，循环完成后返回整个数组。'],
  '保留起点，依次应用每个变动值。空数组也要返回起点。',[[1000,[100,-100]],[525,[]],[2345,[8,34,-20]]],['nextPrice'])
add('bounds','找出这段时间的高低点','展开运算符|对象|属性名',
  '用 ... 把数组摊开传给 Math.min 或 Math.max。返回对象时给两个数字取名，画图函数就能直接读取 low 和 high。这里的行情至少含有一个价格。',
  'const data = [17, 9, 12]\nconst top = Math.max(...data)\nconsole.log({high: top}.high)  // 17',
  '17、9、12|比较每一项|低 9 · 高 17',
  ['对同一个数组分别求最小值和最大值。','用花括号组合成有 low 与 high 的对象。','只传一个报价时，两者应相等。'],
  '为非空价格数组返回区间对象。',[[[17,9,12]],[[20]],[[8,8,8]],[[19,1,90,2]]])
add('height','把报价映射到折线图','坐标系|归一化|水平线',
  'SVG 左上角是起点，y 越大越靠下。要让高价出现在上方，用最高价减去当前价，再除以区间宽度。结果在 0 到 1 之间，乘画布高度得到像素。整段价格一样时画在正中。',
  'const high = 60, low = 20\nconst y = (high - 50) / (high - low)\nconsole.log(y * 200) // 距顶部 50 像素',
  '价 50 · 区间 20–60|比例 0.25|距顶部 50 像素',
  ['写出 high === low 时的单独返回值。','输入最高价，确认比例为 0。','在 app.js 的 draw 里找到 pathOf，查看每个点怎样拼成折线。'],
  '实现 height，只返回比例。无波动时返回 0.5。',[[50,20,60],[20,20,60],[60,20,60],[5,5,5]])
add('buy','用一次买入更新两本账','数据校验|对象返回值|余额约束',
  '每笔成交同时影响现金和持股。先校验所有输入，再一起返回两个新值。任一条件不成立就返回 null，让旧账户保持原样。valid 已由练习区提供。',
  'const held = 2, cash = 1000\nconst cost = 3 * 200\nif (cost <= cash) console.log({cash: cash - cost, held: held + 3})',
  '现金 1000|买 3 股 × 200|现金 400 · 持有 5',
  ['验证 size 和 price 都为正整数。','计算花费并与 cash 比较，允许刚好花完。','返回剩余现金与更新后的持股。'],
  '实现 buy，超出余额或输入非法时返回 null。',[[1000,2,3,200],[600,0,3,200],[590,0,3,200],[300,0,-1,50],[300,1,1,0]],['valid'])
add('sell','卖出时守住持仓下限','反向更新|库存校验|边界用例',
  '卖出增加现金、减少持股。这里没有借入股票的功能，所以数量不能超过已持有数量。校验和计算要保持一致，防止先加现金再发现持仓不足。',
  'const held = 8\nfor (const size of [7, 8, 9]) {\n  console.log(size, size <= held)\n}',
  '持有 5 股|卖出 2 股|剩余 3 股',
  ['复用 valid 检查价格和数量。','比较 size 与 held，持有 0 股时不能卖出。','检查全部卖出后，现金增加量是否等于成交金额。'],
  '实现 sell。拒绝超卖、小数数量或非正价格。',[[400,5,2,210],[0,2,2,500],[0,1,2,500],[0,3,1.2,500],[200,1,1,-9]],['valid'])
add('total','让总资产随价格更新','字典|Object.keys|循环累加',
  '将每个标的的持仓乘以最新单价后求和，最后加上现金。账户内所有持仓都参与计算，即使界面上只选中了一个标的。相同价格下买卖不应该改变总资产。',
  'const positions = {A: 2, B: 1}\nfor (const code of Object.keys(positions)) {\n  console.log(code, positions[code])\n}',
  '现金 400|2×210 + 1×100|总值 920',
  ['用 let sum = cash 初始化累加器。','以 code 取出两张表中对应的数量和价格。','练习后在模拟器中暂停时间，比较买入前后的总额。'],
  '返回以分计的总资产。空仓时应等于现金。',[[400,{A:2,B:1},{A:210,B:100}],[500,{},{}],[0,{A:3},{A:10}]])
add('tick','让每次重置都能重放行情','伪随机数|余数|确定性重放',
  '用一个整数作种子，只要初值和调用顺序相同，整条价格序列就能重放。Math.imul 保留乘法低 32 位，>>> 0 将其视作无符号数。对 161 求余得到 0 至 160，再减 80，形成对称的模拟变动。',
  'const n = (Math.imul(1, 1664525) + 1013904223) >>> 0\nconsole.log(n, n % 161 - 80)',
  '相同种子|更新一次|相同波动',
  ['用示例中的两个常数，把 1 换成传入的 seed。','保存新种子 next，计算 move。','在 app.js 的 advance 中查看如何将新种子留给下一个标的。'],
  '返回 {seed: 新种子, move: 变动值}。这些模拟数据只用于教学。',[[1],[0],[930],[4294967295]])
add('csv','把交易流水变成文件','表头|join|文本换行',
  '每行用逗号分隔单元格，行之间用回车和换行分隔。这里所有字段均来自程序控制的数字或固定文本，不接收自由输入的备注。网页会在字符串前加上 UTF-8 标记再下载。',
  "const rows = [['代码', '数量'], ['BAY', 2]]\nconsole.log(rows.map(r => r.join(',')).join('\\r\\n'))",
  '成交流水|逐行拼接|CSV 文件',
  ['第一行写入 时刻,代码,方向,单价(元),数量,剩余现金(元)。','依次读取 time、code、side、price、size、cash。金额用已提供的 yuan 格式化。','用 \\r\\n 拼接所有行，末尾不再换行。'],
  '完成 csv，空流水保留表头。',[[[]],[[{time:'D1 11:30',code:'BAY',side:'买入',price:2950,size:2,cash:4100}]]],['yuan'])
module.exports={id:'js',title:'JavaScript · 潮汐盘',track:'JavaScript',level:'零基础',summary:'从控制台里的第一个数字写起，逐步完成行情模拟、折线图、买卖记账和成交导出。',project:'把逻辑接到已备好的页面。暂停时买入，再走一步、卖出、核对总额并导出 CSV。全程使用虚构标的。',chapters}
function workshop(title,knowledge,why,diagram,example,steps,exercise,check,solution){
  chapters.push({title,knowledge:knowledge.split('|'),why,diagram:diagram.split('|'),example,steps,exercise,check,solution,section:'组装与验收'})
}
workshop('让点击带动界面','DOM|事件监听|渲染',
  'DOM 是浏览器把标签整理成的对象树。getElementById 找到节点，onclick 记录点击时要调用的函数。由代码先更新账户，再统一让 display 读取账户并刷新画面。同一份状态可以驱动多个数字。',
  '点走一步|advance 更新数据|display 重画',
  '<button id="step">走一步</button>\n<output id="n">0</output>\n<script>\nlet n = 0\ndocument.getElementById("step").onclick = () => {\n  n += 1\n  document.getElementById("n").textContent = n\n}\n</script>',
  ['在项目文件夹中新建 click.html，复制上面的示例，双击打开。','在 app.js 中查找 $、step 和 display。注意绑定时写 step，不要写 step()。','在教学版 index.html 的 step 按钮后面增加 <button id="five">走五步</button>。'],
  '给新按钮绑定事件，在同一次点击里推进五分钟，只刷新一次画面。','暂停模拟，记录时刻。一次点击后时间正好增加 5 分钟，最后报价与重置后手动点五次一致。',
  "$('five').onclick = () => {\n  for (let i = 0; i < 5; i++) advance(book)\n  save()\n  display()\n}")
workshop('让折线图跟着时钟走','SVG 路径|setInterval|clearInterval',
  '把每个点写成 x、y 两个坐标。SVG 的 M 移动画笔，L 连到下一个点。定时器按照固定间隔调用 step，每次更新行情后 display 都会调用 draw。切换速度前应先取消旧定时器。',
  '定时触发|重算点坐标|更新折线',
  '<svg viewBox="0 0 100 50" width="300">\n  <path d="M0 40 L50 12 L100 30"\n    stroke="teal" fill="none"/>\n</svg>',
  ['先把示例放进 click.html。改动第二个点，观察折线方向。','在 app.js 搜索 pathOf、draw、play，找出高低点与时间轴。','在 index.html 的 speed 选项里加一个 4 倍速。初始一倍速为 1600 毫秒。'],
  '再加一个只显示最近 10 个点的按钮，沿用现成的 data-n 事件处理。','选 4 倍速时每 400 毫秒增加一个模拟分钟。选新范围后折线从第 10 个倒数点画起，暂停后数字停住。',
  '<!-- 放进 id="speed" 的 select 内 -->\n<option value="400">4 倍速</option>\n<!-- 放进 id="range" 的 div 内 -->\n<button data-n="10">近 10 分</button>')
workshop('最终项目 · 可恢复的模拟交易室','提交事件|JSON|本地存储|回归测试',
  '页面刷新会丢失普通变量。JSON.stringify 把状态转成文本，localStorage 保存文本，JSON.parse 还原结构。浏览器可能禁止本地文件存储，所以应用会捕获错误。下载的 CSV 只记录交易，不能恢复行情状态。',
  '提交订单|存入账户快照|重开核对',
  "const demo = {cash: 1000, held: 3}\nlocalStorage.setItem('demo', JSON.stringify(demo))\nconst saved = JSON.parse(localStorage.getItem('demo'))\nconsole.log(saved.cash)\nlocalStorage.removeItem('demo')",
  ['导出源码。先在练习版 market.js 中实现前面 12 个函数，保留末尾的 Market 导出。页面、样式和示例数据已经备好。','检查 app.js 中 submit 先阻止表单跳转，再校验并提交订单。只在成交时写流水。','用浏览器打开 index.html。暂停买入、推进时间、卖出一半、刷新，最后导出 CSV。若浏览器禁止保存本地文件，在项目目录运行 python3 -m http.server 8080 --bind 127.0.0.1，再打开 http://127.0.0.1:8080。'],
  '给页面增加一个“上次成交”输出。刷新后也要能看到，空记录显示“暂无”。',
  '买入 10 股后总值不变。卖 11 股时现金和流水不变。推进 1 分钟后卖 5 股，剩余 5 股。刷新后两笔成交仍在；导出含表头共三行。',
  '<!-- 在 index.html 的流水表格旁加入 -->\n<output id="latest"></output>\n\n// 在 app.js 的 ledger 函数内加入\nconst last = book.rows.at(-1)\ntxt("latest", last\n  ? last.time + " " + last.code + " " + last.side + last.size + "股"\n  : "暂无")')
