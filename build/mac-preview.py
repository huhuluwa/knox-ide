# Applied only to the ad-hoc macOS build. Code-OSS's native session-only
# SecretStorage avoids a Keychain dialog tied to a previous ad-hoc signature.
from pathlib import Path
import sys
app=Path(sys.argv[1])
def patch(name, old, new):
    p=app/name
    text=p.read_text()
    if text.count(old)!=1:
        raise RuntimeError('上游结构发生变化：'+name)
    p.write_text(text.replace(old,new))
patch('out/main.js','g1("main");await import("./mainImpl.js");',
      'process.argv.push("--use-inmemory-secretstorage");g1("main");await import("./mainImpl.js");')
patch('extensions/knox/ui.html','仅存入系统凭据存储','Mac 版仅在本次窗口内存中保留')
patch('extensions/knox/ui.js','仅存入系统凭据存储','Mac 版仅在本次窗口内存中保留')
patch('extensions/knox/ui.js','已保存，留空沿用相同地址的密钥','本次窗口已填写，留空沿用同地址密钥')
