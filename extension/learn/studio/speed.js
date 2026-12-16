'use strict'
const fs=require('node:fs'),path=require('node:path')
const source=fs.readFileSync(path.join(__dirname,'fast/main.rs'),'utf8')
const part=fn=>source.slice(source.indexOf('fn '+fn)).split('\n}\n')[0]+'\n}'
const chapters=[]
function add(title,k,why,d,example,steps,exercise,check,solution){
  chapters.push({title,knowledge:k.split('|'),why,diagram:d.split('|'),example,steps,exercise,check,solution,
    section:chapters.length<2?'先让结果可信':chapters.length<5?'找出重复工作':'验证与迁移'})
}
add('用同一份输入建立基准','rustc|优化构建|单元测试',
 'Rust 编译器将程序转换为本地机器码。开发时优先快速编译，比较性能时先固定优化设置。这里有两种寻找章节标题的实现，共用 8,000 行合成文本和 256 个查询。整个练习不下载任何内容。',
 '生成 8000 行|比较两种实现|逐项断言一致',
 'rustc --version\nrustc --edition=2021 --test main.rs -o verify\n./verify\nrustc --edition=2021 -O main.rs -o speed\n./speed',
 ['导出本课源码，在 main.rs 所在目录打开终端。确认 rustc 可运行，Windows 运行程序时用 .\\verify.exe 和 .\\speed.exe。','先运行测试，再用 -O 编译。已有 Cargo 项目可以用 cargo test 和 cargo run --release。','记录版本、处理器、输入规模和参数。保留第一份输出，后续只改一个因素。'],
 '把 dataset(8000) 改成 dataset(4000) 后再次运行。想一想未命中的查询会怎样改变扫描耗时。',
 '两个测试通过。四种规模都显示结果一致。最后能看到“第0节 海风与灯塔”和“未找到”。',
 'let text = dataset(4000);\n// 暂时保留 % 8200，使更多查询落在表外。\n// 另做一次 % 4100，再比较两份输出。')
add('给要比较的部分单独计时','Instant|预热|中位数|black_box',
 '一次运行可能被系统调度或缓存影响。先预热，然后把七次耗时排序，取中间值。black_box 尽量减少编译器消去测量内容的机会。数据生成和打印都放在计时之外，两种算法每次都需要产生结果。',
 '预热 1 次|重复 7 次|排序取第 4 项',
 part('middle'),
 ['在 main 中查找 middle 调用，逐一标注哪些操作被计时。','把七个样本打印到计时循环外，比较最小值、最大值和中位数。','调换两种实现的测试顺序，观察系统负载与缓存带来的影响。'],
 '改成九次测量，使用长度计算中间下标。',
 '一共执行一次预热和九次正式测量。排序后返回下标 4 对应的样本。',
 'for _ in 0..9 {\n    let start = Instant::now();\n    black_box(run());\n    times.push(start.elapsed());\n}\ntimes.sort_unstable();\ntimes[times.len() / 2]')
add('借用现有文本，减少分配','&str|生命周期|split_once|惰性查找',
 'lines 返回指向原字符串的片段，split_once 只在第一个制表符处分开。标题里的制表符能保留下来。返回的 &str 来自 text，生命周期标注把这种关系写清楚。逐行找到目标就停，避免为整本目录复制字符串。',
 '一行文本|借用键和标题|返回首个匹配',
 part('scan'),
 ['观察 scan 的输入与输出，找出唯一持有章节文本的 String。','给同一个键放两个标题，看看 find 选中哪一个。','给标题加上额外的制表符并运行测试。'],
 '写一个函数，不分配新字符串，返回首个非空标题。',
 '输入 "1\\t海\\t风" 返回 Some("海\\t风")。缺少分隔符或标题为空时返回 None。',
 'fn title(line: &str) -> Option<&str> {\n    let (_, name) = line.split_once(\'\\t\')?;\n    if name.is_empty() { None } else { Some(name) }\n}')
add('什么时候值得建立索引','HashMap|时间复杂度|内存开销|重复键',
 '查一次就扫描一次，最坏要比对行数乘以查询数。哈希表先扫描建索引，在通常的散列条件下后续每次查找的期望开销接近常量。代价是表的内存、散列计算和一次完整遍历。entry 与 or_insert 保留首条记录，和原扫描规则一致。',
 '先读 N 行|建一次哈希表|查 Q 个键',
 part('indexed'),
 ['确认建表放在计时函数里。若提前建立，测到的只是热查询。','分别比较 1、8、64、256 个键。比值是扫描耗时除以建表加查询耗时。','为常驻应用试验复用索引。要在文本更新时重建表，不能继续读旧版本。'],
 '比较只有一个键和重复查询的交叉点。重复键、缺失键和损坏行都要保持原行为。',
 '不同电脑的交叉点可能不同。先执行 assert_eq!，再报告计时。比值大于 1 表示这批查询用索引更快。',
 'let expected = scan(&text, &keys);\nlet actual = indexed(&text, &keys);\nassert_eq!(expected, actual);\n// 提前预留容量只在行数可靠时尝试。\nlet mut book: HashMap<&str, &str> = HashMap::with_capacity(8000);\nbook.entry("0").or_insert("海风");')
