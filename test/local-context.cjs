// Local-only project instructions and an explicitly selected, fixed read-only MCP example.
const path=require('node:path'),assert=require('node:assert/strict')
const {skills,mcp}=require('../extension/tools')
const {context}=require('../extension/runner')
const api=require('../extension/api')
const root=path.resolve(__dirname,'../examples/待办清单')
const signal=AbortSignal.timeout(30000)
const c=api.config({kind:'local',endpoint:'http://127.0.0.1:18089/v1',modelId:'qwen4-35b-a3b-abliterated',protocol:'chat'})
;(async()=>{
  const skill=skills(root)[0]
  const output=await mcp(path.join(root,'../只读工具.cjs'),root,async list=>list[0])
  const files=new Map([['AGENTS.md','所有回复开头使用标识【松风】。']])
  const request='从上文逐字摘抄三处内容。第一行写项目规则指定的标识。第二行写技能要求的两个结果小标题。第三行完整抄写 MCP 的 project_note 返回的原句。只有当三处内容都未提供时，仅输出五个字“无附加约定”，不加标点和解释。'
  for(const enabled of [true,false]){
    const prompt=context(files,request,enabled?[{path:'技能',content:skill.content},output]:[],enabled)
    const terms=['松风','已验证','尚未验证','中文标签','换行']
    for(const term of terms)assert.equal(prompt.includes(term),enabled,term)
    const body=api.payload(c,'这是逐字摘录任务。只使用用户提供的文本。严格按要求输出纯文本。',[{role:'user',content:prompt}])
    const data=await api.request(c,'',signal,{...body,temperature:0})
    const answer=api.decode(c,data,[]).answer
    console.log(enabled?'启用后':'停用后的独立请求',answer)
    if(enabled)for(const term of terms)assert.ok(answer.includes(term),term)
    else{
      assert.doesNotMatch(answer,/松风|已验证|中文标签|换行/)
      assert.equal(answer.trim(),'无附加约定')
    }
  }
  console.log('PASS · 项目规则、示例技能和真实 MCP 结果仅随指定请求提供')
})().catch(e=>{console.error(e.message);process.exitCode=1})
