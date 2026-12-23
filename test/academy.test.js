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

test('学院有三个本地入口，正文、示例与拍摄许可说明一起打包',()=>{
  for(const id of ['knox.academy','knox.classic','knox.yunxiu']){
    assert.equal(pkg.contributes.commands.filter(c=>c.command===id).length,1)
  }
  const html=read('index.html').toString('utf8')
  assert.match(html,/<html[\s>]/i)
  assert.ok(html.length>40000)
  assert.match(read('classic.html').toString('utf8'),/焚天诀/)
  const game=gunzipSync(Buffer.concat([1,2].map(n=>readFileSync(path.resolve(__dirname,'../build/academy/yunxiu.html.gz.'+n)))))
  assert.equal(createHash('sha256').update(game).digest('hex'),'8c51138ce7ec164f97e21ac0076e668323b5530efdb234cb072542af228412ad')
  if(existsSync(path.join(pages,'game.html')))assert.deepEqual(game,read('game.html'))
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
