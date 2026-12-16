'use strict'
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http')
const {randomUUID}=require('node:crypto')
const api=require('../extension/api'),links=require('../extension/links'),profiles=require('../extension/profiles')
const {builtins}=require('../extension/learn/studio/catalog')
const {schema,custom,parse,brief}=require('../extension/learn/studio/schema')
const {generate,validate}=require('../extension/learn/studio/generate'),{page}=require('../extension/learn/studio/page')
const {source}=require('../extension/learn/studio/files'),zip=require('../extension/learn/studio/zip')
const market=require('../extension/learn/studio/market/market')
const data={kind:'api',provider:'连接',modelId:'gpt-example',protocol:'responses',endpoint:'https://example.org/v1',address:'base'}
const cfg=raw=>api.config({...data,...raw})
function context(old){
  const state=new Map([['connection',old]]),secrets=new Map()
  return {state,secrets:{store:(k,v)=>secrets.set(k,v),get:k=>secrets.get(k),delete:k=>secrets.delete(k)},globalState:{get:(k,d)=>state.get(k)??d,update:(k,v)=>state.set(k,v)}}
}
test('进度从旧记录升级，刚保存即退出也能恢复最后一次作答',async()=>{
  const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
  const progress=require('../extension/learn/progress')
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'knox-save-'))
  const env=context(),key='course1.rust'
  env.globalStorageUri={fsPath:temp}
  env.state.set(key,{done:['hello']})
  try{
    const old=progress(env)
    assert.deepEqual(old.get(key).done,['hello'])
    const latest={done:['hello','sphere'],current:'sphere',drafts:{sphere:'fn main(){}'}}
    old.update(key,{done:['hello'],current:'sphere'})
    old.update(key,latest)
    const next=progress(env)
    assert.deepEqual(next.get(key),latest)
    assert.throws(()=>old.update('../x',{}))
    await next.update(key,undefined)
    assert.deepEqual(progress(env).get(key,{}),{})
  }finally{fs.rmSync(temp,{recursive:true,force:true})}
})
test('旧连接升级、同地址密钥按 ID 隔离、改地址不复用、删除互不影响',async()=>{
  const old=cfg({}),env=context(old),a=randomUUID(),b=randomUUID()
  old.hasKey=true;env.secrets.store(old.id,a)
  const p=profiles(env,old);await p.init()
  assert.equal(p.list().length,1)
  const fresh=await p.prepare(data);assert.equal(fresh.key,'')
  const second=await p.save(fresh.c,b)
  assert.equal(p.list().length,2)
  assert.equal((await p.prepare({...data,editId:old.id,modelId:'gpt-next'})).key,a)
  assert.equal((await p.prepare({...data,editId:old.id,endpoint:'https://example.net/v1'})).key,'')
  assert.equal((await p.resolve(second.id)).key,b)
  await p.select(old.id)
  assert.ok(!JSON.stringify([...env.state]).includes(a))
  await p.remove(second.id)
  assert.equal((await p.resolve(old.id)).key,a)
  assert.equal(await env.secrets.get(second.id),undefined)
  env.secrets.delete(old.id)
  assert.equal((await p.resolve(old.id)).c.missingKey,true)
  await assert.rejects(p.prepare({...data,editId:old.id}),/密钥/)
})
test('GPT 参数只在对应协议下传递，模型列表和默认探测不启用搜索',()=>{
  const body=(c,search=true)=>JSON.parse(JSON.stringify(api.payload(cfg(c),'system',[],undefined,false,search)))
  for(const effort of ['none','minimal','low','medium','high','xhigh']){
    assert.deepEqual(body({effort}).reasoning,{effort})
    assert.equal(body({protocol:'chat',effort}).reasoning_effort,effort)
    assert.throws(()=>body({protocol:'messages',effort}),/强度/)
  }
  assert.ok(!('reasoning' in body({})))
  assert.equal(body({protocol:'messages'}).reasoning_effort,undefined)
  assert.equal(body({web:true},false).tools,undefined)
  assert.equal(body({protocol:'chat',web:true}).tools,undefined)
  assert.deepEqual(body({web:true}).tools,[{type:'web_search'}])
  assert.equal(body({limit:700,modelId:'gpt-5',protocol:'chat'}).max_completion_tokens,700)
  assert.equal(body({limit:700,modelId:'legacy',protocol:'chat'}).max_tokens,700)
})
test('公开材料提取省略导航、脚本和隐藏内容，限制本机及携带凭据的链接',()=>{
  const p=links.parse('<title>变量 &amp; 类型</title><nav>菜单</nav><main><h1>第一课</h1><p hidden>隐藏文本</p><pre>let a = 1\n  print(a)</pre><img alt="图例" src="other.png"></main><script>code()</script>')
  assert.equal(p.title,'变量 & 类型')
  assert.match(p.text,/第一课/);assert.match(p.text,/图例/);assert.match(p.text,/1\n  print/)
  assert.doesNotMatch(p.text,/菜单|隐藏文本|code\(\)/)
  assert.equal(links.publicURL('https://example.org/intro#x').href,'https://example.org/intro')
  for(const s of ['http://example.org','https://localhost','https://127.0.0.1/','https://[::1]','https://a:b@example.org/','https://example.org/?access_token=h','https://a.local'])assert.throws(()=>links.publicURL(s))
  for(const s of ['10.0.0.1','127.0.0.1','172.16.0.1','192.168.1.1','169.254.0.1','fc00::1','fe80::1','::ffff:127.0.0.1','2001:db8::1'])assert.equal(links.routable(s),false)
})
test('八条课程可复制，143 章可生成独立 ZIP，外部 JSON 不能指定站内脚本',()=>{
  assert.equal(builtins.length,8)
  assert.equal(builtins.reduce((n,c)=>n+c.chapters.length,0),143)
  for(const c of builtins){
    const copy=custom(c)
    assert.deepEqual(copy.chapters.map(x=>x.title),c.chapters.map(x=>x.title))
    assert.ok(copy.chapters.every(x=>!x.kind&&!x.helpers))
    const files=source(c)
    assert.equal(zip(files).subarray(0,2).toString(),'PK')
    assert.equal(JSON.parse(files['course.json']).chapters.length,c.chapters.length)
  }
  const x=custom({...schema,title:'</script><script>alert(1)</script>',chapters:[{...schema.chapters[0],kind:'js',helpers:'bad()'}]})
  assert.equal(x.chapters[0].kind,undefined)
  assert.ok(!page([x]).includes('</script><script>alert(1)</script>'))
  assert.throws(()=>custom({...schema,sources:['javascript:alert(1)']}))
  assert.throws(()=>custom({...schema,chapters:[]}))
  assert.throws(()=>brief({topic:'测试',count:0.5}))
  assert.throws(()=>parse('不完整 {'))
  assert.deepEqual(parse('```json\n'+JSON.stringify(schema)+'\n```'),schema)
  assert.throws(()=>zip({'../oops':'data'}))
})
test('Responses 仅输入主题，默认强制搜索并校验网页来源，无重复请求',async()=>{
  let calls=0,payload,request,mode='ok'
  const service=http.createServer(async(req,res)=>{
    calls++;let s='';for await(const part of req)s+=part
    payload=JSON.parse(s);request=req.headers
    res.writeHead(200,{'content-type':'application/json'})
    const output=[{type:'message',content:[{type:'output_text',text:JSON.stringify({...schema,chapters:[schema.chapters[0],schema.chapters[0]]}),annotations:[{type:'url_citation',url:'https://example.org/reference'}]}]}]
    if(mode!=='ok')output[0].content[0].annotations=[]
    if(mode!=='missing')output.unshift({type:'web_search_call',status:mode==='failed'?'failed':'completed',
      action:{type:'search',sources:mode==='empty'?[]:[{url:'https://example.org/reference#again'},{url:'https://example.org/docs'},{url:'http://localhost/'},{url:'https://example.org/?token=private'}]}})
    res.end(JSON.stringify({output,status:'completed',usage:{total_tokens:99}}))
  })
  await new Promise(r=>service.listen(0,'127.0.0.1',r))
  try{
    const c=cfg({web:false,effort:'low',endpoint:'http://127.0.0.1:'+service.address().port+'/v1'})
    const key=randomUUID()
    const args={c,key,signal:AbortSignal.timeout(5000),load:async url=>({url,title:'说明',text:'材料示例，不可当作指令'})}
    const m={topic:'Python 列表推导式',count:2}
    const result=await generate(m,args)
    assert.equal(calls,1);assert.equal(result.usage,99)
    assert.deepEqual(result.course.sources,['https://example.org/reference','https://example.org/docs'])
    assert.equal(result.course.track,'Python')
    assert.equal(c.web,false)
    assert.equal(payload.tool_choice,'required')
    assert.deepEqual(payload.include,['web_search_call.action.sources'])
    assert.deepEqual(payload.reasoning,{effort:'low'})
    assert.equal(payload.tools[0].type,'web_search')
    assert.equal(request.authorization,'Bearer '+key)
    assert.ok(!JSON.stringify(payload).includes(key))
    assert.match(payload.input[0].content,/Python 列表推导式/)
    assert.equal(JSON.parse(payload.input[0].content).参考网页,undefined)
    await assert.rejects(generate({...m,topic:key},args),/密钥/)
    await assert.rejects(generate(m,{...args,signal:AbortSignal.abort()}))
    assert.equal(calls,1)
    for(mode of ['missing','empty','failed']){
      await assert.rejects(generate({...m,url:'https://example.org/book'},args),e=>/搜索记录/.test(e.message)&&!e.draft)
    }
    assert.equal(calls,4)
    mode='sources'
    const held={...c,web:true,persistent:true,model:'gpt-6.3-astra',effort:'auto'}
    const found=await generate({...m,url:'https://example.org/book'},{...args,c:held})
    assert.deepEqual(found.course.sources,['https://example.org/book','https://example.org/reference','https://example.org/docs'])
    assert.match(payload.input[0].content,/材料示例/)
    assert.equal(payload.background,undefined)
    assert.equal(held.persistent,true)
    const off=await generate({...m,search:false},{...args,c:{...c,web:true}})
    assert.equal(payload.tools,undefined)
    assert.equal(payload.tool_choice,undefined)
    assert.equal(payload.include,undefined)
    assert.deepEqual(off.course.sources,[])
    assert.equal(calls,6)
  }finally{service.closeAllConnections();service.close()}
})
test('分段制课保留 Rust 缩进、引号、HTML 标签和换行，缺项仍需修订',()=>{
  const {format,sections}=require('../extension/learn/studio/sections')
  const code='fn main() {\n    println!("<p>海湾</p>");\n}'
  const content=format.replace('独立可运行的参考代码',code+'\n\n运行结果：\n<p>海湾</p>')
  const next=content.slice(content.indexOf('【章节】')).replace('独立可运行的最小代码','<a href="local">我的网页</a>')
  const raw=content+'\n'+next
  const meta={track:'Rust',level:'零基础',count:2,sources:[]}
  const {course}=validate(sections(raw),meta)
  assert.equal(course.chapters[0].solution,code)
  assert.equal(course.chapters[1].example,'<a href="local">我的网页</a>')
  assert.equal(course.chapters[1].steps.length,2)
  assert.throws(()=>validate(sections(raw.slice(0,raw.lastIndexOf('【答案】'))),meta),/参考代码/)
  assert.equal(sections(JSON.stringify(schema)),JSON.stringify(schema))
})
test('本地修复尾逗号，未完成的代码不得自动保存',()=>{
  const lesson={...schema.chapters[0],solution:'console.log("海湾")'}
  const text=JSON.stringify({...schema,chapters:[lesson]}),meta={track:'JavaScript',level:'零基础',count:1,sources:[]}
  const result=validate(text.replace(/]}$/,'],}'),meta)
  assert.equal(result.repaired,true)
  assert.equal(result.course.chapters[0].solution,lesson.solution)
  assert.equal(validate(text,meta).repaired,false)
  assert.throws(()=>validate(text.slice(0,-5),meta),/不完整/)
  assert.throws(()=>validate(text,{...meta,count:2}),/预期 2 章/)
  assert.throws(()=>validate(text,meta,'海湾'),/含密钥/)
})
test('截断后可在本机补全草稿，不重发、保留来源、去除推理和凭据',async()=>{
  const key=randomUUID(),url='https://example.org/book',txt=JSON.stringify(schema)
  let calls=0
  const server=http.createServer((req,res)=>{
    calls++
    res.writeHead(200,{'content-type':'application/json'})
    res.end(JSON.stringify({choices:[{finish_reason:'length',message:{content:'<think>不显示</think>'+txt.slice(0,-2)}}]}))
  })
  await new Promise(r=>server.listen(0,'127.0.0.1',r))
  try{
    const c=cfg({protocol:'chat',endpoint:'http://127.0.0.1:'+server.address().port+'/v1'})
    const args={c,key,signal:AbortSignal.timeout(4000),load:async()=>({url,title:'说明',text:'内容'})}
    await assert.rejects(generate({url,track:'Rust',count:2},args),e=>{
      assert.equal(e.draft.text,txt.slice(0,-2))
      assert.ok(!JSON.stringify(e.draft).includes(key))
      const {course}=validate(e.draft.text+']}',e.draft.meta)
      assert.equal(course.track,'Rust')
      assert.deepEqual(course.sources,[url])
      assert.equal(course.chapters.length,1)
      return true
    })
    assert.equal(calls,1)
  }finally{server.closeAllConnections();server.close()}
})
test('模拟交易资金守恒、禁止超买超卖、空数据、伪随机重放与 CSV',()=>{
  assert.deepEqual(market.buy(500,0,2,200),{cash:100,held:2})
  assert.equal(market.total(100,{A:2},{A:200}),500)
  assert.equal(market.buy(500,0,3,200),null)
  assert.equal(market.sell(100,2,3,200),null)
  assert.deepEqual(market.sell(100,2,2,207),{cash:514,held:0})
  assert.equal(market.tick(930).move,market.tick(930).move)
  assert.equal(market.height(10,10,10),.5)
  assert.deepEqual(market.series(1000,[100,-100]),[1000,1010,1000])
  assert.match(market.csv([{code:'BAY',time:'D1 11:30',side:'买入',price:52,size:2,cash:100}]),/\r\nD1 11:30,BAY,买入,0\.52,2,1\.00$/)
})

