// Only the two reviewed, bundled examples are fixtures.
'use strict'
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {execFileSync:run}=require('node:child_process'),assert=require('node:assert/strict')
const {custom}=require('../extension/learn/studio/schema')
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nox-course-check-'))
const bundled=path.resolve(__dirname,'../../编程工具/rust/bin/rustc')
const rust=process.env.RUSTC||(fs.existsSync(bundled)?bundled:'rustc')
const expected={
  'JavaScript-商店库存':['小明小店','矿泉水 / 2','苹果总价值：50元','香蕉总价值：60元','苹果剩余：7 / 总收入：15元','苹果剩余：7 / 香蕉剩余：15 / 总收入：30元'],
  'Rust-小车里程计':['Hello, car!','Start / Driving / Stop','speed = 10.0 / speed = 20.0','distance = 50.0','distance = 3.0','max speed reached','total distance = 5.0','segment 1: 3.0 / segment 2: 5.0 / segment 3: 7.0 / total: 15.0']
}
try{
  for(const [name,answers] of Object.entries(expected)){
    const item=custom(require('../examples/制课示例/'+name+'.json'))
    const js=item.track==='JavaScript'
    const src=path.join(dir,js?'example.js':'example.rs')
    const exe=path.join(dir,process.platform==='win32'?'example.exe':'example')
    assert.equal(answers.length,item.chapters.length*2)
    for(const [i,x] of item.chapters.entries())for(const key of ['example','solution']){
      fs.writeFileSync(src,x[key])
      if(!js)run(rust,['--edition=2021','-Dwarnings',src,'-o',exe],{cwd:dir,timeout:20000})
      const output=run(js?process.execPath:exe,js?[src]:[],{cwd:dir,encoding:'utf8',timeout:3000}).trim().split(/\r?\n/).join(' / ')
      assert.equal(output,answers[i*2+Number(key==='solution')])
      console.log(item.track,i+1,key,output)
    }
  }
}finally{fs.rmSync(dir,{recursive:true,force:true})}
