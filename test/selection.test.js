'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const api=require('../extension/api'),options=require('../extension/model-options')
const base={provider:'GPT',modelId:'gpt-6.3-astra',protocol:'responses',kind:'api',endpoint:'https://api.openai.com/v1/'}
const config=(props={})=>api.config({...base,...props})
const body=props=>JSON.parse(JSON.stringify(api.payload(config(props),'',[])))

test('同一个信源的菜单与请求都拒绝不支持的组合',()=>{
  assert.deepEqual(options.levels(config()),['low','medium','high','xhigh','max','persistent'])
  assert.deepEqual(options.levels(config({modelId:'gpt-5.4-mini'})),['none','low','medium','high','xhigh'])
  for(const change of [{effort:'ultra'},{effort:'none'},{modelId:'gpt-4o',effort:'high'},{modelId:'gpt-5.4-mini',effort:'max'},
    {protocol:'chat',persistent:true},{endpoint:'https://example.org/v1',persistent:true}])
    assert.throws(()=>config(change),/强度|Persistent/)
  assert.deepEqual(body({effort:'max'}).reasoning,{effort:'max'})
  assert.equal(body({protocol:'chat',limit:79}).max_completion_tokens,79)
  assert.equal(body({protocol:'chat',effort:'high'}).reasoning_effort,'high')
  assert.ok(!body({effort:'auto'}).reasoning)
})
test('官方 Chat 的连接测试只查询列表，默认不展示语音、绘图模型',async t=>{
  const ids=['gpt-image-1','gpt-4o-realtime-preview','gpt-6.3-astra','text-embedding-3-small']
  const call=t.mock.method(global,'fetch',async(url,options)=>{
    assert.equal(options.method,'GET');assert.equal(url,'https://api.openai.com/v1/models')
    return Response.json({data:ids.map(id=>({id}))})
  })
  const c=config({protocol:'chat'})
  assert.equal(await api.probe(c,'',new AbortController().signal,()=>{}),true)
  assert.equal(call.mock.calls.length,1)
  assert.deepEqual(options.conversation(c,ids),[base.modelId])
})
test('Strata 和 Messages 使用各自的参数与档位',()=>{
  const local={...require('../extension/strata').defaults,effort:'low'}
  assert.deepEqual(options.levels(config(local)),['none','low','high','xhigh'])
  assert.equal(body(local).reasoning_effort,'low')
  assert.equal(body(local).max_tokens,4096)
  assert.throws(()=>config({...local,effort:'medium'}),/强度/)
  const claude={protocol:'messages',modelId:'claude-opus-4-6',endpoint:'https://api.anthropic.com/v1'}
  assert.deepEqual(body({...claude,effort:'max'}).output_config,{effort:'max'})
  assert.ok(!body(claude).output_config)
  assert.throws(()=>config({...claude,effort:'xhigh'}),/强度/)
  assert.throws(()=>config({...claude,modelId:'claude-haiku-4-5',effort:'high'}),/强度/)
})
test('短测恰好一条，独立核对服务回传，忽略项目和搜索，限制输出',async t=>{
  const sent=[]
  const samples=[{model:'gpt-6.3-astra-2026-07-01',reasoning:{effort:'low'}},{},{model:'other',reasoning:{effort:'high'}}]
  t.mock.method(global,'fetch',async(url,opts)=>{
    sent.push(JSON.parse(opts.body))
    return Response.json({...samples.shift(),status:'completed',output:[{content:[{text:'OK'}]}],usage:{total_tokens:8}})
  })
  const c=config({web:true,effort:'low',limit:4096,rounds:8})
  for(const code of ['match','unknown','mismatch']){
    const {answer,receipt,usage}=await api.sample(c,'',new AbortController().signal)
    assert.equal(answer,'OK');assert.equal(usage,8)
    assert.equal(receipt.status,code);assert.equal(receipt.effort,'low')
    assert.equal(receipt.model,c.model)
  }
  assert.equal(sent.length,3)
  for(const b of sent){
    assert.equal(b.max_output_tokens,128);assert.equal(b.store,false)
    assert.equal(b.input.length,1);assert.equal(b.tools,undefined)
    assert.equal(b.model,c.model);assert.deepEqual(b.reasoning,{effort:'low'})
  }
})
test('额度不足、模型拒绝时不重试或降档',async t=>{
  const fetch=t.mock.method(global,'fetch',async()=>Response.json({error:{code:'insufficient_quota'}},{status:429}))
  await assert.rejects(api.sample(config({effort:'low'}),'',new AbortController().signal),/额度不足/)
  assert.equal(fetch.mock.calls.length,1)
})
test('短测遇到截断保留请求和回执，只有本机 Strata 可以超过 128',async t=>{
  const fetch=t.mock.method(global,'fetch',async()=>Response.json({model:base.modelId,status:'incomplete',usage:{total_tokens:151}}))
  const result=await api.sample(config({effort:'high'}),'',new AbortController().signal)
  assert.equal(result.truncated,true);assert.equal(result.usage,151)
  assert.equal(result.receipt.status,'unknown')
  assert.equal(result.receipt.returnedModel,base.modelId)
  assert.equal(options.sampleLimit(config(require('../extension/strata').defaults)),1024)
  assert.equal(options.sampleLimit(config({limit:32})),32)
  assert.equal(fetch.mock.calls.length,1)
})
test('自定义网关收到的档位直接来自请求，回执不采用用户输入冒充服务返回',async t=>{
  const c=config({endpoint:'https://example.org/v1',protocol:'chat',modelId:'custom',effort:'medium'})
  t.mock.method(global,'fetch',async(url,opts)=>{
    const b=JSON.parse(opts.body)
    assert.equal(b.reasoning_effort,'medium')
    return Response.json({model:'custom',choices:[{message:{content:'OK'}}]})
  })
  let check
  await api.agent({c,key:'',prompt:'hi',permission:'read',signal:new AbortController().signal,answer(){},log(){},receipt:r=>check=r})
  assert.equal(check.field,'reasoning_effort');assert.equal(check.status,'unknown')
  assert.equal(check.returnedModel,'custom');assert.equal(check.returnedEffort,'')
})

