from pathlib import Path
import re
W=Path('rustc.wasm').read_bytes()
def read(d,i):
 n,b=0,0
 while True:
  q=d[i];n|=(q&127)<<b;i+=1;b+=7
  if q<128:return n,i
def leb(n):return bytes([n]) if n<128 else bytes([128+n%128])+leb(n>>7)
i=8;new=bytearray(W[:8])
while i<len(W):
 tag=W[i];n,i=read(W,i+1);d=W[i:i+n];i+=n
 if tag in [1,2,3,10]:
  count,st=read(d,0)
  if tag==2:imports=count-1
  if tag==1:
   typ=count; d=leb(count+1)+d[st:]+bytes.fromhex('60037f7f7e017f')
  if tag==3:
   fn=count+imports;d=leb(count+1)+d[st:]+leb(typ)
  if tag==10:
   body=bytes.fromhex('00200020014176417510020b')
   p=bytes.fromhex('fe010200');q=b'\x10'+leb(fn)
   assert len(q)==4 and [i-len(d)+m.start() for m in re.finditer(p,d)]==[42359792,46585660,46827540,48413619]
   d=leb(count+1)+d[st:].replace(p,q)+leb(len(body))+body
 new.append(tag);new.extend(leb(len(d)));new.extend(d)
Path('serial.wasm').write_bytes(new)
