'use strict'
const chapters=[]
function add(title,tags,why,diagram,example,steps,exercise,starter,solution,checks){
  const i=chapters.length
  const check=checks.map(x=>x[0]).join('。')+'。'
  chapters.push({title,knowledge:tags.split('|'),why,diagram:diagram.split('|'),example,steps,exercise,starter,solution,checks,check,kind:'html',section:i<4?'写一页能读的内容':i<8?'让浏览器理解表单':i<10?'为手机与键盘设计':'发布前检查'})
}
add('先做一个能打开的页面','文件扩展名|文档骨架|中文编码',
  'HTML 给内容标明用途。开始标签 <p> 和结束标签 </p> 夹住一段正文。先在空文件夹里新建 index.html，用纯文本保存，双击即可在浏览器里打开。head 给浏览器读，body 里的内容给访客看。',
  'index.html|浏览器解析|页面标题与正文',
  '<!doctype html>\n<html lang="zh-CN">\n<head><meta charset="utf-8"><title>第一夜</title></head>\n<body><p>看见一颗星。</p></body>\n</html>',
  ['第一行声明 HTML 文档。给 html 标明 zh-CN 中文语言。','用 UTF-8 保存，避免中文变成乱码。标签页名字放进 title。','在 body 添加一段话，点击检查。预览展示正文，完整标题可在新文件打开后查看。'],
  '把标签页命名为“海岸观星夜”，在正文加一段集合说明。',
  '<!doctype html>\n<html>\n<head></head>\n<body></body>\n</html>',
  '<!doctype html>\n<html lang="zh-CN">\n<head>\n  <meta charset="utf-8">\n  <title>海岸观星夜</title>\n</head>\n<body><p>在灯塔旁集合。</p></body>\n</html>',
  [['包含文档声明','!doctype'],['页面语言为中文','html[lang="zh-CN" i]'],['指定 UTF-8','meta[charset="utf-8" i]'],['标题含海岸观星夜','title','海岸观星夜'],['有正文段落','body p','*']])
add('用标题组织活动说明','主内容 main|文章 article|标题层级',
  '标题告诉读者下一段在讲什么。main 包裹主要区域，article 放一篇可以独立阅读的内容。大标题用 h1，章节标题用 h2。视觉大小稍后交给 CSS。',
  '主内容|活动文章|标题与段落',
  '<main>\n  <article>\n    <h1>夏夜散步</h1>\n    <h2>路线</h2><p>从长桥走到海边。</p>\n  </article>\n</main>',
  ['本章开始只练习局部标签，做作品时再放进第一章的 body。','先写 main，再在里面放 article。','把活动名、行程小标题和介绍分别放到合适的标签里。'],
  '补上活动主标题、一个小标题和一段介绍。','<main>\n  <article>\n  </article>\n</main>',
  '<main>\n  <article>\n    <h1>海岸观星夜</h1>\n    <h2>行程与准备</h2>\n    <p>我们会认识三颗亮星。</p>\n  </article>\n</main>',
  [['文章有主标题','main article h1','海岸观星夜'],['有章节标题','article h2','*'],['有介绍段落','article p','*']])
add('让图片在看不见时也有意义','相对路径|替代文字|图注',
  '把 stars.svg 和页面放在同一文件夹，src 就可以只写文件名。alt 说明图中传达的信息，图片加载失败或使用屏幕阅读器时依然有用。figcaption 是所有读者都能看见的图注。',
  '本地星图|alt 描述|figure 与图注',
  '<figure>\n  <img src="sky.svg" alt="一轮弯月挂在山坡上">\n  <figcaption>月相观察</figcaption>\n</figure>',
  ['先检查扩展名和大小写。','把图片与图注放进同一个 figure。','一句话说明三颗星的位置关系。练习区只加载随课提供的星图。'],
  '插入 stars.svg，写出含“三角”的 alt 和可见图注。','<figure>\n</figure>',
  '<figure>\n  <img src="stars.svg" alt="三颗亮星连成三角形">\n  <figcaption>夏季大三角</figcaption>\n</figure>',
  [['使用课程星图','figure img[src="stars.svg"]'],['替代文字含三角','figure img[alt*="三角"]'],['图注非空','figure figcaption','*']])
