'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {readFileSync,existsSync}=require('node:fs')
const path=require('node:path')
const {gunzipSync}=require('node:zlib')
const {createHash}=require('node:crypto')
const open=require('../extension/learn/academy')
const pkg=require('../extension/package.json')
const ext=path.resolve(__dirname,'../extension')
const pages=path.join(ext,'academy')
const read=file=>readFileSync(path.join(pages,file))

test('学院书架、原典与相机原始资源已打包',()=>{
  for(const id of ['knox.academy','knox.classic','knox.yunxiu']){
    assert.equal(pkg.contributes.commands.filter(c=>c.command===id).length,1)
  }
  const html=read('index.html').toString('utf8')
  assert.match(html,/<html[\s>]/i)
  assert.ok(html.length>40000)
  assert.match(read('classic.html').toString('utf8'),/焚天诀/)
  const game=gunzipSync(Buffer.concat([1,2].map(n=>readFileSync(path.resolve(__dirname,'../build/academy/yunxiu.html.gz.'+n)))))
  assert.equal(createHash('sha256').update(game).digest('hex'),'8c51138ce7ec164f97e21ac0076e668323b5530efdb234cb072542af228412ad')
  if(existsSync(path.join(pages,'game.html')))assert.match(read('game.html').toString('utf8'), /返回书架/)
})

test('只打开固定文件，网页消息不能指定路径或网址',async()=>{
  const seen=[]
  const v={
    Uri:{joinPath:(_,folder,name)=>({scheme:'file',fsPath:path.join(ext,folder,name)})},
    env:{openExternal:async uri=>{seen.push(uri.fsPath);return true}}
  }
  const context={extensionUri:ext}
  for(const key of ['web','book'])assert.ok(await open(v,context,key))
  for(const key of ['../index.html','constructor','https://example.org',null,['web']]){
    assert.equal(await open(v,context,key),false)
  }
  assert.deepEqual(seen,['index.html','classic.html'].map(x=>path.join(pages,x)))
  if(existsSync(path.join(pages,'game.html'))){
    assert.ok(await open(v,context,'game'))
    assert.equal(seen.at(-1),path.join(pages,'game.html'))
  }
})


test('分篇入口按学习次序排列，系统浏览器接收固定的本地文件',async()=>{
  const entries=JSON.parse(read('volumes.json'))
  assert.deepEqual(entries.map(([key])=>key),['java','python','html','css','js','c','rust','node','web','practice','weave','game'])
  const seen=[]
  const v={
    Uri:{joinPath:(_,folder,name)=>({scheme:'file',fsPath:path.join(ext,folder,name)})},
    env:{openExternal:async url=>{seen.push(url.fsPath);return true}}
  }
  assert.match(pkg.contributes.commands.find(x=>x.command==='knox.academy').title,/分篇书架/)
  assert.match(readFileSync(path.join(ext,'learn/learn.html'),'utf8'),/焚天诀 · 分篇书架/)
  assert.match(readFileSync(path.join(ext,'learn/studio/studio.js'),'utf8'),/Data\.volumes\.map/)
  for(const key of ['volume-../../x','volume-constructor','volume-#game','volume-java.html','volume-js?x=1'])
    assert.equal(await open(v,{extensionUri:ext},key),false)
  assert.deepEqual(seen,[])
  if(existsSync(path.join(pages,'game.html'))){
    for(const [id] of entries){
      const name='volume-'+id
      assert.ok(await open(v,{extensionUri:ext},name))
      assert.equal(seen.at(-1),path.join(pages,name+'.html'))
      assert.ok(read(name+'.html').toString('utf8').includes('url=index.html#'+id+'"'))
    }
    assert.match(read('classic.html').toString('utf8'),/返回分篇书架/)
    assert.match(read('Java-LICENSES.txt').toString('utf8'), /TeaVM/)
    assert.ok(read('java-compiler.js').length>20000000)
    assert.ok(read('rust-compiler.js').length>10000)
    assert.match(read('Rust/NOTICE.txt').toString('utf8'), /toolchain-rust/)
    for (const id of ['compiler','linker','sysroot']) assert.ok(read('Rust/'+id+'-0.js').length>1000000)
  }
})
