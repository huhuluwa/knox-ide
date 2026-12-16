'use strict'
const fs=require('node:fs'),path=require('node:path'),{randomUUID}=require('node:crypto')

// The host batches globalState writes. Finish a checkpoint before reporting success.
module.exports=function progress(context){
  const dir=path.join(context.globalStorageUri.fsPath,'progress')
  function file(key){
    if(!/^[a-z0-9.-]{1,100}$/.test(key))throw Error('课程进度名称无效。')
    return path.join(dir,key+'.json')
  }
  return {
    get(key,fallback){
      try{return JSON.parse(fs.readFileSync(file(key),'utf8'))??fallback}
      catch(e){
        if(e.code==='ENOENT')return context.globalState.get(key,fallback)
        throw Error('无法读取课程进度文件，请检查 '+file(key))
      }
    },
    update(key,value){
      const target=file(key)
      if(value===undefined){
        fs.rmSync(target,{force:true})
        return context.globalState.update(key,undefined)
      }
      fs.mkdirSync(dir,{recursive:true})
      const tmp=path.join(dir,randomUUID()+'.tmp')
      try{
        fs.writeFileSync(tmp,JSON.stringify(value),{flag:'wx',mode:0o600})
        fs.renameSync(tmp,target)
      }catch(e){
        fs.rmSync(tmp,{force:true})
        throw Error('课程进度未保存。'+e.message)
      }
    }
  }
}