add('给访客一条清楚的路线','页内锚点|有序列表|时间元素',
  '链接中的 # 指向页面中相同 id 的位置。ol 按顺序列出活动，每一项用 li 包裹。time 把适合程序读取的时间写进 datetime，文字可以按习惯显示。',
  '点击报名|找到 #signup|定位表单',
  '<a href="#plan">看安排</a>\n<section id="plan">\n  <ol><li><time datetime="18:00">傍晚六点</time> 出发</li></ol>\n</section>',
  ['给报名区域标上唯一 id。','在页面前面增加链接，href 中只比 id 多一个 #。','列两项活动，为集合时间标明 19:30。'],
  '设置跳转到 signup 的入口，列出集合与观测两个时间点。','<a>去报名</a>\n<ol></ol>\n<section>报名区</section>',
  '<a href="#signup">去报名</a>\n<ol>\n  <li><time datetime="19:30">19:30</time> 集合</li>\n  <li><time datetime="20:00">20:00</time> 观测</li>\n</ol>\n<section id="signup">报名区</section>',
  [['链接目标正确','a[href="#signup"]','*'],['存在唯一报名区','#signup','',1,1],['至少两项行程','ol > li','*',2],['集合时间为 19:30','li time[datetime="19:30"]']])
add('让输入框和名字配对','表单 form|label 关联|name 与 id',
  '输入框的 id 给标签定位，name 是读取表单数据时的键。label 的 for 要和输入框 id 完全一致。占位文字会在输入后消失，不能承担标签的职责。',
  '点击昵称标签|定位输入框|按 name 取值',
  '<form>\n  <label for="city">城市</label>\n  <input id="city" name="city" required>\n</form>',
  ['建立 form，放入一个可见的 label。','两个地方都使用 nickname。','再写 name 与 required。预览中点标签，观察光标位置。'],
  '添加必填昵称框，限制 20 个字符。','<form>\n  <label>昵称</label>\n  <input>\n</form>',
  '<form>\n  <label for="nickname">昵称</label>\n  <input id="nickname" name="nickname" maxlength="20" required>\n</form>',
  [['标签指向昵称','form label[for="nickname"]','昵称'],['名称和 id 配对','form input#nickname[name="nickname"]'],['必填且最长 20 个字符','#nickname[required][maxlength="20"]']])
add('让浏览器帮忙检查人数','日期控件|数字范围|步长',
  '日期需要日历控件，人数需要正整数。type 告诉浏览器应提供何种输入，min 和 max 声明边界，step 控制相邻合法值的差。真正提交到服务端的表单还需要服务端再次验证。',
  '日期与人数|浏览器校验|接受 1 至 6',
  '<label for="hours">观测时长</label>\n<input id="hours" name="hours" type="number"\n       min="1" max="3" step="1" required>',
  ['先添加必填日期和日期标签。','用 number 记录人数，范围设为 1 到 6。','把默认人数设为 1，试填 0、1、7 比较合法性。'],
  '做好日期 date 和人数 count 两个必填控件。','<form>\n</form>',
  '<form>\n  <label for="date">日期</label>\n  <input type="date" name="date" id="date" required>\n  <label for="count">人数</label>\n  <input type="number" name="count" id="count"\n    min="1" max="6" step="1" value="1" required>\n</form>',
  [['日期标签与输入框配对','label[for="date"]','*'],['选择日期','form input#date[type="date"][name="date"][required]'],['人数有标签','label[for="count"]','*'],['人数取 1 至 6 的整数，默认 1','input#count[type="number"][name="count"][min="1"][max="6"][step="1"][value="1"][required]']])
