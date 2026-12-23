import json,struct,hashlib
from pathlib import Path
d=open('tc.webc','rb').read()
m=json.loads(next(Path('node_modules/@wasm-oj/toolchain-rust/assets').glob('*json')).read_bytes())
assert hashlib.sha256(d).hexdigest()==m['output']['sha256']
def U(i):return struct.unpack_from('<Q',d,i)[0]
def getdir(off):
 b=off+61; end=b+U(b-8)+8
 files={}
 def sub(i,prefix=''):
  x=i+b
  if d[x]==30:
   q=x+9+56
   while q<x+9+U(x+1):
    name=d[q+48:q+48+U(q+40)].decode()
    sub(U(q),prefix+('/' if prefix else '')+name)
    q+=48+U(q+40)
  else:
   assert d[x]==31,(x,prefix,d[x])
   a,c=U(x+1),U(x+9)
   data=d[end+a:end+c];assert hashlib.sha256(data).digest()==d[x+17:x+49]
   files[prefix]=[a,c-a]
 sub(0)
 print('files',len(files))
 js={k:[v,n] for k,(v,n) in files.items() if n}
 Path('lib.json').write_text(json.dumps(js))
 Path('sysroot').write_bytes(d[end:end+U(end-8)])
getdir(0x863c04a)
for name,x,y in [('wasm-ld',1532,75533666),('rustc',75533666,1532+0x863ba4e)]:
 print(name,hashlib.sha256(d[x:y]).hexdigest())
 Path(name+'.wasm').write_bytes(d[x:y])
