'use strict'
const {test}=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),cp=require('node:child_process'),{EventEmitter}=require('node:events')
const {builtins}=require('../extension/learn/studio/catalog')
test('排版结束后浏览器退出异常，只接受带完整文件尾的 PDF',async t=>{
  const original=fs.existsSync,complete='%PDF-1.7\nxref\n0 1\n0000000000 65535 f \ntrailer\n<< /Size 1 >>\nstartxref\n9\n%%EOF\n'
  let contents=complete,code=0
  t.mock.method(fs,'existsSync',file=>/Google Chrome|chrome\.exe|chromium$/.test(file)||original(file))
  t.mock.method(cp,'spawn',(_,args)=>{
    const proc=new EventEmitter()
    const out=args.find(x=>x.startsWith('--print-to-pdf=')).slice('--print-to-pdf='.length)
    if(contents)fs.writeFileSync(out,contents)
    process.nextTick(()=>proc.emit('close',code))
    return proc
  })
  const {pdf}=require('../extension/learn/studio/pdf')
  const save=()=>pdf([builtins.find(x=>x.id==='js')])
  assert.equal((await save()).toString(),complete)
  code=2
  if(process.platform==='darwin')assert.equal((await save()).toString(),complete)
  else await assert.rejects(save(),/PDF/)
  code=1
  await assert.rejects(save(),/PDF/)
  for(code of [0,2]){
    contents=complete.slice(0,-6)
    await assert.rejects(save(),/PDF/)
    contents=complete.replace('startxref\n9','startxref\n90000')
    await assert.rejects(save(),/PDF/)
    contents=''
    await assert.rejects(save(),/PDF/)
  }
})