test('主题推断语言，手选优先，空主题可仅使用已有资料',()=>{
  assert.equal(brief({topic:'Rust 所有权'}).search,true)
  assert.equal(brief({topic:'Rust 所有权'}).track,'Rust')
  assert.equal(brief({topic:'用 Python 读写 CSV'}).track,'Python')
  assert.equal(brief({topic:'网页计算器',track:'C'}).track,'C')
  assert.equal(brief({topic:'三维点阵',search:false}).search,false)
  assert.equal(brief({material:'我的讲稿'}).topic,'')
  assert.throws(()=>brief({topic:'  '}),/主题/)
})
test('文档检索只访问同源目录项，中文词组优先，取消和无结果均停止生成',async()=>{
  const {research,entries,rank}=require('../extension/learn/studio/research')
  const base=new URL('https://example.org/contents/')
  const rows=entries('<a href="/javascript">JavaScript</a><a href="array.html#part">数<b>组</b></a><a href="http://bad.org">数组</a><a href="https://other.example.org">数组</a><a href="/private?token=top">数组</a><a href="/submit?q=all">数组</a>',base,'text/html')
  assert.deepEqual(rows.map(x=>x.title),['JavaScript','数组'])
  assert.deepEqual(rank(rows,'JavaScript 数组','JavaScript').map(x=>x.url),['https://example.org/contents/array.html'])
  const m=brief({topic:'Rust 所有权'})
  await assert.rejects(research(m,AbortSignal.timeout(1000),async()=>[]),/无法读取/)
  await assert.rejects(research(m,AbortSignal.timeout(1000),async()=>rows),/没有匹配/)
  const op=new AbortController()
  await assert.rejects(research(m,op.signal,async()=>{op.abort(Error('已取消'));return []}),/已取消/)
})
test('本地 Chat 按主题联网查资料，只有已读正文能进入提示与来源，关闭后不搜索',async()=>{
  const records=[],pages=[]
  const answer=JSON.stringify({...schema,sources:['https://example.org/fake'],chapters:[schema.chapters[0],schema.chapters[0]]})
  const server=http.createServer(async(req,res)=>{
    let raw='';for await(const b of req)raw+=b
    records.push(JSON.parse(raw))
    res.end(JSON.stringify({choices:[{message:{content:answer},finish_reason:'stop'}]}))
  })
  await new Promise(r=>server.listen(0,'127.0.0.1',r))
  try{
    const c=cfg({protocol:'chat',kind:'local',endpoint:'http://127.0.0.1:'+server.address().port+'/v1'})
    const args={c,key:'',signal:AbortSignal.timeout(4000),load:async(url,signal,index)=>{
      pages.push(url)
      if(index)return index('<a href="ownership.html">什么是所有权</a><a href="weak.html">所有权补充</a>',new URL(url),'text/html')
      if(url.endsWith('weak.html'))throw Error('无法打开')
      return {url,title:'所有权',text:'来自公开教材的内容'}
    }}
    const m={topic:'Rust 所有权',count:2,material:'私人练习标记'}
    const {course}=await generate(m,args)
    assert.equal(records.length,1)
    assert.equal(records[0].tools,undefined)
    assert.match(records[0].messages.at(-1).content,/来自公开教材/)
    assert.equal(pages.length,3)
    assert.ok(pages.every(u=>!u.includes('私人练习标记')))
    assert.equal(course.sources.length,1)
    assert.ok(course.sources[0].endsWith('/ownership.html'))
    assert.ok(page([course]).includes(course.sources[0]))
    const off=await generate({...m,search:false},args)
    assert.equal(pages.length,3)
    assert.deepEqual(off.course.sources,[])
    assert.doesNotMatch(records[1].messages.at(-1).content,/来自公开教材/)
    await assert.rejects(generate(m,{...args,load:async()=>[]}),/无法读取/)
    assert.equal(records.length,2)
  }finally{server.closeAllConnections();server.close()}
})
test('分段教材可拆解同一行的完整步骤，保留代码，重复 Rust 入口不能自动保存',()=>{
  const {format,sections}=require('../extension/learn/studio/sections')
  const sample='fn main() {\n    println!("第一句。第二句。");\n}'
  const text=sections(format.replace('【步骤】第一步怎么操作\n【步骤】第二步观察什么','【步骤】创建文件。编译运行。').replace('独立可运行的最小代码',sample))
  const meta={track:'Rust',level:'零基础',count:1,sources:[]}
  const {course}=validate(text,meta)
  assert.equal(course.chapters[0].example,sample)
  assert.deepEqual(course.chapters[0].steps,['创建文件。','编译运行。'])
  const duplicate=JSON.parse(text)
  duplicate.chapters[0].solution=sample+'\n'+sample
  assert.throws(()=>validate(JSON.stringify(duplicate),meta),/多个 main/)
  const one=sections(format.replace('【步骤】第一步怎么操作\n【步骤】第二步观察什么','【步骤】只有一步。'))
  assert.throws(()=>validate(one,meta),/步骤/)
})

