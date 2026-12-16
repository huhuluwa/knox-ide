'use strict'
// The editor and the sender share one set of choices. CLI capabilities come from model/list.
const KnoxModels=(()=>{
  const astra='gpt-6.3-astra',daily=[astra,'gpt-6.2-sol','gpt-5.5','gpt-5.4','gpt-5.4-mini','gpt-5.4-nano']
  const base=['low','medium','high'],extended=[...base,'xhigh']
  function official(c){
    try{
      const u=new URL(c.endpoint)
      const path=u.pathname.replace(/\/+$/,'')
      return u.origin==='https://api.openai.com'&&!u.search&&!u.hash&&!u.username&&!u.password&&
        (c.address==='full'?path==='/v1/'+(c.protocol==='responses'?'responses':'chat/completions'):
        /^(?:\/v1)?(?:\/(?:responses|chat\/completions))?$/.test(path))
    }catch{return false}
  }
  const strata=c=>c.protocol==='chat'&&c.kind==='local'&&(c.modelId||c.model)==='qwen4-35b-a3b-abliterated'&&
    /^http:\/\/(?:127\.0\.0\.1|localhost):18089(?:\/v1(?:\/chat\/completions)?)?\/?$/.test(c.endpoint)
  function levels(c){
    const id=(c.modelId||c.model||'').toLowerCase()
    if(c.tool==='claude'){
      const allowed=id.startsWith('claude-')?levels({protocol:'messages',model:id}):null
      return (c.cliEfforts||[]).filter(v=>!allowed||allowed.includes(v))
    }
    if(!id)return []
    if(c.protocol==='messages'){
      if(/^claude-opus-4-5(?:-|$)/.test(id))return base
      if(/^claude-(?:opus|sonnet)-4-6(?:-|$)/.test(id))return [...base,'max']
      if(/^claude-(?:opus-4-[78]|(?:opus|sonnet|mythos|fable)-5|haiku-5-5|mythos-preview)(?:-|$)/.test(id))return [...extended,'max']
      return []
    }
    if(strata(c))return ['none','low','high','xhigh']
    if(/^gpt-6(?:[.-]|$)/.test(id))return [...extended,'max',...(official(c)&&id===astra&&c.protocol==='responses'?['persistent']:[])]
    if(/^gpt-5\.[245](?:-|$)/.test(id))return id.includes('codex')?extended:['none',...extended]
    if(/^gpt-5\.1(?:-|$)/.test(id))return id.includes('codex')?base:['none',...base]
    if(/^gpt-5(?:-|$)/.test(id))return ['minimal',...base]
    if(/^o[134](?:-|$)/.test(id))return base
    if(official(c))return []
    return ['none','minimal',...extended,'max']
  }
  function field(c){
    return c.protocol==='chat'?'reasoning_effort':c.protocol==='messages'?'output_config.effort':
      c.persistent?'reasoning.experimental.persistent':'reasoning.effort'
  }
  const sampleLimit=c=>Math.min(c.limit||Infinity,strata(c)?1024:128)
  function conversation(c,ids){
    if(!official(c))return ids
    const candidates=ids.filter(id=>/^(gpt-|chatgpt-|o\d|codex-)/i.test(id)&&!/audio|realtime|transcribe|image|tts|embedding|moderation/i.test(id))
    return candidates.length?candidates:ids
  }
  return {levels,official,strata,field,astra,daily,sampleLimit,conversation}
})()
if(typeof module!=='undefined')module.exports=KnoxModels

