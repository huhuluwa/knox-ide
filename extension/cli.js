'use strict'
const {spawn,fork}=require('node:child_process')
const readline=require('node:readline')
const {invocation}=require('./discovery')
const {terminate}=require('./runner')
const {redact,receipt}=require('./api')
const {levels}=require('./model-options')

// Claude 在审批时收到 EOF 会继续请求模型。宿主意外断开时，先结束本轮独立进程组。
if(require.main===module&&process.send){
  delete process.env.ELECTRON_RUN_AS_NODE
  const lost=()=>process.kill(-process.pid,'SIGKILL')
  process.once('disconnect',lost)
  const child=spawn(process.argv[2],process.argv.slice(3),{stdio:['pipe','inherit','inherit']})
  child.once('error',e=>{console.error(e.message);process.exit(1)})
  child.stdin.on('error',lost)
  process.stdin.on('error',lost).pipe(child.stdin,{end:false})
  process.once('message',()=>child.stdin.end())
  child.once('exit',code=>process.exit(code??1))
}

// Only the chosen CLI can advertise presets. Preserve custom provider model IDs.
function codexSelection(c,rows,model='',effort=''){
  if(c.kind!=='cli'||c.tool!=='codex'||typeof model!=='string'||typeof effort!=='string'||
    !/^[\w.:/+@-]{0,160}$/.test(model)||redact(model)!==model)throw Error('请检查 Codex 模型 ID。')
  const entry=rows.find(x=>x.model===model)
  if(effort&&!entry?.efforts.includes(effort))throw Error('当前 Codex CLI 未提供这个模型与强度组合。请重新选择。')
  const status=c.source.split(' / ').at(-1)
  return {...c,model,effort,source:[c.name,model||'CLI 默认',effort&&effort[0].toUpperCase()+effort.slice(1),status].filter(Boolean).join(' / ')}
}
async function codexModels(c,signal){
  let result
  const timeout=AbortSignal.timeout(12000)
  await agent({c,signal:AbortSignal.any([signal,timeout]),dir:require('node:os').tmpdir(),log(){},
    listModels:rows=>{result=rows}})
  return result
}

// Only use model/thought selectors explicitly offered by an ACP agent.
const isAcp=c=>['qwen','opencode','gemini'].includes(c.tool)
function acpOptions(result){
  const parse=category=>{
    const o=result.configOptions?.find(x=>x.type==='select'&&x.category===category)
    const choices=(o?.options||[]).flatMap(x=>x.options||[x]).filter(x=>typeof x.value==='string'&&
      x.value.length<=200&&x.value&&!/[\r\n\0]/.test(x.value)&&redact(x.value)===x.value)
    return {id:o?.id,current:o?.currentValue,choices:choices.map(x=>({value:x.value,name:redact(x.name||x.value).slice(0,160)}))}
  }
  return {models:parse('model'),efforts:parse('thought_level')}
}
async function acpModels(c,signal){
  const fs=require('node:fs'),dir=fs.mkdtempSync(require('node:path').join(require('node:os').tmpdir(),'knox-models-'))
  try{
    let result
    await agent({c,signal:AbortSignal.any([signal,AbortSignal.timeout(15000)]),dir,log(){},ask:async()=>false,listAcp:x=>{result=x}})
    return result
  }finally{fs.rmSync(dir,{recursive:true,force:true})}
}
function toolSelection(c,model,effort,acp){
  const row=acp?.models.choices.find(x=>x.value===model)
  const typed=['qwen','claude'].includes(c.tool)&&typeof model==='string'&&/^[\w.:/+@-]{1,160}$/.test(model)&&redact(model)===model
  if(c.kind!=='cli'||(!isAcp(c)&&c.tool!=='claude')||typeof model!=='string'||model&&!row&&!typed)
    throw Error('请从工具提供的列表选择模型。')
  if(effort&&!(isAcp(c)?acp?.efforts.choices.some(x=>x.value===effort):levels({...c,model}).includes(effort)))
    throw Error('工具未提供该强度，请重新选择。')
  const title=row?.name||model
  return {...c,model,modelLabel:title,acpModel:!!row,effort,source:[c.name,title||'CLI 默认',effort,c.source.split(' / ').at(-1)].filter(Boolean).join(' / ')}
}

