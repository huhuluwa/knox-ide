'use strict'
const {execFile}=require('node:child_process')
const {existsSync}=require('node:fs')
const path=require('node:path')
const helper=path.resolve(__dirname,'../../../../MacOS/KnoxOpenAI')
const available=process.platform==='darwin'&&__dirname.includes('.app/Contents/')&&existsSync(helper)
const id='knox-openai-device'
const endpoint='https://api.openai.com/v1'
function invoke(action,input='',signal,timeout=8000){
  if(!available)throw Error('请从砺石 Mac 应用打开个人连接。')
  return new Promise((resolve,reject)=>{
    const child=execFile(helper,[action],{signal,timeout,maxBuffer:32*1024*1024,env:{PATH:'/usr/bin:/bin'}},(err,out)=>{
      if(err)return reject(signal?.reason||Error('OpenAI 钥匙串请求中断。请解锁钥匙串并核对 KnoxOpenAI 的授权。'))
      let result
      try{result=JSON.parse(out)}catch{return reject(Error('OpenAI 本机服务未返回结果。'))}
      if(result.error)return reject(Error(result.error))
      resolve(result)
    })
    child.stdin.on('error',()=>{})
    child.stdin.end(input)
  })
}
async function manage(action,key){
  const r=await invoke(action,key)
  if(action!=='has'&&!r.saved)throw Error('钥匙串未更新，请检查登录状态。')
  return !!r.saved
}
async function request(c,url,body,signal){
  if(c.id!==id||c.protocol!=='responses'||!url.startsWith(endpoint+'/'))throw Error('个人连接只支持官方 Responses 接口。')
  const route=url.slice(endpoint.length+1)
  const r=await invoke('request',JSON.stringify({route,body}),signal,0)
  return new Response(r.body,{status:r.status,headers:{'content-type':r.type}})
}
module.exports={available,id,endpoint,manage,request}