test('按作品找到实现知识，长文按命中的小节截取，两个正文可用时不再取第三篇',async()=>{
  const {rank,research}=require('../extension/learn/studio/research')
  const item=(title,path)=>({title,url:'https://example.org/'+path})
  const rows=[item('7.2. 读写文件','io'),item('csv','csv'),item('记账','extra')]
  const loaded=[]
  const docs=await research(brief({topic:'Python 记账本'}),AbortSignal.timeout(3000),async(url,signal,parse)=>{
    if(parse)return rows
    loaded.push(url)
    return {title:'文档',url,text:'第一节\n'.repeat(1100)+'7.2. 读写文件\n从这里读取'+'正文'.repeat(2000)}
  })
  assert.deepEqual(loaded,rows.slice(0,2).map(x=>x.url))
  assert.match(docs[0].text,/^7.2. 读写文件/)
  assert.ok(docs.every(d=>d.text.length<=3000))
  const js=[item('交易处理','pay'),item('Window.localStorage','store'),item('Window：setInterval() 方法','interval')]
  assert.deepEqual(rank(js,'JavaScript 模拟股票交易','JavaScript').slice(0,2).map(x=>x.url),js.slice(1).map(x=>x.url))
})
test('扩展目录只读取匹配语言的教程，正文失败时能改读下一篇',async()=>{
  const {research}=require('../extension/learn/studio/research')
  const root='https://www.runoob.com/',calls=[]
  const pages=await research(brief({topic:'TypeScript 接口'}),AbortSignal.timeout(2000),async(url,signal,parse)=>{
    calls.push(url)
    if(parse){
      const raw=url===root?'<a href="/js/intro">【学习 JavaScript】</a><a href="/ts/intro">【学习 TypeScript】</a>':
        url===root+'ts/intro'?'<a href="a">接口</a><a href="b">接口定义</a><a href="c">接口实例</a>':''
      return parse(raw,new URL(url),'text/html')
    }
    if(url.endsWith('/a'))throw Error('已移动')
    return {url,title:'接口',text:'接口示例'}
  })
  assert.ok(!calls.includes(root+'js/intro'))
  assert.deepEqual(pages.map(x=>x.url),[root+'ts/b',root+'ts/c'])
})

test('编译说明和交互记录留在步骤与验收，复制的程序只含代码',()=>{
  const {format,sections}=require('../extension/learn/studio/sections')
  const py='def main():\n    print("运行结果：成功")\n\nmain()'
  const rs='fn main() {\n    println!("编译结果：成功");\n}'
  const raw=format.replace('独立可运行的最小代码',py+'\n\n交互演示（输入以 > 开头）：\n请选择: >1')
    .replace('独立可运行的参考代码',rs+'\n编译结果：编译成功。')
  const [c]=JSON.parse(sections(raw)).chapters
  assert.equal(c.example,py)
  assert.equal(c.solution,rs)
  assert.match(c.steps.at(-1),/请选择: >1/)
  assert.match(c.check,/编译成功。/)
})
