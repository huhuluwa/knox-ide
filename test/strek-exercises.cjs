'use strict'
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),os=require('node:os'),cp=require('node:child_process')
const {builtins}=require('../extension/learn/studio/catalog')
const {source}=require('../extension/learn/studio/files')
const {run,compiler}=require('../extension/learn/run')
const c=builtins.find(c=>c.id==='strek')
const base=path.resolve(__dirname,'../..')
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'strek-course-'))
const runCmd=(cmd,args)=>cp.execFileSync(cmd,args,{encoding:'utf8',cwd:dir,timeout:40000})
async function verify(){
  const tool=compiler('rust',base),files=source(c)
  const binary=process.platform==='win32'?'sample.exe':'sample'
  let checks=0,examples=0
  assert.equal(c.chapters.length,22)
  for(const [index,x] of c.chapters.entries()){
    const name=String(index+1).padStart(2,'0')+'.rs'
    const solution=files['参考/'+name]
    const real=files['Strek/upstream/'+x.file].toString().split('\n').slice(x.first-1,x.last).join('\n')
    assert.equal(x.snippet,real)
    assert.ok(real.trim())
    assert.ok(x.origin.endsWith(c.commit+'/'+x.file+'#L'+x.first+'-L'+x.last))
    assert.equal(solution.trim(),x.solution)
    const sample=await run('rust',x,solution,undefined,base)
    assert.ok(sample.passed,x.title+'\n'+sample.summary)
    checks+=x.tests.length
    const before=await run('rust',x,files['练习/'+name],undefined,base)
    assert.ok(!before.passed,'起始代码不应通过 '+x.title)
    fs.writeFileSync(path.join(dir,'sample.rs'),files['示例/'+name])
    runCmd(tool,['--edition=2021','-Dwarnings','sample.rs','-o',binary])
    runCmd(path.join(dir,binary),[])
    examples++
    console.log(name,x.title,x.tests.length)
  }
  assert.equal(checks,84)
  const original=Object.keys(files).filter(f=>f.startsWith('Strek/upstream/'))
  assert.equal(original.length,147)
  console.log('PASS · 147 份上游文件，22 处原码，'+examples+' 个可运行示例，'+checks+' 组参考解检查，起始代码全部待完成')
}
verify().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>fs.rmSync(dir,{recursive:true,force:true}))
