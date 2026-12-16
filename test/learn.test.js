const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {languages,course,shapes}=require('../extension/learn/lessons')
const {styleOf,judge,run,sandbox}=require('../extension/learn/run')
const {website,saveProject}=require('../extension/learn/site')
const {defaults,matches,initial}=require('../extension/strata')
const api=require('../extension/api')

test('三条学习路线均含基础、投影、交互、三件作品和独立创作',()=>{
  for(const lang of Object.keys(languages)){
    const list=course(lang)
    assert.equal(new Set(list.map(l=>l.id)).size,lang==='rust'?35:19)
    if(lang==='rust'){
      assert.deepEqual(list.filter(l=>l.app).map(l=>l.id),['speedometer','combo','jumpLab','gates'])
      assert.ok(list.every(l=>l.read?.length===3&&l.read.every(Boolean)))
      assert.ok(list.at(-1).final)
    }
    assert.deepEqual(list.filter(l=>l.project).map(l=>l.id),['ring','wave','sphere','free'])
    for(const l of list){
      assert.notEqual(l.solution,l.starter)
      if(l.web){
        assert.equal(styleOf(l.id,l.starter),undefined)
        assert.ok(styleOf(l.id,l.solution))
      }else assert.ok(l.tests.length)
    }
  }
  assert.throws(()=>course('__proto__'))
})
test('无效数值、缺行和退化图形无法通过，实际输出进入网页',()=>{
  const l=course('python').at(-1)
  const t=l.tests[1]
  const text=points=>points.map(p=>p.join(' ')).join('\n')
  const points=shapes.free(t.n)
  for(const bad of ['NaN','Infinity','1000']){
    const broken=points.map(p=>[...p]);broken[0][0]=bad
    assert.ok(judge(l,t,text(broken)).error)
  }
  assert.ok(judge(l,t,'0 0 0').error)
  assert.ok(judge(l,t,text(points.map(()=>[0,0,0]))).error)
  points[0]=[0.1234,0.777,0.21]
  const result=judge(l,t,text(points))
  assert.ok(!result.error)
  const html=website(l,result.points,{html:'<h1>夏夜</h1>\n<canvas id="sky"></canvas>',css:':root { --accent: #AAbbee; }',js:"const speed=0.65; canvas.addEventListener('dblclick',reset)"})
  for(const s of ['[0.1234,0.777,0.21]','<h1>夏夜</h1>','--accent: #AAbbee','const speed = 0.65;'])assert.ok(html.includes(s))
})
test('网页片段只提取题目所需数据，拒绝多余脚本和外部资源',()=>{
  for(const l of course('rust').filter(l=>l.web)){
    for(const code of [l.solution+'<script>bad()</script>',l.solution+'; fetch("https://example.org")',"__proto__"])assert.equal(styleOf(l.id,code),undefined)
  }
  assert.equal(styleOf('html','<h1>  </h1>\n<canvas id="sky"></canvas>'),undefined)
  assert.equal(styleOf('css',':root{--accent:url(file:///bad)}'),undefined)
})
test('导出到独立目录，重复导出不覆盖已有代码',t=>{
  const parent=fs.mkdtempSync(path.join(os.tmpdir(),'nox-导出-'))
  t.after(()=>fs.rmSync(parent,{recursive:true,force:true}))
  const lesson=course('c').find(l=>l.id==='ring')
  const save=code=>saveProject(parent,{lang:'c',lesson,code,points:shapes.ring(720),drafts:{}})
  const a=save('用户自己的源码'),b=save('修订版')
  assert.notEqual(a,b)
  assert.equal(fs.readFileSync(path.join(a,'main.c'),'utf8'),'用户自己的源码')
  assert.deepEqual(fs.readdirSync(b).sort(),['index.html','main.c','说明.md'])
})
test('一键连接限制为本机 Strata，取消操作不启动工具',async()=>{
  const c=api.config(defaults)
  assert.equal(initial(undefined,true,false).onDemand,true)
  assert.equal(initial(undefined,true,true),undefined)
  assert.equal(initial(undefined,false,false),undefined)
  const existing={...c,kind:'api',model:'custom'}
  assert.equal(initial(existing,true,false),existing)
  assert.equal(initial({...c,model:'qwen-local'},true,false).model,c.model)
  assert.equal(matches(c),true)
  assert.equal(matches({...c,model:'another'}),false)
  assert.equal(matches({...c,hasKey:true}),false)
  assert.equal(matches({...c,endpoint:'https://example.org/v1'}),false)
  await assert.rejects(run('python',course('python')[0],'print(1)',AbortSignal.abort()),{name:'AbortError'})
})
test('Mac 练习被终止或报错后仍可继续编程',{skip:!sandbox},async()=>{
  const l=course('python')[0]
  const stop=new AbortController()
  const pending=run('python',l,'while True: pass',stop.signal)
  setTimeout(()=>stop.abort(),250)
  await assert.rejects(pending,/已停止/)
  await assert.rejects(run('python',l,'print("未闭合"'),/SyntaxError/)
  await assert.rejects(run('python',l,'print("."*300000)'),/256 KiB/)
  assert.equal((await run('python',l,l.solution)).passed,true)
})
