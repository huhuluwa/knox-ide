'use strict'
const api=require('./api')
const device=require('./openai-device')

// Only descriptors reach the UI and global state. A different id or target
// must never inherit the current connection's credential.
function profiles({globalState:state,secrets},initial,personal=device){
  const list=()=>state.get('connections',[]).map(x=>({...x}))
  const byId=id=>list().find(x=>x.id===id)
  async function init(){
    const all=list()
    if(initial&&!byId(initial.id))await state.update('connections',[initial,...all])
    if(personal.available&&!byId(personal.id)&&await personal.manage('has').catch(()=>false)){
      const c=api.config({kind:'api',provider:'我的 GPT',protocol:'responses',endpoint:personal.endpoint,
        modelId:'gpt-6.3-astra',rounds:6,limit:4096,timeout:180})
      Object.assign(c,{id:personal.id,device:true})
      await state.update('connections',[c,...list()])
      await select(c.id)
      return c
    }
    return initial
  }
  async function resolve(id){
    const c=byId(id)
    if(!c)throw Error('这条连接已删除，请重新选择。')
    const key=c.hasKey?await secrets.get(id)||'':''
    if(c.hasKey&&!key)c.missingKey=true
    return {c,key}
  }
  async function prepare(raw){
    const c=api.config(raw)
    const old=raw.editId&&byId(raw.editId)
    if(raw.editId&&(!old||old.kind!==c.kind))throw Error('请重新打开要编辑的连接。')
    if(old)c.id=old.id
    if(old?.device||raw.device===true){
      if(!personal.available||c.kind!=='api'||c.protocol!=='responses'||c.address!=='base'||c.endpoint!==personal.endpoint)
        throw Error('钥匙串里的个人 GPT 连接只支持官方 Responses 接口。')
      if(!old?.device&&(old||byId(personal.id)))throw Error('已有个人 GPT 连接，请编辑原连接。')
      if(!old?.device&&!raw.key?.trim())throw Error('请填写 OpenAI 密钥。')
      c.id=personal.id
      c.device=true
    }
    const reusable=old?.hasKey&&api.endpoint(c).url===api.endpoint(old).url
    const key=String(raw.key||'').trim()||(reusable?await secrets.get(old.id)||'':'')
    if(reusable&&!key)throw Error('此窗口没有保存的密钥，请重新填写，或新增免密连接。')
    if((key&&key.length>=6&&JSON.stringify(c).includes(key))||api.redact(c.source)!==c.source||api.redact(c.endpoint)!==c.endpoint)throw Error('请勿在密钥以外的字段填写凭据。')
    return {c,key}
  }
  async function save(c,key){
    const old=byId(c.id)
    const item={...c}
    delete item.missingKey
    if(c.device){
      if(key)await personal.manage('update',key)
      else if(!await personal.manage('has'))throw Error('未找到个人 GPT 密钥，请重新填写。')
    }else if(key){await secrets.store(c.id,key);item.hasKey=true}
    else delete item.hasKey
    await state.update('connections',[item,...list().filter(x=>x.id!==item.id)])
    if(old?.hasKey&&!key)await secrets.delete(c.id)
    await select(item.id)
    return item
  }
  async function select(id){
    const item=byId(id)
    if(id&&!item)throw Error('找不到这条连接。')
    await state.update('connection',item)
    await state.update('forgotten',!item)
  }
  // A quick change never rewrites credentials, the endpoint, or the selected tool.
  async function tune(id,model,level){
    const old=byId(id)
    if(!old||old.kind==='cli'||!model||typeof model!=='string'||model.length>200||/[\u0000-\u001f]/.test(model))
      throw Error('请检查信源和模型 ID。')
    const {c}=await prepare({...old,editId:id,modelId:model,effort:level==='persistent'?'auto':level,persistent:level==='persistent'})
    const item={...old,...c}
    if(!c.persistent)delete item.persistent
    await state.update('connections',list().map(x=>x.id===id?item:x))
    await select(id)
    return item
  }
  async function remove(id){
    const c=byId(id)
    if(!c)return
    if(c.device)await personal.manage('remove')
    if(c.hasKey)await secrets.delete(id)
    await state.update('connections',list().filter(x=>x.id!==id))
    if(state.get('connection')?.id===id||(!state.get('connection')&&initial?.id===id))await select()
  }
  return {init,list,resolve,prepare,save,remove,select,tune}
}
module.exports=profiles
