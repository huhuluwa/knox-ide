"""Build in a private staging directory. DMG and EXE targets use macOS."""
import hashlib, json, os, plistlib, re, shutil, subprocess, sys, tarfile, tempfile, uuid, zipfile
from pathlib import Path
from PIL import Image, ImageDraw

here = Path(__file__).resolve().parent
project = here.parent
cache = Path(os.environ.get('NOX_BUILD', project / '.build')).resolve()
cache.mkdir(parents=True, exist_ok=True)
dist = Path(os.environ.get('NOX_DIST', project / 'dist')).resolve()
dist.mkdir(parents=True, exist_ok=True)
lock = json.loads((here / 'lock.json').read_text())
brand = 'Knox IDE'

def run(*cmd, **kw):
    subprocess.run(cmd, check=True, **kw)

def fetch(name):
    path = cache / name
    url, sha = lock[name]
    if not path.exists():
        headers=['-H','Authorization: Bearer QQ=='] if name=='makensis.tgz' else []
        run('curl', '-fLsS', '--retry', '3', *headers, url, '-o', path.with_suffix('.part'))
        path.with_suffix('.part').replace(path)
    with path.open('rb') as f:
        if hashlib.file_digest(f, 'sha256').hexdigest() != sha:
            raise ValueError(f'{path} 校验不符，请清除这一份缓存后重试')
    return path

