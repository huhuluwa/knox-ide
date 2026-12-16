"""在 Apple Silicon 上准备砺石可选组件。只处理显式选择的组件。"""
import argparse,hashlib,json,os,platform,shutil,subprocess,tempfile
from pathlib import Path

here=Path(__file__).resolve().parent
lock=json.loads((here/'local-lock.json').read_text())
parser=argparse.ArgumentParser()
parser.add_argument('component',choices=['model','rust','check'])
parser.add_argument('--cache',type=Path)
parser.add_argument('--dest',type=Path,default=Path.home()/'Documents'/'Knox')
args=parser.parse_args()
dest=args.dest.resolve()
cache=(args.cache or dest/'缓存').resolve()
model=dest/'本地模型'

def digest(path):
    h=hashlib.sha256()
    with path.open('rb') as f:
        for block in iter(lambda:f.read(4*1024*1024),b''):h.update(block)
    return h.hexdigest()

def run(*args,**kw):
    subprocess.run(args,check=True,**kw)

def fetch(name):
    url,sha=lock[name]
    path=cache/name
    path.parent.mkdir(parents=True,exist_ok=True)
    if not path.exists():
        part=path.with_suffix(path.suffix+'.part')
        print('下载',name,flush=True)
        run('curl','-fL','--retry','5','--retry-all-errors','-C','-','-o',part,url)
        if digest(part)!=sha:raise SystemExit('下载文件校验失败 '+str(part))
        part.replace(path)
    elif digest(path)!=sha:raise SystemExit('缓存校验失败 '+str(path))
    print('SHA-256 通过',name,flush=True)
    return path

def unpack(path,folder,strip=0):
    folder.mkdir(parents=True,exist_ok=True)
    run('tar','xf',path,'--strip-components',str(strip),'-C',folder)

def rust():
    tools=dest/'编程工具/rust'
    cache.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(dir=cache) as tmp:
        for name,folder in [('rustc','rustc'),('rust-std','rust-std-aarch64-apple-darwin')]:
            base=Path(tmp)/name
            unpack(fetch(name+'.tar.xz'),base,1)
            shutil.copytree(base/folder,tools,dirs_exist_ok=True)
            if name=='rustc':
                for license in ('COPYRIGHT','LICENSE-APACHE','LICENSE-MIT','version'):
                    shutil.copyfile(base/license,tools/license)
    run(tools/'bin/rustc','--version')

def prepare():
    model.mkdir(parents=True,exist_ok=True)
    for part in ('control','engine'):
        unpack(fetch(part+'.tgz'),model/part)
    files=sorted((p for d in ('control','engine') for p in (model/d).rglob('*') if p.is_file() and not p.is_symlink()),key=str)
    manifest=model/'组件.sha256'
    manifest.write_text(''.join(digest(p)+'  '+str(p.relative_to(model))+'\n' for p in files))
    if digest(manifest)!='4ad53e61261720ea6353edd9f7f5db631acd5fad40c16cc21f0c77a2ccb45e66':
        raise SystemExit('组件与固定版本不一致，请在空目录重建。')
    for name in ('Strata-LICENSE.txt','Apache-2.0.txt'):shutil.copy(here/name,model/name)
    control=model/'control'
    py=[control/'python/bin/python3.12','-I','-B']
    def tool(name,*args):run(*py,control/'tools'/(name+'.py'),*args,cwd=model)
    mtp=model/'mtp'
    (mtp/'rt').mkdir(parents=True,exist_ok=True)
    src=mtp/'mtp.strata'
    shutil.copyfile(fetch('mtp.strata'),src)
    tool('qwen4_mtp_strata_to_gguf','--strata',src,'--out',mtp/'mtp-q2_0.gguf')
    shutil.copy(control/'data/draft_vocab.bin',mtp/'rt')
    (mtp/'mtp-source.txt').write_text(str(src))
    a,b=[fetch(n) for n in sorted(lock) if n.startswith('models/')]
    trunk=model/'trunk40.gguf'
    tool('qwen4_split_gguf','--gguf',a,'--out',model/'trunk.tmp')
    (model/'trunk.tmp').replace(trunk)
    tool('iq_pack','--gguf',trunk,'--out',model/'pack','--compat-bf16')
    shutil.copyfile(b,model/'ple.gguf')
    run(*py,'-c',"import sys,pathlib; sys.path.insert(0,'control'); from strata_control import qwen4_family as q; q.write_uniform_profile(pathlib.Path('profile.bin'))",cwd=model)
    if not (model/'pack/tokenizer/vocab.json').is_file():raise SystemExit('Strata 未生成分词器。')
    files=[trunk,model/'ple.gguf',model/'profile.bin',src,mtp/'rt/draft_vocab.bin']
    files.extend(p for p in (model/'pack').rglob('*') if p.is_file())
    records={str(f.relative_to(model)):{'size':f.stat().st_size,'sha256':digest(f)} for f in files}
    (model/'weights.json').write_text(json.dumps(records,indent=2)+'\n')
    print('已部署',model)

def check():
    run('shasum','-a','256','--quiet','-c','组件.sha256',cwd=model)
    for name,record in json.loads((model/'weights.json').read_text()).items():
        if digest(model/name)!=record['sha256']:raise SystemExit('模型文件校验失败 '+name)
    print('Strata 组件与已部署权重校验通过。')

if platform.system()!='Darwin' or platform.machine()!='arm64':raise SystemExit('需要 Apple Silicon Mac。')
{'rust':rust,'model':prepare,'check':check}[args.component]()