// Each task owns one child. Protocol notifications never trigger a second prompt.
async function agent(ctx,checkpoint){
  const {c,signal,dir,log,ask,prompt,permission}=ctx
  const read=permission==='read'
  // CLI 通知并行到达。按完成顺序保存差异，下次审批与最终写回需等存档结束。
  let saving=Promise.resolve()
  function changed(){
    if(!read&&checkpoint)saving=saving.then(()=>checkpoint())
    return saving
  }
  const args={
    codex:['app-server','--listen','stdio://'],
    qwen:['--acp','--approval-mode',read?'plan':'default',...(c.model&&!c.acpModel?['--model',c.model]:[])],
    gemini:['--acp'],opencode:['acp'],
    claude:['-p','--verbose','--output-format','stream-json','--input-format','stream-json','--permission-prompt-tool','stdio','--strict-mcp-config','--tools',read?'Read,Glob,Grep':'Read,Glob,Grep,Edit,Write,Bash',...(c.model?['--model',c.model]:[]),...(c.effort?['--effort',c.effort]:[])]
  }[c.tool]
  if(!args)throw Error('无兼容适配器。')
  if((c.tool==='opencode'||c.tool==='gemini')&&(read||c.model&&!c.acpModel))throw Error('此 ACP 工具请使用项目修改模式，并从可选列表选择模型。')
  if(c.tool==='claude'&&c.effort&&!levels(c).includes(c.effort))throw Error('Claude Code 不支持此强度，请重新检测。')
  signal.throwIfAborted()
  const [bin,argv]=invocation(c.path,args)
  const proc=c.tool==='claude'&&process.platform==='darwin'
    ?fork(__filename,[bin,...argv],{cwd:dir,detached:true,silent:true,execArgv:[],env:{...process.env,ELECTRON_RUN_AS_NODE:'1'}})
    :spawn(bin,argv,{cwd:dir,windowsHide:true,windowsVerbatimArguments:bin!==c.path,detached:process.platform!=='win32'})
  let count=0,session,turn,routedModel,reply='',error='',failure='',complete=false,watchdog,killer,force,verifyId,verifyTimer
  const pending=new Map()
  const io=readline.createInterface({input:proc.stdout,crlfDelay:Infinity})
  const send=msg=>{if(proc.stdin.writable)proc.stdin.write(JSON.stringify(msg)+'\n')}
  const rpc=(method,params,callback)=>{
    const id=++count
    if(callback)pending.set(id,callback)
    send({jsonrpc:'2.0',id,method,params})
    return id
  }
  const result=(id,value)=>send({jsonrpc:'2.0',id,result:value})
  const fail=(id,message)=>send({jsonrpc:'2.0',id,error:{code:-32601,message}})
  const exit=(reason='')=>{
    if(reason&&!failure)failure=reason
    if(killer)return
    clearTimeout(watchdog)
    if(complete&&proc.connected)proc.send('done',err=>{if(err)terminate(proc)})
    proc.stdin.end()
    killer=setTimeout(()=>terminate(proc),500)
    force=setTimeout(()=>terminate(proc,true),2300)
  }
  const finish=()=>{complete=true;exit()}
  function reset(){
    clearTimeout(watchdog)
    watchdog=setTimeout(()=>{
      if(c.tool==='codex'&&c.effort==='persistent'&&turn){
        // Long turns may go quiet. Check liveness without submitting more input.
        watchdog=setTimeout(()=>exit('Codex 未响应状态检查，已失联。'),30000)
        return rpc('thread/read',{threadId:session,includeTurns:false},r=>{
          if(r.thread?.id!==session||['idle','notLoaded'].includes(r.thread.status?.type))
            exit('Codex 会话已停止，未收到完成事件。请核对进度。')
        })
      }
      exit('长时间没有收到工具事件，已失联。请核对进度后继续。')
    },180000)
  }
  function abort(){
    if(session&&turn&&c.tool==='codex')rpc('turn/interrupt',{threadId:session,turnId:turn})
    else if(c.tool==='claude')send({type:'control_request',request_id:'stop',request:{subtype:'interrupt'}})
    else if(session&&c.tool!=='codex')send({jsonrpc:'2.0',method:'session/cancel',params:{sessionId:session}})
    exit('已请求停止')
  }
  signal.addEventListener('abort',abort,{once:true})
  const ended=new Promise(resolve=>{
    proc.on('close',(code,sig)=>resolve({code,sig}))
    proc.on('error',e=>{failure=e.message;resolve({code:null})})
  })
  proc.stdin.on('error',e=>{if(!complete&&!failure)error=e.message})
  proc.stderr.setEncoding('utf8').on('data',s=>error=(error+s).slice(-1400))
  const summary=value=>redact(typeof value==='string'?value:JSON.stringify(value)).slice(0,6000)
  const permit=async text=>{
    await saving
    if(read||signal.aborted||killer)return false
    clearTimeout(watchdog)
    const yes=await ask(c.name+' 请求执行操作，可能影响副本以外的文件或网络。\n'+summary(text))
    if(!killer)reset()
    return yes
  }
  function readModels(done){
    const models=new Map(),seen=new Set()
    const page=cursor=>rpc('model/list',{limit:100,includeHidden:false,cursor},r=>{
      for(const x of r.data){
        if(x.hidden||typeof x.model!=='string'||!/^[\w.:/+@-]{1,160}$/.test(x.model)||redact(x.model)!==x.model)continue
        const efforts=[...new Set((x.supportedReasoningEfforts||[]).map(v=>v.reasoningEffort).filter(v=>typeof v==='string'&&/^[a-z0-9_-]{1,32}$/.test(v)))]
        models.set(x.model,{model:x.model,name:String(x.displayName||x.model).slice(0,120),efforts,
          defaultEffort:efforts.includes(x.defaultReasoningEffort)?x.defaultReasoningEffort:'',isDefault:!!x.isDefault})
      }
      if(!r.nextCursor)return done([...models.values()])
      if(seen.has(r.nextCursor)||seen.size>=50)return exit('Codex 模型列表分页异常。')
      seen.add(r.nextCursor)
      page(r.nextCursor)
    })
    page(null)
  }
  function codexStart(){
    rpc('initialize',{clientInfo:{name:'knox',title:'砺石',version:require('./package.json').version},capabilities:{}},()=>{
      send({method:'initialized'})
      if(ctx.checkAuth)return rpc('account/read',{refreshToken:false},r=>{
        ctx.checkAuth(r.requiresOpenaiAuth)
        finish()
      })
      if(ctx.listModels)return readModels(rows=>{ctx.listModels(rows);finish()})
      if(c.effort)return readModels(rows=>{
        codexSelection(c,rows,c.model,c.effort)
        begin()
      })
      begin()
    })
    function begin(){
      const params={cwd:dir,approvalPolicy:'untrusted',sandbox:read?'read-only':'workspace-write',
        ...(ctx.ephemeral&&!ctx.resume&&{ephemeral:true}),
        ...(c.model&&!ctx.resume&&{allowProviderModelFallback:false}),
        ...(c.effort&&{config:{model_reasoning_effort:c.effort}}),
        model:c.model||null,developerInstructions:'只处理当前副本中的任务，请用中文简要报告真实结果。不得访问其他项目和网络。'}
      const startTurn=r=>{
        if(ctx.resume&&r.thread.id!==ctx.resume)return exit('原会话不匹配，未发送任务。')
        if(ctx.ephemeral&&(!r.thread.ephemeral||r.modelProvider!=='openai'))return exit('无法确认临时 OpenAI 会话，未发送任务。')
        // Confirm explicit choices before sending the prompt, including when resuming.
        if(c.model&&r.model!==c.model||c.effort&&r.reasoningEffort!==c.effort)
          return exit('Codex 未确认所选模型或强度，未发送任务。请刷新模型列表或检查 CLI 版本。')
        session=r.thread.id
        const model=r.model
        ctx.session(session,model)
        log((ctx.resume?'Codex 已恢复会话 · ':'Codex 已建立会话 · ')+[model,r.reasoningEffort,r.modelProvider].filter(Boolean).join(' / '))
        const text=ctx.resume?'本轮工作目录已更新，请核对当前副本，不要重复已执行的动作。\n'+prompt:prompt
        rpc('turn/start',{threadId:session,...(c.model&&{model:c.model}),...(c.effort&&{effort:c.effort}),
          input:[{type:'text',text,text_elements:[]}]},r=>{turn=r.turn.id})
      }
      if(!ctx.resume)return rpc('thread/start',params,startTurn)
      rpc('thread/read',{threadId:ctx.resume,includeTurns:true},({thread})=>{
        if(thread.id!==ctx.resume||!['idle','notLoaded'].includes(thread.status?.type)||thread.turns?.at(-1)?.status==='inProgress')
          return exit('无法确认原会话已停止。请检查工具状态，或带摘要继续。')
        log('已核对原会话 · '+(thread.turns?.at(-1)?.status||thread.status.type))
        rpc('thread/resume',{...params,threadId:ctx.resume},startTurn)
      })
    }
  }
  function checkTurn(){
    if(!ctx.receipt)return finish()
    if(verifyId)return
    // The turn has completed. A failed read-back must never resend the turn.
    complete=true
    const report=r=>{
      clearTimeout(verifyTimer)
      const t=r?.thread?.id===session?r.thread:{}
      const check=receipt({model:c.model||'',effort:c.effort||'',field:'turn/start.effort'},t.model,t.reasoningEffort)
      if(routedModel){check.routedModel=routedModel;check.status='mismatch'}
      ctx.receipt(check)
      finish()
    }
    verifyId=rpc('thread/read',{threadId:session,includeTurns:false},report)
    verifyTimer=setTimeout(report,2400)
  }
  async function codexEvent({method,params:p,id}){
    if(id!=null){
      if(['item/commandExecution/requestApproval','item/fileChange/requestApproval'].includes(method)){
        const yes=await permit(p.command||p.reason||p.grantRoot||'允许修改项目副本中的文件')
        result(id,{decision:yes?'accept':'decline'})
      }else fail(id,'当前不支持该操作，未授权。')
      return
    }
    // A child can finish before the main turn. Keep its changes, never its final answer.
    if(session&&p?.threadId&&p.threadId!==session){
      if(method==='item/completed'&&['fileChange','commandExecution'].includes(p.item?.type))await changed()
      return
    }
    if(method==='turn/started')turn=p.turn.id
    if(method==='model/rerouted'&&session&&p.threadId===session&&p.turnId===turn&&p.toModel){
      routedModel=redact(p.toModel).replace(/[\x00-\x1f\x7f]/g,'').slice(0,160)
      log('Codex 报告本轮实际改用 '+routedModel+'，请核对模型。')
    }
    if(method==='thread/settings/updated'&&session&&p.threadId===session&&p.threadSettings){
      const {model,effort}=p.threadSettings
      if(model&&effort)log('Codex 会话设置 · '+model+' / '+effort)
    }
    if(method==='item/completed'){
      const x=p.item
      if(x.type==='fileChange'||x.type==='commandExecution')await changed()
      if(x.type==='agentMessage')ctx.answer(x.text)
      if(x.type==='commandExecution')log('命令 · '+x.command+' · '+(x.exitCode??x.status),summary(x.aggregatedOutput||x.status),true,x.id)
      if(x.type==='fileChange')log('文件操作 · '+x.status,x.changes?.map(x=>x.path).join('\n'),false,x.id)
    }
    if(method==='thread/tokenUsage/updated'&&p.tokenUsage?.total)ctx.usage(p.tokenUsage.total.totalTokens+' tokens')
    if(method==='turn/completed'){
      if(p.turn.status==='completed')checkTurn()
      else exit(p.turn.error?.message||'Codex 已结束：'+p.turn.status)
    }
    if(method==='error'&&!p.willRetry)exit(p.error?.message||'Codex 请求失败')
  }
  function configureAcp(r,step=0){
    const opts=acpOptions(r)
    const target=[c.acpModel&&c.model,!ctx.listAcp&&c.effort][step]
    const choice=[opts.models,opts.efforts][step]
    if(target&&choice.current!==target){
      if(!choice.choices.some(x=>x.value===target))return exit('工具当前未提供所选模型或强度，未发送任务。')
      return rpc('session/set_config_option',{sessionId:session,configId:choice.id,value:target},next=>{
        const reported=acpOptions(next)
        if([reported.models,reported.efforts][step].current!==target)return exit('工具没有确认所选参数，未发送任务。')
        configureAcp(next,step+1)
      })
    }
    if(!step)return configureAcp(r,1)
    if(c.acpModel&&opts.models.current!==c.model)return exit('模型在设置强度后发生了变化，未发送任务。')
    if(ctx.listAcp){ctx.listAcp(opts);return finish()}
    const actual=opts.models.current||r.models?.currentModelId
    ctx.session(session,actual||c.model)
    log('ACP 已建立会话 · '+(actual||c.model||'默认模型'))
    ctx.receipt?.(receipt({model:c.model||'',effort:c.effort||'',field:'ACP · thought_level'},actual,opts.efforts.current))
    rpc('session/prompt',{sessionId:session,prompt:[{type:'text',text:prompt}]},r=>{
      if(r.usage?.totalTokens)ctx.usage(r.usage.totalTokens+' tokens')
      if(r.stopReason==='end_turn')finish()
      else exit('ACP 任务结束：'+r.stopReason)
    })
  }
  function acpStart(){
    rpc('initialize',{protocolVersion:1,clientInfo:{name:'knox',version:require('./package.json').version},clientCapabilities:{}},r=>{
      if(r.protocolVersion!==1)return exit('ACP 版本不兼容。')
      rpc('session/new',{cwd:dir,mcpServers:[]},r=>{
        session=r.sessionId
        configureAcp(r)
      })
    })
  }
  const actions=new Map()
  async function acpEvent({method,params:p,id}){
    if(method==='session/request_permission'){
      const yes=await permit(p.toolCall?.rawInput||p.toolCall?.title||'未知操作')
      const option=p.options.find(x=>x.kind===(yes?'allow_once':'reject_once'))
      result(id,{outcome:option?{outcome:'selected',optionId:option.optionId}:{outcome:'cancelled'}})
    }else if(id!=null)fail(id,'客户端未提供该能力。')
    else if(method==='session/update'){
      const u=p.update
      if(u.sessionUpdate==='agent_message_chunk'&&u.content.type==='text'){
        reply+=u.content.text
        ctx.answer(reply)
      }
      if(u.sessionUpdate==='tool_call')actions.set(u.toolCallId,u)
      if(['tool_call','tool_call_update'].includes(u.sessionUpdate)){
        const a=actions.get(u.toolCallId)||u
        if(['completed','failed'].includes(u.status)&&['edit','delete','move','execute'].includes(a.kind))await changed()
        if(u.sessionUpdate==='tool_call'||['completed','failed'].includes(u.status)){
          log((a.title||a.kind||'工具')+' · '+(u.status||'已请求'),summary(u.rawOutput??u.content??''),a.kind==='execute',u.toolCallId)
        }
      }
    }
  }
  async function claudeEvent(m){
    if(m.type==='control_request'){
      const r=m.request
      const yes=r.subtype==='can_use_tool'&&await permit({tool:r.tool_name,input:r.input})
      send({type:'control_response',response:{subtype:'success',request_id:m.request_id,
        response:yes?{behavior:'allow',updatedInput:r.input}:{behavior:'deny',message:'用户未授权'}}})
    }
    if(m.type==='system'&&m.subtype==='init'){
      session=m.session_id;ctx.session(session,m.model);log('Claude Code 已启动 · '+m.model)
      ctx.receipt?.(receipt({model:c.model||'',effort:c.effort||'',field:'--effort'},m.model,m.effort))
    }
    if(m.type==='assistant'||m.type==='user')for(const block of m.message.content||[]){
      if(block.type==='text'&&m.type==='assistant')ctx.answer(block.text)
      if(block.type==='tool_use'){actions.set(block.id,block);log(block.name,summary(block.input),false,block.id)}
      if(block.type==='tool_result'){
        const tool=actions.get(block.tool_use_id)
        if(['Edit','Write','Bash'].includes(tool?.name))await changed()
        log((tool?.name||'工具')+(block.is_error?' · 失败':' · 返回'),summary(block.content),tool?.name==='Bash',block.tool_use_id)
      }
    }
    if(m.type==='result'){
      if(m.usage)ctx.usage((m.usage.input_tokens+m.usage.output_tokens)+' tokens')
      if(m.is_error||m.subtype!=='success')exit(m.result||m.errors?.join('\n')||m.subtype)
      else{if(m.result)ctx.answer(m.result);finish()}
    }
  }
  io.on('line',line=>{
    if(killer)return
    reset()
    let m
    try{m=JSON.parse(line)}catch{error=line.slice(0,450);return}
    try{
      if(c.tool==='claude')return void claudeEvent(m).catch(e=>exit(e.message))
      if(!m.method){
        const handler=pending.get(m.id)
        pending.delete(m.id)
        if(m.error&&verifyId&&verifyId===m.id)return handler?.()
        if(m.error)return exit(m.error.message)
        handler?.(m.result)
      }else (c.tool==='codex'?codexEvent(m):acpEvent(m)).catch(e=>exit(e.message))
    }catch(e){exit(e.message)}
  })
  reset()
  if(c.tool==='codex')codexStart()
  else if(c.tool==='claude')send({type:'user',message:{role:'user',content:prompt}})
  else acpStart()
  const {code,sig}=await ended
  clearTimeout(watchdog);clearTimeout(killer);clearTimeout(force);clearTimeout(verifyTimer)
  signal.removeEventListener('abort',abort)
  io.close()
  await saving
  log(c.tool+' 进程退出 · '+(code??sig??'未知'))
  signal.throwIfAborted()
  if(failure||!complete)throw Error(redact(failure||'工具意外退出。请检查登录状态与 CLI 版本。'+error))
}
module.exports={agent,codexModels,codexSelection,isAcp,acpModels,toolSelection}
