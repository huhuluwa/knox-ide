const api=require('../extension/api')
const signal=new AbortController().signal
;(async()=>{
for(const protocol of process.argv.slice(2)){
 const c=api.config({kind:'local',endpoint:'http://127.0.0.1:18089/v1',modelId:'qwen4-35b-a3b-abliterated',protocol})
 console.log(protocol,await api.models(c,'',signal))
 try{console.log('tool:',await api.probe(c,'',signal,console.log))}catch(e){console.log(e.message)}
}
})()
