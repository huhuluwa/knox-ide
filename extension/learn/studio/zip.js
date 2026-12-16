'use strict'
// Small, deterministic UTF-8 ZIP archives. Paths are supplied by the project templates.
const {crc32,deflateRawSync}=require('node:zlib')
// The 7 scripts in the pinned Strek tree are executable even when exported from Windows.
const executable=key=>/(^|\/)Strek\/upstream\/(?:\.github\/)?scripts\/[^/]+\.sh$/.test(key)
function zip(files){
  const body=[],dir=[]
  let size=0
  const u16=n=>{const b=Buffer.alloc(2);b.writeUInt16LE(n);return b}
  const u32=n=>{const b=Buffer.alloc(4);b.writeUInt32LE(n);return b}
  for(const [key,value] of Object.entries(files)){
    if(key.startsWith('/')||key.includes('\\')||key.split('/').includes('..'))throw Error('导出路径无效。')
    const name=Buffer.from(key),data=Buffer.from(value),compressed=deflateRawSync(data,{level:6})
    const common=Buffer.concat([u16(20),u16(2048),u16(8),u16(0),u16(33),u32(crc32(data)),u32(compressed.length),u32(data.length),u16(name.length),u16(0)])
    const local=Buffer.concat([u32(0x04034b50),common,name])
    body.push(local,compressed)
    const shell=executable(key)
    dir.push(Buffer.concat([u32(0x02014b50),u16(shell?0x0314:20),common,Buffer.alloc(6),u32(shell?0o100755*65536:0),u32(size),name]))
    size+=local.length+compressed.length
  }
  const cd=Buffer.concat(dir)
  return Buffer.concat([...body,cd,u32(0x06054b50),u32(0),u16(dir.length),u16(dir.length),u32(cd.length),u32(size),u16(0)])
}
zip.executable=executable
module.exports=zip
