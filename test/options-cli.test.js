'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {check}=require('../extension/discovery')
const {agent,acpModels,toolSelection}=require('../extension/cli')
const unix={skip:process.platform==='win32'}
function fixture(t,kind,script){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'knox-cli-'))
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
  const bin=path.join(dir,kind)
  fs.writeFileSync(bin,'#!/usr/bin/env node\n'+script,{mode:0o700})
  return {dir,bin}
}
function context(c,dir){
  const log={answers:[]}
  return {dir,c,prompt:'OK',permission:'edit',signal:AbortSignal.timeout(6000),
    log(){},usage(){},session(){},answer:s=>log.answers.push(s),receipt:r=>log.receipt=r,result:log}
}
test('Codex 先核对会话，拒绝静默换模型或换档，完成时辨别服务改道',unix,async t=>{
  const {dir,bin}=fixture(t,'codex',String.raw`
    const fs=require('node:fs')
    const model='gpt-6.3-astra',effort='ultra',thread={id:'session',model,reasoningEffort:effort}
    const mode=fs.readFileSync('case','utf8')
    require('node:readline').createInterface({input:process.stdin}).on('line',line=>{
      const {id,method,params}=JSON.parse(line)
      const reply=result=>console.log(JSON.stringify({id,result}))
      const notify=(method,extra)=>console.log(JSON.stringify({method,params:{threadId:thread.id,turnId:'turn',...extra}}))
      if(method==='initialize')return reply({})
      if(method==='model/list')return reply({data:[{model,supportedReasoningEfforts:[{reasoningEffort:effort}]}]})
      if(method==='thread/start'){
        fs.writeFileSync('params',JSON.stringify(params))
        return reply({thread,model:mode==='model'?'other':model,reasoningEffort:mode==='effort'?'xhigh':effort})
      }
      if(method==='turn/start'){
        fs.appendFileSync('sent',params.model+' '+params.effort+'\n')
        const turn={id:'turn',status:'completed'}
        reply({turn})
        if(mode==='child'){
          const other={threadId:'child',turnId:'side',turn:{id:'side',status:'completed'}}
          notify('turn/started',other)
          notify('item/completed',{...other,item:{type:'agentMessage',text:'子任务'}})
          notify('turn/completed',other)
          return setTimeout(()=>{
            notify('item/completed',{item:{type:'agentMessage',text:'主任务'}})
            notify('turn/completed',{turn})
          },60)
        }
        notify('model/rerouted',{fromModel:model,toModel:'other',turnId:mode==='reroute'?'turn':'old'})
        notify('turn/completed',{turn})
      }
      if(method==='thread/read')return reply({thread})
    })`)
  const c={kind:'cli',tool:'codex',name:'Codex CLI',path:bin,source:'Codex CLI',model:'gpt-6.3-astra',effort:'ultra'}
  for(const mode of ['model','effort','reroute','normal','child']){
    fs.writeFileSync(path.join(dir,'case'),mode)
    const ctx=context(c,dir)
    if(mode==='model'||mode==='effort'){
      await assert.rejects(agent(ctx),/未发送任务/)
      assert.equal(fs.existsSync(path.join(dir,'sent')),false)
    }else{
      await agent(ctx)
      const r=ctx.result.receipt
      assert.equal(r.status,mode==='reroute'?'mismatch':'match')
      assert.equal(r.routedModel,mode==='reroute'?'other':undefined)
      if(mode==='child')assert.deepEqual(ctx.result.answers,['主任务'])
    }
    const start=JSON.parse(fs.readFileSync(path.join(dir,'params')))
    assert.equal(start.allowProviderModelFallback,false)
    assert.equal(start.config.model_reasoning_effort,'ultra')
  }
  assert.equal(fs.readFileSync(path.join(dir,'sent'),'utf8'),'gpt-6.3-astra ultra\n'.repeat(3))
})
test('Claude Code 从帮助读取可用强度，模型和强度进入进程参数，未回报的强度不补写',unix,async t=>{
  const {dir,bin}=fixture(t,'claude',String.raw`
    const argv=process.argv.slice(2)
    if(argv[0]==='--version')console.log('Claude Code 2.1.347')
    else if(argv[0]==='--help')console.log('stream-json\n  --effort <level>   Effort level for the current session\n                     (low, medium, high, xhigh, max)')
    else if(argv[0]==='auth')console.log('Logged in')
    else {
      require('node:fs').writeFileSync('args.json',JSON.stringify(argv))
      process.stdin.once('data',()=>{
        console.log(JSON.stringify({type:'system',subtype:'init',model:argv[argv.indexOf('--model')+1],session_id:'id'}))
        console.log(JSON.stringify({type:'result',subtype:'success',result:'OK'}))
      })
    }`)
  const c=await check({kind:'claude',path:bin},'')
  assert.deepEqual(c.cliEfforts,['low','medium','high','xhigh','max'])
  assert.throws(()=>toolSelection(c,'claude-opus-4-6','xhigh'),/强度/)
  assert.throws(()=>toolSelection(c,'opus','unavailable'),/强度/)
  const ctx=context(toolSelection(c,'claude-opus-4-6','max'),dir)
  await agent(ctx)
  const args=JSON.parse(fs.readFileSync(path.join(dir,'args.json')))
  assert.equal(args[args.indexOf('--model')+1],'claude-opus-4-6')
  assert.equal(args[args.indexOf('--effort')+1],'max')
  assert.equal(ctx.result.receipt.status,'unknown');assert.equal(ctx.result.receipt.returnedEffort,'')
})
test('ACP 从会话读取选项，工具二次确认后才发出唯一提示，拒绝降档',unix,async t=>{
  const {dir,bin}=fixture(t,'opencode',String.raw`
    const fs=require('node:fs')
    let m='a',eff='low'
    const opt=()=>({configOptions:[
      {id:'m',category:'model',type:'select',currentValue:m,options:[{group:'local',options:[{name:'One',value:'a'},{name:'Two',value:'b'}]}]},
      {id:'t',category:'thought_level',type:'select',currentValue:eff,options:[{value:'low'},{value:'high'}]}]})
    const read=require('node:readline').createInterface({input:process.stdin})
    read.on('line',line=>{
      const {id,method,params}=JSON.parse(line)
      const send=result=>console.log(JSON.stringify({jsonrpc:'2.0',id,result}))
      if(method==='initialize')return send({protocolVersion:1})
      if(method==='session/new')return send({sessionId:'session',...opt()})
      if(method==='session/set_config_option'){
        if(params.configId==='m')m=params.value
        if(params.configId==='t'&&!fs.existsSync('refuse'))eff=params.value
        return send(opt())
      }
      if(method==='session/prompt'){
        fs.appendFileSync('sent',m+' '+eff+'\n')
        send({stopReason:'end_turn'})
      }
    })`)
  const base={tool:'opencode',name:'OpenCode',kind:'cli',path:bin,source:'OpenCode / CLI 默认 / 试验'}
  const acp=await acpModels(base,AbortSignal.timeout(6500))
  assert.deepEqual(acp.models.choices.map(x=>x.value),['a','b'])
  assert.throws(()=>toolSelection(base,'unknown','high',acp),/列表/)
  const c=toolSelection(base,'b','high',acp),ctx=context(c,dir)
  await agent(ctx)
  assert.equal(ctx.result.receipt.status,'match')
  assert.equal(ctx.result.receipt.returnedEffort,'high')
  fs.writeFileSync(path.join(dir,'refuse'),'1')
  await assert.rejects(agent(context(c,dir)),/没有确认/)
  assert.equal(fs.readFileSync(path.join(dir,'sent'),'utf8'),'b high\n')
})