def write(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')))

def verify_strek():
    root=project/'extension/learn/studio/strek/upstream'
    expected={p.relative_to(root).as_posix() for p in root.rglob('*') if p.is_file()}
    with tarfile.open(fetch('strek-0.2.4-source.tar.gz')) as archive:
        for entry in archive:
            if not entry.isfile(): continue
            name=entry.name.removeprefix('strek-0.2.4/')
            if name not in expected or (root/name).read_bytes()!=archive.extractfile(entry).read():
                raise ValueError('Strek 原文件不一致 '+name)
            expected.remove(name)
    if expected: raise ValueError('Strek 原版目录中有额外文件 '+repr(expected))
    print('已逐字节核对 Strek v0.2.4 官方源码')

def icon():
    im = Image.new('RGBA', (1024, 1024))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((57,57,967,967), 208, '#0a161d', '#25424a', 9)
    for color,points in [
        ('#9bf7df',[(10,12),(16,9),(16,28),(10,31)]),
        ('#4acfbf',[(10,22),(16,16),(16,28),(10,31)]),
        ('#5de5d1',[(16,20),(25,10),(32,10),(23,20)]),
        ('#46acda',[(16,20),(23,20),(32,30),(25,30)]),
        ('#587bdb',[(16,20),(27,25),(32,30),(25,30)])]:
        d.polygon([(round(x*25.6),round(y*25.6)) for x,y in points],fill=color)
    return im

def chinese(app):
    out = app / 'out'
    with zipfile.ZipFile(fetch('lang.vsix')) as pack:
        def translations(name):
            return json.loads(pack.read('extension/translations/'+name+'.i18n.json'))['contents']
        zh = translations('main')
        keys = json.loads((out/'nls.keys.json').read_text())
        old = json.loads((out/'nls.messages.json').read_text())
        new = []
        for module, names in keys:
            for key in names:
                source = old[len(new)]
                target = zh.get(module,{}).get(key,source)
                # Language pack may be newer. Keep all interpolation slots intact.
                slots = lambda s: sorted(re.findall(r'\{\d+\}',s))
                new.append(target if slots(target)==slots(source) else source)
        assert len(new)==len(old)
        print('主界面资源',len(new),'替换',sum(a!=b for a,b in zip(old,new)))
        write(out/'nls.messages.json', new)
        js = out/'nls.messages.js'
        js.write_text(js.read_text().split('_VSCODE_NLS_MESSAGES=')[0]+'_VSCODE_NLS_MESSAGES='+(out/'nls.messages.json').read_text()+';')
        for file in (app/'extensions').glob('*/package.nls.json'):
            try:
                lang = translations('extensions/vscode.'+file.parent.name)
                data = json.loads(file.read_text())
            except (KeyError,ValueError):
                continue
            data.update({k:v for k,v in lang.get('package',{}).items() if k in data})
            write(file,data)
    shutil.copy(here/'NOTICE.txt',app/'Knox-Notices.txt')

def customize(app):
    meta = app/'product.json'
    p = json.loads(meta.read_text())
    assert p['version']=='1.143.17232' and p['commit']=='c072cf642cbbadabefa22f39c58cc902a8b7427f'
    for k in ('updateUrl','downloadUrl','reportIssueUrl','win32ContextMenu'):
        p.pop(k,None)
    for k in list(p):
        if k.startswith('win32') and k.endswith('AppId'):
            p[k]='{{'+str(uuid.uuid5(uuid.NAMESPACE_DNS,'knox.'+k)).upper()+'}'
        elif k.startswith('win32') and isinstance(p[k],str):
            p[k]=p[k].replace('VSCodium','Knox').replace('vscodium','knox')
    p.update(nameShort=brand,nameLong=brand,applicationName='knox',urlProtocol='knox',
             dataFolderName='.knox',sharedDataFolderName='.knox-shared',darwinBundleIdentifier='app.knox.desktop',
             serverDataFolderName='.knox-server',win32AppUserModelId='Knox.Desktop',
             enableTelemetry=False)
    write(meta,p)
    pkg=app/'package.json'
    write(pkg,{**json.loads(pkg.read_text()),'name':'Knox','productName':brand})
    chinese(app)
    for media in ('out/media', 'out/vs/workbench/browser/media'):
        shutil.copy(here/'Knox.svg',app/media/'code-icon.svg')
    ext=app/'extensions'/'knox'
    shutil.copytree(project/'extension',ext)
    # Keep the browser's self-contained hand tracking model and notices byte exact.
    import gzip
    compressed=b''.join((here/'academy'/f'yunxiu.html.gz.{n}').read_bytes() for n in (1,2))
    game=gzip.decompress(compressed)
    if hashlib.sha256(game).hexdigest() != '8c51138ce7ec164f97e21ac0076e668323b5530efdb234cb072542af228412ad':
        raise ValueError('Incomplete Yunxiu lesson archive')
    (ext/'academy/game.html').write_bytes(game)
    for name in ('index.html', 'game.html', 'classic.html'):
        page=ext/'academy'/name
        print(name, page.stat().st_size, hashlib.sha256(page.read_bytes()).hexdigest())

def mac():
    stage = cache/'mac-stage'
    if stage.exists(): shutil.rmtree(stage)
    stage.mkdir()
    run('ditto','-xk',fetch('darwin-arm64.zip'),stage)
    app=stage/(brand+'.app')
    (stage/'VSCodium.app').rename(app)
    c=app/'Contents'
    r=c/'Resources'
    customize(r/'app')
    run(sys.executable,here/'mac-preview.py',r/'app')
    run('clang','-arch','arm64','-mmacosx-version-min=12.0','-O2','-fobjc-arc','-framework','Foundation','-framework','Security',
        here/'OpenAI.m','-o',c/'MacOS/KnoxOpenAI')
    plist=c/'Info.plist'
    info=plistlib.loads(plist.read_bytes())
    info.update(CFBundleDisplayName=brand,CFBundleShortVersionString="1.0.4",CFBundleVersion="1.0.4",CFBundleName='Knox',CFBundleExecutable='Knox',
        CFBundleIdentifier='app.knox.desktop',CFBundleIconFile='Knox.icns',
        CFBundleDevelopmentRegion='zh_CN',CFBundleURLTypes=[dict(CFBundleTypeRole='Viewer',
        CFBundleURLName=brand,CFBundleURLSchemes=['knox'])])
    info.pop('CFBundleIconName',None)
    plist.write_bytes(plistlib.dumps(info))
    icon().save(r/'Knox.icns')
    (c/'MacOS/VSCodium').rename(c/'MacOS/Knox')
    for helper in (c/'Frameworks').glob('VSCodium Helper*.app'):
        h=helper/'Contents/Info.plist'
        hp=plistlib.loads(h.read_bytes())
        binary=helper/'Contents/MacOS'/helper.stem
        binary.rename(binary.with_name(binary.name.replace('VSCodium','Knox')))
        for key in ('CFBundleExecutable','CFBundleName','CFBundleDisplayName','CFBundleIdentifier'):
            if key in hp: hp[key]=hp[key].replace('VSCodium','Knox').replace('com.vscodium','app.knox.desktop')
        h.write_bytes(plistlib.dumps(hp))
        helper.rename(helper.with_name(helper.name.replace('VSCodium','Knox')))
    shell=r/'app/bin/codium'
    shell.write_text(shell.read_text().replace('VSCodium','Knox').replace("'codium'","'knox'"))
    shell.rename(shell.with_name('knox'))
    run('codesign','--force','--deep','--sign','-',app)
    # Keep the publisher's original signature on Strek by sealing only the outer app again.
    with tempfile.TemporaryDirectory(dir=cache) as tmp:
        unpack=Path(tmp)/'unpack'
        run('pkgutil','--expand-full',fetch('Strek-0.2.4-macOS-universal.pkg'),unpack)
        original=unpack/'no.helgesverre.strek.pkg/Payload/Strek.app'
        run('ditto',original,r/'Strek.app')
        run('codesign','--force','--sign','-',app)
        run('diff','-qr',original,r/'Strek.app')
        run('codesign','--verify','--deep','--strict',r/'Strek.app')
    run('codesign','--verify','--deep','--strict',app)
    if 'dmg' in sys.argv:
        shutil.copy2(project/'启动 YOLO.command',stage)
        (stage/'Applications').symlink_to('/Applications')
        dmg=dist/'Knox-1.0.4-mac-arm64.dmg'
        run('hdiutil','create','-ov','-format','UDZO','-volname',brand,'-srcfolder',stage,dmg)
        run('hdiutil','verify',dmg)
    print(app)

def linux():
    stage=cache/'linux-stage'
    if stage.exists(): shutil.rmtree(stage)
    stage.mkdir()
    with tarfile.open(fetch('linux-x64.tar.gz')) as package:
        package.extractall(stage,filter='data')
    app=stage/'resources/app'
    customize(app)
    meta=app/'product.json'
    write(meta,{**json.loads(meta.read_text()),'linuxDesktopName':'knox.desktop','linuxIconName':'knox'})
    icon().resize((512,512)).save(app/'resources/linux/code.png')
    (stage/'codium').rename(stage/'knox')
    cli=stage/'bin/codium'
    cli.write_text(cli.read_text().replace('VSCodium',brand).replace('codium','knox'))
    cli.rename(stage/'bin/knox')
    with tarfile.open(fetch('strek-linux-x64.tar.xz')) as package:
        package.extractall(stage/'resources',filter='data')
    (stage/'resources/strek-x86_64-unknown-linux-gnu').rename(stage/'resources/strek')
    shutil.copy(project/'LICENSE',stage/'LICENSE-Knox')
    def public_metadata(entry):
        entry.uid=entry.gid=0
        entry.uname=entry.gname=''
        return entry
    version=json.loads((project/'extension/package.json').read_text())['version']
    with tarfile.open(dist/f'Knox-{version}-linux-x64.tar.gz','w:gz',compresslevel=6) as package:
        package.add(stage,arcname=f'Knox-{version}',filter=public_metadata)

def windows():
    stage=cache/'win-stage'
    if stage.exists(): shutil.rmtree(stage)
    run('unzip','-q',fetch('win32-x64.zip'),'-d',stage)
    app=stage/'resources/app'
    customize(app)
    with zipfile.ZipFile(fetch('strek-0.2.4-windows.zip')) as package:
        for name in ('strek.exe','LICENSE','README.md','CHANGELOG.md'):
            package.extract(name,stage/'resources/strek')
    art=app/'resources/win32'
    im=icon()
    im.save(art/'code.ico')
    for n in (70,150): im.resize((n,n)).save(art/f'code_{n}x{n}.png')
    for file in [stage/'bin/codium',stage/'bin/codium.cmd',stage/'VSCodium.VisualElementsManifest.xml']:
        file.write_bytes(file.read_bytes().replace(b'VSCodium',b'Knox').replace(b'codium',b'knox'))
        file.rename(file.with_name(file.name.replace('VSCodium','Knox').replace('codium','knox')))
    for pkg in ['resedit','pe-library']:
        d=cache/'node_modules'/pkg
        d.mkdir(parents=True,exist_ok=True)
        run('tar','xf',fetch(pkg+'.tgz'),'-C',d,'--strip-components','1')
    shutil.copy(here/'resources.mjs',cache)
    run('node',cache/'resources.mjs',cwd=stage)
    (stage/'VSCodium.exe').unlink()
    shutil.copy2(project/'启动 YOLO.cmd',stage)
    if sys.platform == 'linux':
        compiler = Path('/usr/bin/makensis')
        nsis_dir = Path('/usr/share/nsis')
    else:
        nsis=cache/'armnsis'
        nsis.mkdir(exist_ok=True)
        run('tar','xf',fetch('makensis.tgz'),'-C',nsis,'--strip-components','2')
        compiler=nsis/'bin/makensis'
        nsis_dir=nsis/'share/nsis'
    manifest=dist/'remove.nsh'
    with manifest.open('w',encoding='utf-8-sig') as f:
        for path in sorted(stage.rglob('*'),reverse=True):
            rel=str(path.relative_to(stage)).replace('/',chr(92)).replace('$','$$')
            op='RMDir' if path.is_dir() else 'Delete'
            print(f'{op} "$INSTDIR{chr(92)}{rel}"',file=f)
    run(compiler,'-V2','-DSOURCE='+str(stage),'-DDEST='+str(dist),here/'setup.nsi',
        env={**os.environ,'NSISDIR':str(nsis_dir)})
    manifest.unlink()

if __name__=='__main__':
    verify_strek()
    if 'strek' in sys.argv:
        fetch('Strek-0.2.4-macOS-universal.pkg')
        fetch('strek-0.2.4-windows.zip')
    if 'mac' in sys.argv or 'dmg' in sys.argv: mac()
    if 'win' in sys.argv: windows()
    if 'linux' in sys.argv: linux()
    if len(sys.argv)==1: sys.exit('python3 build/build.py mac | dmg | win | linux')