add('把三个选项变成一组','fieldset 与 legend|单选按钮|默认值',
  '同一个表单中，name 相同的 radio 构成一组，选中一个会自动取消另一个。value 指定实际提交的文本。把问题写在 legend 里，让阅读器知道这些选项在回答什么。',
  '一组星名|只选一项|得到星名',
  '<fieldset>\n  <legend>时段</legend>\n  <label><input type="radio" name="slot" value="晚" checked>傍晚</label>\n</fieldset>',
  ['用 fieldset 包住三项，开头加 legend。','让每个输入框拥有相同 name 和不同 value。','给默认的一颗星加 checked，点击其他选项检查互斥。'],
  '添加织女星、天津四、牛郎星三项，默认选织女星。','<fieldset>\n  <legend>选择一颗星</legend>\n</fieldset>',
  '<fieldset>\n  <legend>最想认识哪颗星？</legend>\n  <label><input type="radio" name="star" value="织女星" checked>织女星</label>\n  <label><input type="radio" name="star" value="天津四">天津四</label>\n  <label><input type="radio" name="star" value="牛郎星">牛郎星</label>\n</fieldset>',
  [['有组名','fieldset legend','*'],['三个带标签的星名','fieldset label input[name="star"][type="radio"]','',3,3],['只选一项','input[name="star"][checked]','',1,1],['默认织女星','input[name="star"][value="织女星"][checked]'],['天津四和牛郎星齐全','input[name="star"][value="天津四"], input[name="star"][value="牛郎星"]','',2,2]])
add('让按钮说明下一步','提交按钮|output|动态提示',
  'submit 按钮会触发表单校验。普通按钮应写 type="button"，避免意外提交。output 留出结果区域，aria-live="polite" 让辅助技术能在内容变化时提示。生成文字的逻辑在最后一课手写。',
  '点预览|检查必填项|显示活动卡',
  '<form><button type="submit">计算</button></form>\n<output aria-live="polite"></output>',
  ['把提交按钮放入 form，按钮名里写清作用。','把结果区放在表单之后，指定 id 为 ticket。','再加一个普通按钮，稍后接到打印功能。'],
  '加上预览、结果和打印三部分。练习预览不会发送表单。','<form></form>',
  '<form><button type="submit">预览活动卡</button></form>\n<output id="ticket" aria-live="polite"></output>\n<button id="print" type="button">打印</button>',
  [['可预览','form button[type="submit"]','预览'],['有结果区','output#ticket[aria-live="polite"]'],['普通按钮可用于打印','button#print[type="button"]','打印']])
add('让手机上的文字也好读','视口|CSS 选择器|相对宽度',
  'CSS 选择器决定哪些标签使用后面的样式。width: 100% 表示占满容器，max-width 让大屏上的内容保持可读宽度。box-sizing: border-box 把内边距计入宽度，窄屏不容易产生额外滚动。',
  '视口宽度|内容自适应|避免横向滚动',
  '<meta name="viewport" content="width=device-width,initial-scale=1">\n<style>\n  article { max-width: 42rem; margin: auto; }\n  img { width: 100%; }\n</style>',
  ['在 head 添加 viewport，使用设备宽度。','在 style 中用 main 作为选择器。','设置 max-width 和 margin: auto，缩窄窗口查看。'],
  '添加视口设置，让 main 具有最大宽度并居中。','<head></head>\n<body><main>一起去看星星</main></body>',
  '<head>\n  <meta name="viewport" content="width=device-width,initial-scale=1">\n  <style>main { max-width: 44rem; margin: auto; }</style>\n</head>\n<body><main>一起去看星星</main></body>',
  [['使用设备宽度','meta[name="viewport"][content*="width=device-width"]'],['有正文','main','*'],['设置最大宽度','style','max-width'],['设置自动外边距','style','auto']])
add('让键盘也能操作页面','焦点指示|原生交互|折叠详情',
  '原生的 details 不依赖脚本就能折叠内容。键盘可以用 Tab 移动焦点，用回车或空格展开。focus-visible 允许专门强化键盘焦点，outline 不会改变页面布局。',
  'Tab 聚焦|回车展开|阅读准备清单',
  '<style>summary:focus-visible { outline: 3px solid teal; }</style>\n<details>\n  <summary>常见问题</summary>\n  <p>无需购买望远镜。</p>\n</details>',
  ['用 summary 给折叠区起一个有信息量的名字。','在下面放一段准备清单。','给 summary:focus-visible 加轮廓，按 Tab 测试。'],
  '完成一个可用键盘展开的“需要带什么”区块。','<details></details>',
  '<style>\n  summary:focus-visible { outline: 3px solid #245e84; }\n</style>\n<details>\n  <summary>需要带什么？</summary>\n  <p>铅笔和一块写字板。</p>\n</details>',
  [['有明确的问题','details > summary','带什么'],['有清单','details p','*'],['定义焦点样式','style',':focus-visible'],['焦点有轮廓','style','outline']])
