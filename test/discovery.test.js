// Local executable stubs exercise discovery and login states without user accounts.
const {test}=require('node:test')
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const assert=require('node:assert/strict')
const {scan,check}=require('../extension/discovery')
function fixture(t){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'砺石 工具 '))
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
  return (name,script)=>{
    const file=path.join(dir,name)
    fs.writeFileSync(file,'#!/bin/sh\n'+script+'\n',{mode:0o700})
    return {kind:'codex',path:file}
  }
}
const posix={skip:process.platform==='win32'}
test('T04 无程序、手动路径、中文空格、多版本与真实路径去重，扫描不执行',posix,async t=>{
  const make=fixture(t)
  const one=make('codex','touch "$0.called"'),two=make('手选位置','exit 0')
  const dir=path.dirname(one.path)
  const link=path.join(dir,'链接')
  fs.symlinkSync(one.path,link)
  const items=await scan([two,{kind:'codex',path:link},{kind:'codex',path:path.join(dir,'未安装')}],{PATH:dir})
  assert.deepEqual(items.filter(x=>x.path.startsWith(dir+'/')).map(x=>x.real),[two.path,one.path].map(x=>fs.realpathSync(x)))
  assert.equal(fs.existsSync(one.path+'.called'),false)
})
test('T04 模拟已登录、待登录、未知、版本不兼容、版本无效',posix,async t=>{
  const make=fixture(t)
  const script=(status,help='app-server')=>'case "$1" in\n--version) echo "codex 0.1.0";;\n--help) echo "'+help+'";;\nlogin) '+status+';;\nesac'
  for(const [reply,status] of [['echo "Logged in"','已登录'],['echo "Not logged in"; exit 1','待登录'],['exit 2','状态未知']]){
    const item=make(status,script(reply))
    if(status==='待登录')await assert.rejects(check(item),/待登录/)
    else assert.ok((await check(item)).source.endsWith(status))
    assert.equal(item.status,status)
  }
  await assert.rejects(check(make('缺少支持',script('exit 2','other'))),/更新/)
  await assert.rejects(check(make('版本不明','echo unknown')),/检测失败/)
})
test('T04 探测超时终止本地桩程序，期间不阻塞其他事件',posix,async t=>{
  const item=fixture(t)('慢工具','exec sleep 15')
  let tick=false
  setTimeout(()=>{tick=true},50)
  await assert.rejects(check(item),/超时/)
  assert.ok(tick)
  assert.equal(item.status,'检测超时')
})
test('T04 Codex 自定义后端只在 App Server 明确说明无需 OpenAI 登录时可选',posix,async t=>{
  const make=fixture(t)
  for(const required of [false,true]){
    const tool=make('codex-'+required,`case "$1" in
--version) echo "codex 0.1.0";;
--help) echo app-server;;
login) echo "Not logged in";exit 1;;
app-server)
 read -r request
 echo '{"id":1,"result":{}}'
 read -r initialized
 read -r account
 case "$account" in *account/read*) echo '{"id":2,"result":{"account":null,"requiresOpenaiAuth":${required}}}';; esac
 ;;
esac`)
    if(required)await assert.rejects(check(tool),/待登录/)
    else assert.match((await check(tool)).source,/无需 OpenAI 登录/)
  }
})

test('Codex 按模型校验强度，编辑保留连接 ID，自定义模型可沿用后端设置',()=>{
  const {codexSelection}=require('../extension/cli')
  const rows=[{model:'astra',efforts:['max','ultra','persistent']},{model:'sol',efforts:['max']}]
  const c={kind:'cli',tool:'codex',name:'Codex CLI',id:'同一连接',path:'/cli',source:'Codex CLI / CLI 默认 / 工具自身授权'}
  for(const level of rows[0].efforts){
    const entry=codexSelection(c,rows,'astra',level)
    assert.equal(entry.id,c.id);assert.equal(entry.path,c.path)
    assert.equal(entry.effort,level)
    assert.equal(entry.persistent,undefined)
    assert.ok(entry.source.toLowerCase().includes(level))
  }
  assert.throws(()=>codexSelection(c,rows,'sol','persistent'),/未提供/)
  assert.throws(()=>codexSelection(c,rows,'astra','unknown'),/未提供/)
  assert.throws(()=>codexSelection(c,rows,'无效\nid'),/模型 ID/)
  assert.equal(codexSelection(c,[],'provider/local:18b').model,'provider/local:18b')
  assert.equal(codexSelection(c,[]).model,'')
})
test('Codex 列表分页去重，拒绝失效强度，读取列表不建会话也不提交任务',posix,async t=>{
  const {agent,codexModels}=require('../extension/cli')
  const tool=fixture(t)('本地 CLI',`exec node -e '
  const rows=[{model:"a",supportedReasoningEfforts:[{reasoningEffort:"max"},{reasoningEffort:"max"}],defaultReasoningEffort:"max"},{model:"b",supportedReasoningEfforts:[{reasoningEffort:"low"}]}]
  require("node:readline").createInterface({input:process.stdin}).on("line",line=>{
    const {id,method,params}=JSON.parse(line)
    if(method==="initialized")return
    if(method==="initialize")return console.log(JSON.stringify({id,result:{}}))
    if(method!=="model/list")return console.log(JSON.stringify({id,error:{message:"不应建立会话"}}))
    const result=params.cursor===null?{data:[rows[0],{model:"hidden",hidden:true}],nextCursor:"next"}:{data:rows,nextCursor:null}
    console.log(JSON.stringify({id,result}))
  })'`)
  const c={kind:'cli',tool:'codex',name:'Codex CLI',path:tool.path,source:'模拟连接'}
  const signal=AbortSignal.timeout(6500)
  const rows=await codexModels(c,signal)
  assert.deepEqual(rows.map(x=>[x.model,x.efforts,x.defaultEffort]),[['a',['max'],'max'],['b',['low'],'']])
  await assert.rejects(agent({c:{...c,model:'a',effort:'ultra'},dir:path.dirname(c.path),log(){},signal}),/未提供/)
})
