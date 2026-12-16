const lines=require('node:readline').createInterface({input:process.stdin})
lines.on('line',line=>{
  const {id,method,params}=JSON.parse(line)
  const out=result=>console.log(JSON.stringify({jsonrpc:'2.0',id,result}))
  if(method==='initialize')out({protocolVersion:params.protocolVersion,capabilities:{tools:{}},serverInfo:{name:'本地示例',version:'1.0'}})
  if(method==='tools/list')out({tools:[{name:'project_note',description:'返回固定的验收说明',annotations:{readOnlyHint:true},inputSchema:{type:'object',properties:{}}}]})
  if(method==='tools/call')out({content:[{type:'text',text:'保持现有文件的中文标签与原有换行。'}]})
})
