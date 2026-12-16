"""Apple Silicon 上的 Strata 入口。路径可随整个交付目录一起移动。"""
from pathlib import Path
import json,os,sys,subprocess
base=Path.cwd().resolve()
control=base/'control'
sys.path.insert(0,str(control))
from strata_control import qwen4_family as q

model='qwen4-35b-a3b-abliterated'
port=18089
exe=base/'engine/strata'
trunk,ple,pack,profile=base/'trunk40.gguf',base/'ple.gguf',base/'pack',base/'profile.bin'
state=base/'state'
state.mkdir(mode=0o700,exist_ok=True)
for item in (exe,trunk,ple,pack/'native_experts.txt',pack/'tokenizer/vocab.json',profile):
    if not item.is_file():
        raise SystemExit('缺少模型组件 '+str(item)+'，请用 build/local.py 恢复本地文件。')
manifest=json.loads((base/'weights.json').read_text())
for name,record in manifest.items():
    if (base/name).stat().st_size!=record['size']:
        raise SystemExit('模型文件不完整，请核对 '+name)
cfg=dict(exe=str(exe),cwd=str(control),port=port,arch=q.ARCH,backend='metal',
         args=q.gguf_engine_args(trunk,ple,pack=pack,profile=profile,ctx=32768,unified=True,backend='metal'),
         tokenizer=str(pack/'tokenizer'),model_name=model,lib_dirs=[],drafting='off',
         log=str(state/'strata.log'),open_browser=False,**q.effort_keys('off'))
mtp=base/'mtp'
src=mtp/'mtp.strata'
location=mtp/'mtp-source.txt'
if src.exists() and '--no-mtp' not in sys.argv:
    # 转换器在侧文件里保存绝对路径，移动整套目录后只需重做这一个文件。
    if not (mtp/'mtp-q2_0.gguf').is_file() or not location.exists() or location.read_text().strip()!=str(src):
        output=mtp/'mtp.tmp'
        subprocess.run([sys.executable,'-I','-B',control/'tools/qwen4_mtp_strata_to_gguf.py','--strata',src,'--out',output],check=True)
        output.replace(mtp/'mtp-q2_0.gguf')
        location.write_text(str(src))
    cfg.update({q.MTP_CONFIG_KEY:str(mtp/'rt'),q.MTP_MODE_KEY:'on',q.MTP_SPEC_CONFIG_KEY:3})
config=state/'strata.json'
config.write_text(json.dumps(cfg,ensure_ascii=False,indent=2))
print('正在加载 Qwen4-35B-A3B Abliterated · Strata Metal · 本机 127.0.0.1:18089。终端启动时按 Control + C 关闭。',flush=True)
os.execv(sys.executable,[sys.executable,'-I','-B','-u',str(control/'serve/server.py'),'--engine','strata',
    '--config',str(config),'--host','127.0.0.1','--port',str(port),'--offline','--strict-model','--no-api-key',
    '--no-batch-telemetry','--idle-unload','900'])
