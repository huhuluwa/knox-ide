from pathlib import Path
from zipfile import ZipFile
import json, hashlib, tarfile, io, os, tempfile, unicodedata as uni, re
from pypdf import PdfReader
P=Path(__file__).resolve().parent.parent
root=Path(os.environ.get('NOX_DIST',P/'dist'))
version=json.loads((P/'extension/package.json').read_text())['version']
tmp=tempfile.TemporaryDirectory(prefix='nox-verify-')
dest=Path(tmp.name)
with ZipFile(root/f'Knox-{version}-教程.zip') as arc:
    assert arc.testzip() is None
    assert len(arc.namelist())==len(set(arc.namelist()))==484
    for name in ("LICENSE", "THIRD_PARTY.md"):
        assert arc.read("课程工坊/"+name)==(P/name).read_bytes()
    flags={i.filename.split('/Strek/upstream/')[1]:(i.external_attr>>16)&0o111 for i in arc.infolist() if '/Strek/upstream/' in i.filename}
    assert len(flags)==147
    arc.extractall(dest)
with ZipFile(root/f'Knox-{version}-Strek.zip') as arc:
    assert arc.testzip() is None and len(arc.namelist())==len(set(arc.namelist()))==233
    assert {'Strek/README.md','Strek/upstream/LICENSE','Strek/upstream/apps/gpui/src/main.rs','Strek/workshop/Cargo.lock','Strek/workshop/main.rs','教程.pdf'} <= set(arc.namelist())
    course=json.loads(arc.read('course.json'))
    assert course['id']=='strek' and len(course['chapters'])==22
    assert sum(len(x['tests']) for x in course['chapters'])==84
    bundled,=(dest/'课程工坊').glob('*/Strek/upstream')
    assert arc.read('教程.pdf')==(bundled.parent.parent/'教程.pdf').read_bytes()
    if (root/'tracks').is_dir():
        assert arc.read('教程.pdf')==(root/'tracks'/'strek.pdf').read_bytes()
    lock=json.loads((P/'build/lock.json').read_text())
    official={'source.tar.gz':'strek-0.2.4-source.tar.gz','Strek-0.2.4-macOS-universal.pkg':'Strek-0.2.4-macOS-universal.pkg','strek-x86_64-pc-windows-msvc.zip':'strek-0.2.4-windows.zip'}
    for name,key in official.items():
        assert hashlib.sha256(arc.read('官方原版/'+name)).hexdigest()==lock[key][1]
    upstream={x for x in arc.namelist() if x.startswith('Strek/upstream/')}
    assert len(upstream)==147
    with tarfile.open(fileobj=io.BytesIO(arc.read('官方原版/source.tar.gz'))) as full:
        for item in full:
            if not item.isfile(): continue
            key='Strek/upstream/'+item.name.split('/',1)[1]
            assert full.extractfile(item).read()==arc.read(key)
            expected=item.mode & 0o111
            assert flags[key.removeprefix('Strek/upstream/')]==expected,key
            assert (arc.getinfo(key).external_attr >> 16) & 0o111 == expected,key
            original=P/'extension/learn/studio/strek'/key.removeprefix('Strek/')
            assert original.read_bytes()==arc.read(key)
            assert ((original.stat().st_mode & 0o111)==expected),key
            if (root/'strek').is_dir():
                assert ((root/'strek'/key).stat().st_mode & 0o111)==expected,key
            upstream.remove(key)
    assert not upstream
    for n in course['artwork']:
        key='Strek/art/'+n+'.strek.json'
        assert arc.read(key)==(P/'extension/learn/studio/strek/art'/(n+'.strek.json')).read_bytes()
    for i,x in enumerate(course['chapters'],1):
        block=arc.read('Strek/upstream/'+x['file']).decode().split('\n')[x['first']-1:x['last']]
        assert '\n'.join(block)==x['snippet']
        assert x['solution']==arc.read(f'参考/{i:02d}.rs').decode().strip()
    print('PASS · Strek 三份官方发布物、147 份上游文件、原生稿与 22 处原码逐字节一致')
with ZipFile(root/f'Knox-{version}-ThreeJS.zip') as arc:
    assert arc.testzip() is None
    assert '海湾课程/逐风海湾/logic.js' in arc.namelist()
r=dest/'课程工坊'
assert (r/'index.html').read_bytes()==(P/'examples/课程工坊/index.html').read_bytes()
standalone=root/'砺石编程教程.pdf'
if not standalone.is_file():standalone=root/f'Knox-{version}-教程.pdf'
assert (r/'砺石编程教程.pdf').read_bytes()==standalone.read_bytes()
doc=(r/'教程规范.md').read_text()
ex=json.loads(doc.split('```json')[1].split('```')[0])
assert ex['chapters'][0]['title']=='让数量随着销售变化'
def clean(t):return re.sub(r'\s+','',uni.normalize("NFKC",t))
def check(pdf,n,chapters):
    reader=PdfReader(pdf)
    count=len(reader.pages)
    assert count==n,(pdf,count,n)
    total=0;links=0
    refs={page.indirect_reference.idnum for page in reader.pages}
    for i,page in enumerate(reader.pages,1):
        text=clean(page.extract_text())
        assert len(text)>95,(pdf,i,text[:70])
        if i==1 and pdf.name=='砺石编程教程.pdf':
            assert '砺石'+version.rsplit('.',1)[0] in text,('封面版本不一致',text[:65])
        if '本章知识' in text and '章节目录' not in text:
            assert all(t in text for t in ['参考解','检查结果','动手步骤','自己来写']),(pdf,i)
            total+=1
        for link in page.get('/Annots',[]):
            item=link.get_object()
            d=item.get('/Dest')
            if isinstance(d,list):assert d[0].idnum in refs
            links+=1
    assert total==chapters,(pdf,total,chapters)
    assert links>=2*chapters
    print(pdf.parent.name,pdf.name,count,'pages,',total,'units,',links,'links',flush=True)
check(r/'砺石编程教程.pdf',153,143)
for path in sorted(r.rglob('course.json')):
    c=json.loads(path.read_text()); n=len(c['chapters'])
    assert (path.parent/'教程.html').is_file()
    check(path.parent/'教程.pdf',n+1+(c.get('id')=='strek'),n)
tmp.cleanup()
print('PASS · 课程 ZIP、Strek 包、海湾包、JSON 模板、11 册 PDF、全部章节和目录跳转')