add('合并小写入，显式处理错误','Write|BufWriter|flush|Result',
 '对文件频繁写入很短的行可能把时间花在系统调用上。BufWriter 先收集小块，再批量写给下游。最后显式 flush 才有机会处理尾部写入失败。示例使用内存缓冲验证格式，它本身无法证明磁盘的提速幅度。',
 '逐行结果|缓冲合并|写出并检查错误',
 part('report'),
 ['先使用 Vec<u8> 验证文本和顺序。','需要比较磁盘写入时，选一个新的临时目录，固定相同磁盘与相同数据量。','把写入和 flush 一起计时。数据持久化另有要求时，单独记录同步成本。'],
 '给 report 传入两条命中和一条未命中，核对行序和最后一个换行。',
 '生成“灯塔”“未找到”“海风”三行，每行都以换行结尾。',
 'let mut bytes = Vec::new();\nreport(&mut bytes, &[Some("灯塔"), None, Some("海风")])?;\nassert_eq!(bytes, "灯塔\\n未找到\\n海风\\n".as_bytes());')
add('并行之前先限制工作量','线程作用域|分块|有序合并',
 '独立的 CPU 计算可以按块拆分。并发也有创建线程、同步和争用缓存的成本。短任务往往顺序执行更划算。下面只处理手边的数字，不产生网络请求。为保留原顺序，按创建顺序收集每个结果。',
 '只读切片|最多 4 个分块|依序合并结果',
 'let data = [1_u64, 2, 3, 4, 5, 6];\nlet expected: u64 = data.iter().sum();\nassert_eq!(expected, 21);',
 ['从顺序求和开始，确定基准输出。','把切片按上取整的块长分开，空输入也要避免长度为零。','用 thread::scope 借用原始数据。测试一个工作线程和四个工作线程时的实际时间。'],
 '实现最多四块的求和函数。再试空数组和 3 个数。',
 '输入 [1,2,3,4,5,6] 得到 21，空输入返回 0。全程没有共享可变计数器。',
 'fn sum(nums: &[u64]) -> u64 {\n    let size = nums.len().div_ceil(4).max(1);\n    std::thread::scope(|scope| {\n        let jobs: Vec<_> = nums.chunks(size)\n            .map(|chunk| scope.spawn(move || chunk.iter().sum::<u64>()))\n            .collect();\n        jobs.into_iter().map(|job| job.join().unwrap()).sum()\n    })\n}')
add('迁移演练 · 保留原程序行为','数据契约|金样测试|故障恢复|分层替换',
 '先把输入解析、目录索引、正文转换和文件写出分开测量。用本地可用的样本锁定编码、章节顺序、重复项和错误行为。外部等待时间要与 CPU 时间分开记录。这里的目录是合成数据，和任何尚未取得源码的项目无关。',
 '固定样本|逐层替换|逐项比较',
 'let records = "1\\t海风\\n无效行\\n1\\t重复\\n3\\t灯塔\\n";\nlet ids = vec!["1".into(), "2".into(), "3".into()];\nassert_eq!(scan(records, &ids), indexed(records, &ids));',
 ['先把当前输出存为固定的预期结果，标明输入编码。','一次只替换一个模块，按同一组样本比较顺序和内容。','最后测端到端时间、峰值内存和出错后的恢复情况。记录保留旧版本的条件。'],
 '把示例加到 main.rs 的测试模块。再验证标题内有制表符、最后一行没有换行的情况。',
 '重复键保留第一项。未知编号返回 None。标题里的制表符不会消失。优化前后的文本完全一致。',
 '#[test]\nfn no_newline() {\n    let input = "1\\t海\\t风";\n    let keys = vec!["1".to_owned()];\n    let result = indexed(input, &keys);\n    assert_eq!(result, vec![Some("海\\t风")]);\n    assert_eq!(scan(input, &keys), result);\n}')
module.exports={id:'speed',track:'Rust',title:'Rust · 性能实验室',level:'学过借用与集合',summary:'用标准库做可重复的小实验，比较逐条扫描与哈希索引，学习把计时、内存、文件写入和并行开销分开分析。',project:'完成一份本地章节检索基准。提交输入规模、两组时间、结果一致性和适用条件。',chapters,sources:['https://doc.rust-lang.org/cargo/reference/profiles.html','https://doc.rust-lang.org/std/io/struct.BufWriter.html','https://doc.rust-lang.org/std/hint/fn.black_box.html']}
