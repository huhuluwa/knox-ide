'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const api=require('../extension/api'),profiles=require('../extension/profiles')
const device=require('../extension/openai-device')
const raw={kind:'api',provider:'GPT',endpoint:device.endpoint,protocol:'responses',modelId:'gpt-6.3-astra',persistent:true,limit:4096}
const cfg=api.config(raw)
const sig=()=>new AbortController().signal
const make=(c=cfg,signal=sig())=>({c,key:'',prompt:'test',signal,permission:'read',answer(){},usage(){},log(){}})
function mock(t,handler){
  const calls=[]
  t.mock.method(globalThis,'fetch',async(url,init)=>{
    const call={url,method:init.method,body:init.body&&JSON.parse(init.body)}
    calls.push(call)
    assert.equal(init.redirect,'error')
    assert.ok(url.startsWith(device.endpoint+'/'))
    const result=await handler(call,calls.length)
    return result instanceof Response?result:Response.json(result)
  })
  return calls
}
test('个人连接只在这台设备上创建一次，保持已选模型，禁用跨地址和跨连接复用',async()=>{
  let saved=true
  const calls=[]
  const local={...device,available:true,manage:async(action,key)=>{
    calls.push(action)
    if(action==='update'){assert.equal(key,'fixture');saved=true}
    if(action==='remove')saved=false
    return saved
  }}
  const state=new Map(),env={globalState:{get:(k,d)=>state.get(k)??d,update:(k,v)=>state.set(k,v)},secrets:{}}
  const initial={id:'local',kind:'local',onDemand:true}
  const p=profiles(env,initial,local)
  const c=await p.init()
  assert.equal(c.model,'gpt-6.3-astra');assert.equal(c.effort,'auto')
  assert.equal(c.rounds,6);assert.ok(!c.web&&!c.persistent)
  assert.equal(p.list().length,2)
  const props={...raw,editId:c.id,key:'fixture',modelId:'gpt-5.4-mini',persistent:false}
  for(const patch of [{endpoint:'https://example.org/v1'},{protocol:'chat'},{address:'full'},{editId:'',device:true}]){
    await assert.rejects(p.prepare({...props,...patch}))
  }
  const next=await p.prepare(props)
  await p.save(next.c,next.key)
  assert.equal((await p.resolve(c.id)).key,'')
  assert.ok(!JSON.stringify([...state]).includes('fixture'))
  const restarted=profiles(env,state.get('connection'),local)
  assert.equal((await restarted.init()).model,'gpt-5.4-mini')
  assert.equal(restarted.list().length,2)
  assert.deepEqual(calls,['has','update'])
  await p.remove(c.id)
  assert.equal(saved,false)
  await assert.rejects(p.resolve(c.id))
  assert.ok(p.list().some(x=>x.id==='local'))
})
test('官方强度与 Persistent 互斥，保留 token 上限，不能由旧连接伪造钥匙串标识',async()=>{
  const c=api.config({...raw,effort:'max',device:true})
  const b=api.payload(c,'help',[])
  assert.equal(c.device,undefined);assert.equal(c.effort,'auto')
  assert.equal(b.background,true);assert.equal(b.store,true)
  assert.deepEqual(b.reasoning,{experimental:{persistent:{deadline:'24h'}}})
  assert.deepEqual(b.tools,[{type:'clock'}])
  assert.equal(b.max_output_tokens,4096)
  const normal=api.config({...raw,persistent:false,effort:'max'})
  assert.deepEqual(api.payload(normal,'help',[]).reasoning,{effort:'max'})
  assert.equal(api.payload(normal,'help',[]).background,undefined)
  for(const props of [{protocol:'chat'},{endpoint:'https://example.test/v1'},{modelId:'gpt-5.4-mini'},{persistent:false,effort:'none'}])
    assert.throws(()=>api.config({...raw,...props}))
  await assert.rejects(api.models({...c,device:true,id:device.id,endpoint:'https://example.test/v1'},'',sig()),/地址/)
})
test('Persistent 短测仅发一条限额前台请求，以服务端返回的截止时间确认启用',async t=>{
  const deadline='2026-12-17T00:00:00Z'
  const calls=mock(t,(_,n)=>({model:cfg.model,status:'completed',reasoning:{effort:'disabled'},
    output:[{type:'reasoning_deadline',reason:'activated',deadline:n===1?deadline:'invalid'},{content:[{text:'OK'}]}]}))
  const first=await api.sample({...cfg,web:true},'',sig())
  assert.equal(calls.length,1)
  const b=calls[0].body
  assert.equal(b.model,cfg.model)
  assert.equal(b.background,false);assert.equal(b.store,false)
  assert.deepEqual(b.tools,[{type:'clock'}]);assert.equal(b.max_output_tokens,128)
  assert.deepEqual(b.reasoning,{experimental:{persistent:{deadline:'24h'}}})
  assert.deepEqual(b.input,[{role:'user',content:'OK'}])
  assert.equal(first.receipt.status,'match')
  assert.equal(first.receipt.deadline,deadline)
  assert.equal(first.receipt.returnedEffort,'persistent')
  const second=await api.sample(cfg,'',sig())
  assert.equal(second.receipt.status,'unknown')
  assert.equal(second.receipt.deadline,undefined)
  assert.equal(second.receipt.returnedEffort,'disabled')
  assert.equal(calls.length,2)
})
test('后台轮询只读进度，下轮引用上次回复，只带一次工具结果',async t=>{
  const deadline='2026-12-17T09:03:00+00:00'
  const calls=mock(t,(_,n)=>[
    {id:'resp_A',status:'queued'},
    {id:'resp_A',model:cfg.model,status:'completed',output:[{type:'reasoning_deadline',reason:'activated',deadline},{type:'function_call',name:'list_files',call_id:'one',arguments:'{}'}]},
    {id:'resp_B',model:cfg.model,status:'completed',output:[{content:[{text:'完成'}]}]}
  ][n-1])
  const actions=[],pending=[],receipts=[]
  let reply=''
  await api.agent({...make(),receipt:r=>receipts.push(r),answer:s=>{reply=s},pending:id=>pending.push(id),execute:name=>{actions.push(name);return 'demo.txt'}})
  assert.deepEqual(receipts.map(r=>[r.status,r.deadline]),[['match',deadline],['match',deadline]])
  assert.deepEqual(pending,['resp_A',undefined]);assert.deepEqual(actions,['list_files']);assert.equal(reply,'完成')
  assert.deepEqual(calls.map(c=>c.method),['POST','GET','POST'])
  assert.ok(calls[1].url.endsWith('/responses/resp_A'))
  const follow=calls[2].body
  assert.equal(follow.previous_response_id,'resp_A')
  assert.deepEqual(follow.input,[{type:'function_call_output',call_id:'one',output:'demo.txt'}])
  for(const k of ['instructions','tools','reasoning'])assert.deepEqual(follow[k],calls[0].body[k])
})
test('用户点击停止后等待服务器确认，失败时保留编号，重开时不重放任务',async t=>{
  const calls=mock(t,(req,n)=>n===2?Response.json({},{status:503}):
    {id:'resp_cancel',status:req.url.endsWith('/cancel')?'cancelled':'in_progress'})
  const ac=new AbortController(),events=[]
  let pending
  await assert.rejects(api.agent({...make(cfg,ac.signal),log:s=>events.push(s),pending:id=>{pending=id;ac.abort(new Error('停止'))}}),/停止/)
  assert.equal(pending,'resp_cancel')
  assert.match(events.join(''),/未确认/)
  assert.equal(await api.stopPending(cfg,'',pending),'cancelled')
  assert.deepEqual(calls.map(x=>x.method),['POST','POST','GET','POST'])
  assert.ok(calls[1].url.endsWith('/resp_cancel/cancel'))
  await assert.rejects(api.stopPending(cfg,'','resp_cancel/../fake'))
  await assert.rejects(api.stopPending({...cfg,endpoint:'https://example.org'},'',pending))
  assert.equal(calls.length,4)
})
test('有冲突或已中止时不启动任务，不完整的回复不执行本地操作',async t=>{
  const calls=mock(t,(_,n)=>n===1?{id:'resp_1',status:'incomplete',output:[{type:'function_call',name:'list_files'}]}:{id:'resp_1',status:'completed'})
  await assert.rejects(api.agent(make(cfg,AbortSignal.abort())))
  let changed=false
  await assert.rejects(api.agent({...make(),execute(){changed=true}}),/截断/)
  assert.equal(changed,false)
  assert.equal(await api.stopPending(cfg,'','resp_1'),'completed')
  assert.equal(calls.length,2)
})
test('低余额测试仅 GET 模型，额度不足只提示一次',async t=>{
  const calls=mock(t,(_,n)=>n===1?{data:[{id:cfg.model}]}:Response.json({error:{code:'insufficient_quota'}},{status:429}))
  assert.equal(await api.probe(cfg,'',sig(),()=>{}),true)
  assert.equal(calls.length,1);assert.equal(calls[0].method,'GET')
  await assert.rejects(api.agent(make()),/额度不足/)
  assert.equal(calls.length,2)
})
test('持续模式未收到截止时间时不把配置回显当成已生效，遇到过期不重复提交',async t=>{
  const calls=mock(t,(_,n)=>({id:'resp_end',model:cfg.model,
    reasoning:{experimental:{persistent:{deadline:'24h'}}},status:n===1?'completed':'incomplete',
    incomplete_details:n===2?{reason:'reasoning_deadline_exceeded'}:null,output:[{content:[{text:'OK'}]}]}))
  const r=await api.sample(cfg,'',sig())
  assert.equal(r.receipt.status,'unknown')
  await assert.rejects(api.agent(make()),/服务端截止时间/)
  assert.equal(calls.length,2)
})
