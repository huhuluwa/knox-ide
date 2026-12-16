const {test}=require('node:test')
const assert=require('node:assert/strict')
const http=require('node:http')
const api=require('../extension/api')
const key='sk-test-only-not-a-key'
const config={kind:'api',protocol:'chat',modelId:'demo',endpoint:'https://example.test/v1'}
test('T06 基础和完整地址，私密参数与远程明文被拒绝',()=>{
  for(const endpoint of ['https://example.test','https://example.test/v1/','https://example.test/v1/chat/completions']){
    assert.equal(api.endpoint({...config,endpoint}).url,'https://example.test/v1/chat/completions')
  }
  assert.equal(api.endpoint({...config,address:'full',endpoint:'https://example.test/custom'}).url,'https://example.test/custom')
  for(const endpoint of ['http://example.test','https://a:b@example.test','https://example.test?key=x','ftp://localhost'])assert.throws(()=>api.endpoint({...config,endpoint}))
  assert.throws(()=>api.endpoint({...config,kind:'local'}))
  assert.equal(JSON.stringify(api.config({...config,key})).includes(key),false)
})
async function service(t,handler){
  const server=http.createServer(handler)
  await new Promise(res=>server.listen(0,'127.0.0.1',res))
  t.after(()=>{server.close();server.closeAllConnections()})
  return api.config({...config,endpoint:'http://127.0.0.1:'+server.address().port+'/v1'})
}
test('T07 模拟 401、403、404、429、密钥脱敏、无自动重试',async t=>{
  let status,detail,requests=0
  const c=await service(t,(_,res)=>{requests++;res.writeHead(status,{'Retry-After':'17'});res.end(detail+' '+key)})
  for(const [code,d,expected] of [[401,'bad','鉴权'],[403,'forbidden','拒绝访问'],[404,'not found','路径'],[404,'model not found','模型 ID'],[429,'rate','17']]){
    status=code;detail=d
    await assert.rejects(api.models(c,key,new AbortController().signal),e=>e.message.includes(expected)&&!e.message.includes(key))
  }
  assert.equal(requests,5)
})
test('T07 模拟没有列表、聊天可用、无流式与工具能力',async t=>{
  const c=await service(t,(req,res)=>{
    if(req.method==='GET')return res.end('{}')
    res.end(JSON.stringify({choices:[{message:{content:'OK'}}]}))
  })
  const log=[],signal=new AbortController().signal
  await assert.rejects(api.models(c,key,signal),/手动填写/)
  assert.equal(await api.probe(c,key,signal,x=>log.push(x)),false)
  assert.match(log.join(' '),/普通回复通过.*流式返回失败.*文件工具未通过/)
})
test('T07 模拟超时、中止',async t=>{
  const c=await service(t,()=>{})
  c.timeout=0.06
  await assert.rejects(api.models(c,key,new AbortController().signal),/模型列表.*超时.*未发送生成请求/)
  await assert.rejects(api.models(c,key,AbortSignal.abort(new Error('停止'))),/停止/)
})
test('T12 模拟重复工具调用，第二次写入被阻止',async t=>{
  const c=await service(t,(_,res)=>res.end(JSON.stringify({choices:[{message:{tool_calls:[{id:'1',function:{name:'write_file',arguments:'{}'}}]}}]})))
  let actions=0
  await assert.rejects(api.agent({c,key,prompt:'demo',signal:new AbortController().signal,log(){},execute(){actions++;return 'ok'}}),/重复/)
  assert.equal(actions,1)
})