add('把局部拼成一张活动页','语义分区|表单交付|唯一标识',
  '先让文档结构完整，再应用排版和交互。把前面章节的片段合并到一个 main。把报名区 id 与导航入口连好。开发中重复粘贴很容易产生相同的 id，最终检查要留意这一点。',
  '文章与星图|报名表单|可预览页面',
  '<main>\n  <article>活动介绍与行程</article>\n  <section id="signup">昵称与人数</section>\n</main>',
  ['将完整的活动说明和本地星图放入 article。','给 section 加上带标签的昵称输入框、预览按钮与结果区。','加入跳转链接，使用 Tab 走一遍，检查有无重复 id。'],
  '先交一个包含文章、星图、报名表单和结果区的最小版本。再把日期、人数、单选组和打印按钮加入导出的练习页。','<header></header>\n<main>\n</main>',
  '<header><a href="#signup">制作活动卡</a></header>\n<main>\n  <article>\n    <h1>海岸观星夜</h1>\n    <img src="stars.svg" alt="三颗星组成三角形">\n  </article>\n  <section id="signup">\n    <form>\n      <label for="nickname">昵称</label>\n      <input id="nickname" name="nickname" required>\n      <button type="submit">预览</button>\n    </form>\n    <output id="ticket" aria-live="polite"></output>\n  </section>\n</main>',
  [['导航跳向表单','header a[href="#signup"]'],['主标题','main article h1','*'],['带说明的星图','article img[src="stars.svg"][alt]:not([alt=""])'],['有昵称标签','#signup form label[for="nickname"]'],['有必填昵称框','form input#nickname[name="nickname"][required]'],['有提交按钮','form button[type="submit"]'],['有动态结果区','output#ticket[aria-live="polite"]'],['不存在重复 id','!unique']])
chapters.push({title:'最终项目 · 写出制卡逻辑',section:'发布前检查',knowledge:['外部脚本','FormData','textContent','打印样式'],why:'HTML 负责说明表单里有什么，JavaScript 负责在点击之后创建活动卡。浏览器准备提交时调用监听函数。preventDefault 阻止页面跳转，FormData 按 name 读取输入，textContent 只显示纯文本。打印使用样式表中的 @media print。',diagram:['点击预览','读取四项输入','生成并打印'],
  example:'<script src="card.js"></script>\n\n// card.js\nconst form = document.querySelector("form")\nform.addEventListener("submit", event => {\n  event.preventDefault()\n  console.log(new FormData(form).get("nickname"))\n})',
  steps:['导出练习版。检查 index.html 最后引入 card.js，style.css 和 stars.svg 已备好。','使用 FormData 分别读取 nickname、date、count、star。把结果写入 #ticket。','设置 print 按钮的 hidden 属性为 false，让点击调用 window.print()。修改输入后清空旧卡片并隐藏按钮。'],
  exercise:'自己补上 card.js 中的提交和打印逻辑。试着把三行结果改成带日期与星名的一句话。',check:'空昵称和 7 人都不能生成。合法输入显示完整活动卡，修改后旧卡消失。打印预览只保留行程和结果。',solution:require('node:fs').readFileSync(require('node:path').join(__dirname,'attendance/card.js'),'utf8').trim()})
module.exports={id:'html',track:'HTML + CSS',title:'HTML · 海岸观星夜',level:'零基础',summary:'从一个空文件开始，逐步加入图文、锚点、表单、移动端排版和键盘操作。',project:'做一张能校验人数、预览和打印的观星活动卡。示例完全离线，不收集或提交个人信息。',chapters}
