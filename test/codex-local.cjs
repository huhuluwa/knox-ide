'use strict'
// Integration with a real Codex app server and an isolated loopback Responses fixture.
// Run in its own Node process. No customer configuration, authorization or paid provider.
const http=require('node:http'),os=require('node:os'),path=require('node:path'),fs=require('node:fs')
const assert=require('node:assert/strict')
const {agent,codexModels,codexSelection}=require('../extension/cli')
async function fixture(binary){
  assert.ok(path.isAbsolute(binary)&&fs.statSync(binary).isFile())
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'砺石 codex-'))
  const env={PATH:path.dirname(binary)+path.delimiter+process.env.PATH,HOME:tmp,CODEX_HOME:tmp+'/.codex',TMPDIR:tmp,LANG:'en_US.UTF-8'}
  const dir=tmp+'/project'
  fs.mkdirSync(env.CODEX_HOME)
  fs.mkdirSync(dir)
  const requests=[]
  const server=http.createServer(async(req,res)=>{
    if(req.method!=='POST'||!req.url.endsWith('/responses')){res.writeHead(404);return res.end()}
    const parts=[]
    for await(const part of req)parts.push(part)
    let data=Buffer.concat(parts)
    if(req.headers['content-encoding']==='zstd')data=require('node:zlib').zstdDecompressSync(data)
    const {model,reasoning,input}=JSON.parse(data)
    // On resume the prompt contains the old mode as well as its replacement.
    // Inspect only the newest mode instructions and retain booleans, not prompts.
    const context=input.filter(x=>x.role==='developer').flatMap(x=>x.content||[]).map(x=>x.text).join('\n')
    const latest=tag=>[...context.matchAll(new RegExp('<'+tag+'>([\\s\\S]*?)</'+tag+'>','g'))].at(-1)?.[1]||''
    const proactive=/^\s*Proactive\b/i.test(latest('multi_agent_mode'))
    const persistent=latest('persistent_mode').includes('update_up_next')
    const n=requests.push({model,reasoning,proactive,persistent})
    const response={id:'resp_local_'+n,object:'response',model,status:'in_progress'}
    const item={type:'message',id:'msg_local_'+n,role:'assistant',status:'completed',content:[{type:'output_text',text:'本机测试完成 '+n,annotations:[]}]}
    res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache'})
    let seq=0
    const push=(type,more)=>res.write('event: '+type+'\ndata: '+JSON.stringify({type,sequence_number:seq++,...more})+'\n\n')
    push('response.created',{response})
    push('response.output_item.added',{output_index:0,item:{...item,content:[],status:'in_progress'}})
    push('response.output_text.delta',{output_index:0,item_id:item.id,content_index:0,delta:item.content[0].text})
    push('response.output_item.done',{output_index:0,item})
    push('response.completed',{response:{...response,status:'completed',output:[item],usage:{input_tokens:22,output_tokens:8,total_tokens:30}}})
    res.end()
  })
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  const url='http://127.0.0.1:'+server.address().port+'/v1'
  fs.writeFileSync(env.CODEX_HOME+'/config.toml',`model = "gpt-6.3-astra"
model_provider = "knoxlocal"
[model_providers.knoxlocal]
name = "Knox local test"
base_url = "${url}"
wire_api = "responses"
request_max_retries = 0
stream_max_retries = 0
`)
  function close(){server.close();server.closeAllConnections();fs.rmSync(tmp,{recursive:true,force:true})}
  return {requests,dir,env,tmp,close}
}
// Read back the persisted Codex settings separately. Wire-level reasoning sent
// by the CLI can differ from the client-facing option (e.g. Ultra).
async function settings(binary,env,dir,threadId){
  const child=require('node:child_process').spawn(binary,['app-server','--listen','stdio://'],{env,cwd:dir,stdio:['pipe','pipe','ignore']})
  const io=require('node:readline').createInterface({input:child.stdout})
  const stop=setTimeout(()=>child.kill(),8000)
  const send=(method,params,id)=>child.stdin.write(JSON.stringify({jsonrpc:'2.0',method,params,id})+'\n')
  try{
    send('initialize',{clientInfo:{name:'knox',version:require('../extension/package.json').version},capabilities:{}},1)
    for await(const line of io){
      const m=JSON.parse(line)
      if(m.error)throw Error(m.error.message)
      if(m.id===1){send('initialized');send('thread/read',{threadId,includeTurns:false},2)}
      if(m.id===2){
        const {model,reasoningEffort}=m.result.thread
        return {model,reasoningEffort}
      }
    }
    throw Error('未读到会话设置')
  }finally{clearTimeout(stop);io.close();child.stdin.end();child.kill()}
}
module.exports={fixture,settings}
async function main(binary){
  const {requests,dir,env,close}=await fixture(binary)
  try{
    for(const k of Object.keys(process.env))delete process.env[k]
    Object.assign(process.env,env)
    const base={kind:'cli',tool:'codex',name:'Codex CLI',path:binary,source:'Codex CLI / 测试'}
    const rows=await codexModels(base,new AbortController().signal)
    assert.equal(requests.length,0)
    const model='gpt-6.3-astra',other=rows.find(x=>x.model!==model&&x.efforts.includes('max')&&!x.efforts.includes('persistent'))
    assert.ok(other)
    assert.throws(()=>codexSelection(base,rows,other.model,'persistent'),/未提供/)
    console.log('model/list 只读正常 ·',model,rows.find(r=>r.model===model)?.efforts.join(' / '))
    let resume
    for(const [id,level] of [[model,'xhigh'],[model,'ultra'],[model,'persistent'],[model,'max'],[other.model,'max']]){
      const c=codexSelection(base,rows,id,level)
      const before=requests.length
      let next,answer,receipt
      await agent({signal:AbortSignal.timeout(17000),dir,c,resume,prompt:'只回复 1。',permission:'read',
        log:console.log,answer:t=>answer=t,usage(){},ask:async()=>false,session:s=>{next=s},receipt:r=>receipt=r})
      assert.ok(next)
      if(resume)assert.equal(next,resume)
      resume=next
      assert.match(answer,/本机测试完成/)
      assert.equal(requests.length,before+1)
      const r=requests.at(-1)
      assert.equal(r.model,id)
      const actual=await settings(binary,env,dir,next)
      console.log('会话回读',actual,'· 本机响应端收到',r.reasoning?.effort,'· 主动协作',r.proactive,'· 持续模式',r.persistent)
      assert.equal(r.proactive,level==='ultra')
      assert.equal(r.persistent,level==='persistent')
      if(!r.proactive&&!r.persistent)assert.equal(r.reasoning.effort,level)
      assert.deepEqual(actual,{model:id,reasoningEffort:level})
      assert.equal(receipt.returnedModel,id);assert.equal(receipt.returnedEffort,level)
      assert.equal(receipt.status,'match')
    }
    console.log('PASS · XHigh → Ultra → Persistent → Max → 切换模型，续接时原模式已退出，无重复发送')
  }finally{close()}
}
if(require.main===module)main(process.argv[2]).catch(e=>{console.error(e.message);process.exitCode=1})
