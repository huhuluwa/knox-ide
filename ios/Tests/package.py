from pathlib import Path
import sys, plistlib, zipfile, struct
app, out = map(Path, sys.argv[1:3])
if '--check' not in sys.argv:
    with zipfile.ZipFile(out,'w',zipfile.ZIP_DEFLATED) as z:
        for p in sorted(app.rglob('*')):
            if p.is_file():
                assert not p.is_symlink()
                z.write(p,'Payload/Knox.app/'+p.relative_to(app).as_posix())
with zipfile.ZipFile(out) as z:
    assert z.testzip() is None
    base='Payload/Knox.app/'
    assert all(p.startswith(base) and '..' not in Path(p).parts for p in z.namelist())
    info=plistlib.loads(z.read(base+'Info.plist'))
    assert info['CFBundleIdentifier']=='app.knoxide.ipad'
    assert info['UIDeviceFamily']==[1,2]
    assert info['LSSupportsOpeningDocumentsInPlace'] and info['UIFileSharingEnabled']
    assert 'iPhoneOS' in info['CFBundleSupportedPlatforms']
    assert info['UIApplicationSceneManifest']['UISceneConfigurations']['UIWindowSceneSessionRoleApplication'][0]['UISceneDelegateClassName']=='SceneDelegate'
    exe=base+info['CFBundleExecutable']
    assert z.getinfo(exe).external_attr>>16 & 0o111
    data=z.read(exe)
    magic, cpu, _, kind, count=struct.unpack_from('<5I',data)
    assert (magic,cpu,kind)==(0xfeedfacf,0x100000c,2)
    offset=32
    platform=None
    for _ in range(count):
        cmd,size=struct.unpack_from('<II',data,offset)
        if cmd==0x32: platform=struct.unpack_from('<I',data,offset+8)[0]
        offset+=size
    assert platform==2
    for n in ['index.html','editor.js','Knox.svg','style.css','runner.js','notices.js','courses.js','course-ui.css','course-ui.js']:
        assert z.getinfo(base+'Web/'+n).file_size>10
    print('iOS arm64, iPad + iPhone, editor, file sharing, runner, lessons and notices OK')
