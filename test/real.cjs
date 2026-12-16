const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict')
const {run,command}=require('../extension/runner'),api=require('../extension/api')
const tmp=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'砺石 测试 ')))
const root=path.join(tmp,'待办清单'),dir=path.join(tmp,'副本')
fs.cpSync(path.resolve(__dirname,'../examples/待办清单'),root,{recursive:true});fs.mkdirSync(dir)
// A disposable Git project with a real, uncommitted user edit.
const git=(...args)=>require('node:child_process').execFileSync('git',args,{cwd:root,encoding:'utf8',
  env:{PATH:process.env.PATH,HOME:tmp,GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_COUNT:'0'}})
const file=path.join(root,'todo.js'),original=fs.readFileSync(file,'utf8')
const tests=fs.readFileSync(path.join(root,'todo.test.js'))
git('init','-q')
fs.writeFileSync(file,original.replace('我自己的清单','默认清单'))
git('add','.')
git('-c','user.name=Knox Test','-c','user.email=test@example.invalid','commit','-qm','fixture')
fs.writeFileSync(file,original)
assert.equal(git('status','--porcelain').trim(),'M todo.js')
console.log('修复前存在用户未提交的中文标签',git('status','--porcelain').trim())
const signal=AbortSignal.timeout(210000)
const cli=process.argv[3]
const c=cli?{kind:'cli',name:cli,tool:cli,path:process.argv[4],model:process.argv[5]}:api.config({kind:'local',endpoint:'http://127.0.0.1:18089/v1',modelId:'qwen4-35b-a3b-abliterated',protocol:process.argv[2]||'chat',rounds:7})
if(!cli&&process.env.NOX_TEST_FULL==='1'){
  c.endpoint=api.endpoint(c).url
  c.address='full'
  console.log('完整请求地址',c.endpoint)
}
;(async()=>{
  const before=await command('node',['--test'],root,signal)
  console.log('修复前',before.text);assert.notEqual(before.code,0)
  const allow=async message=>{
    const line=message.slice(message.indexOf('\n')+1)
    let yes=false
    if(line==='"node" "--test"')yes=true
    if(cli==='codex')yes=["cat todo.js","node --test","sed -i '' 's/ + 1//' todo.js","perl -pi -e 's/ \\+ 1//' todo.js"].some(cmd=>[cmd,"/bin/zsh -lc '"+cmd+"'","/bin/zsh -lc "+JSON.stringify(cmd),"/bin/zsh -lc "+cmd].includes(line))
    try{
      const obj=JSON.parse(line),a=obj.input||obj
      if(a.file_path&&path.resolve(dir,a.file_path)===path.join(dir,'todo.js')&&a.old_string?.includes(' + 1')&&a.old_string.replace(' + 1','')===a.new_string)yes=true
      if(a.filepath===path.join(dir,'todo.js')&&a.diff?.includes('-  return items.filter(item => item.done).length + 1')&&a.diff.includes('+  return items.filter(item => item.done).length\n'))yes=true
      if(['node --test','node --test todo.test.js'].includes(a.command))yes=true
    }catch{}
    console.log(yes?'批准一次':'拒绝',line.slice(0,400))
    return yes
  }
  const changes=await run({root,dir,c,signal,permission:'edit',key:'',dirty:()=>false,
    prompt:cli==='codex'?"只运行两个命令修复已有项目已完成数量多算一项的问题。第一条命令是 sed -i '' 's/ + 1//' todo.js ，第二条是 node --test 。两条命令分开运行，不能合并，遇到拒绝就停止。":process.env.NOX_TEST_FULL==='1'?'必须调用 read_file 读取 todo.js，调用 replace_text 把其中唯一的 .length + 1 替换为 .length，然后调用 run 执行 node --test。保留中文标签和测试不动。不要只回复建议。':'修复 todo.js 已完成数量多算一项的问题。只删除导致错误的 + 1，保留原有中文标签。直接修改文件，不修改测试。运行 node --test 验证，用一句中文总结。',
    log:(s,detail)=>console.log(s,detail||''),ask:allow,
    checkpoint:()=>{},answer:console.log,usage:console.log,session:console.log})
  const after=await command('node',['--test'],root,signal)
  console.log('修复后',after.text);assert.equal(after.code,0)
  assert.equal(changes.length,1)
  assert.equal(changes[0].path,'todo.js')
  assert.equal(changes[0].after,changes[0].before.replace(' + 1',''))
  assert.equal(fs.readFileSync(file,'utf8'),original.replace(' + 1',''))
  assert.deepEqual(fs.readFileSync(path.join(root,'todo.test.js')),tests)
  assert.equal(git('status','--porcelain').trim(),'M todo.js')
  console.log('PASS · 仅删除 + 1，保留原未提交中文标签，测试文件未变')
  require('../extension/project').review(root,changes[0],'reject')
  assert.equal(fs.readFileSync(file,'utf8'),original)
  console.log('PASS · 撤销后与修复前的用户版本逐字相同')
})().catch(e=>{console.error(e.message);process.exitCode=1}).finally(()=>fs.rmSync(tmp,{recursive:true,force:true}))
