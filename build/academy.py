"""Assemble the offline appendix pages next to the main bookshelf."""
from pathlib import Path
import gzip
import hashlib
import shutil
import subprocess
import tempfile

HERE = Path(__file__).resolve().parent
GAME_SHA = '8c51138ce7ec164f97e21ac0076e668323b5530efdb234cb072542af228412ad'


def edit_once(page, anchor, replacement):
    if page.count(anchor) != 1:
        raise ValueError(f"Unexpected academy markup: {anchor[:60]}")
    return page.replace(anchor, replacement)


def build_game():
    payload = b''.join((HERE / 'academy' / f'yunxiu.html.gz.{n}').read_bytes() for n in (1, 2))
    raw = gzip.decompress(payload)
    if hashlib.sha256(raw).hexdigest() != GAME_SHA:
        raise ValueError('Incomplete Yunxiu archive')
    page = edit_once(raw.decode(), '回到 Knox', '返回书架')
    page = edit_once(page, "$('exit').hidden=!native||playing", "$('exit').hidden=playing")
    page = edit_once(page, "listen('exit',leave)", "listen('exit',()=>{suspend();location.assign('index.html')})")
    page = edit_once(page, r'id=\"exit\" class=\"pill\"', r'id=\"exit\" aria-label=\"返回书架\" title=\"返回书架\" class=\"pill\"')
    # Keep the title and the five toolbar controls within the smallest phone screen.
    page = edit_once(page, '#island{font:', '@media(max-width:455px){#top #brand{display:none}#top{gap:4px}}#island{font:')
    return page


def build_classic(page):
    page = edit_once(page, '<header id="bar">', '<header id="bar"><a class="back-shelf" aria-label="返回分篇书架" href="index.html">← 书架</a>')
    return edit_once(page, '</style></head>',
        '#bar .back-shelf{font:600 15px/1.3 system-ui,sans-serif;white-space:nowrap;letter-spacing:0;padding:9px 3px}'
        '@media(max-width:495px){#bar .brand{display:none}}@media(max-width:350px){#bar{gap:.22em;padding:0 .3em}#bar button{padding:.33em}}'
        '</style></head>')


def build_runtimes(target):
    # Verify upstream artifacts with the lockfile and Java asset digests.
    # Only bundle browser runtime files, never node_modules or build dependencies.
    with tempfile.TemporaryDirectory(prefix='knox-compiler-') as tmp:
        files = Path(tmp) / 'runtime'
        shutil.copytree(HERE / 'runtime', files, ignore=shutil.ignore_patterns('node_modules'))
        subprocess.run(['npm', 'ci', '--ignore-scripts', '--no-audit', '--no-fund'], cwd=files, check=True)
        subprocess.run(['node', 'java.mjs', target.resolve()], cwd=files, check=True)
        if (target / 'Java-LICENSES.txt').read_bytes() != (files / 'Java-LICENSES.txt').read_bytes():
            raise ValueError('Unexpected Java licenses')

        package = files / 'node_modules/@wasm-oj/toolchain-rust/assets/rust-1.91.1-dev.webc.gz.bin'
        with gzip.open(package, 'rb') as src, (files / 'tc.webc').open('wb') as dest:
            shutil.copyfileobj(src, dest)
        import sys
        for script in ('extract.py', 'serial.py'):
            subprocess.run([sys.executable, script], cwd=files, check=True)
        subprocess.run(['node', 'rust.cjs'], cwd=files, check=True)
        shutil.copytree(files / 'out', target, dirs_exist_ok=True)
        for component in ('compiler', 'linker', 'sysroot'):
            if not list((target / 'Rust').glob(component + '-*.js')):
                raise ValueError('Missing Rust component ' + component)


def prepare(target):
    chapter_shortcuts(target)
    (target / 'game.html').write_text(build_game(), encoding='utf-8')
    classic = target / 'classic.html'
    classic.write_text(build_classic(classic.read_text(encoding='utf-8')), encoding='utf-8')
    build_runtimes(target)
    for name in ('index.html', 'classic.html', 'game.html', 'java-compiler.js', 'Java-LICENSES.txt', 'rust-compiler.js', 'Rust/NOTICE.txt'):
        page = target / name
        print(name, page.stat().st_size, hashlib.sha256(page.read_bytes()).hexdigest())


def chapter_shortcuts(target):
    """OS file launchers can drop URL fragments, so route via local entry pages."""
    import json
    import re
    from html import escape
    for key, label in json.loads((target / 'volumes.json').read_text(encoding='utf-8')):
        if not re.fullmatch(r'[a-z]+', key):
            raise ValueError('Invalid chapter ID')
        markup = (
            '<!doctype html><html lang="zh-CN"><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width, initial-scale=1">'
            f'<title>焚天诀 · {escape(label)}</title>'
            f'<meta http-equiv="refresh" content="0; url=index.html#{key}">'
            f'<p><a href="index.html#{key}">打开焚天诀 · {escape(label)}</a></p></html>'
        )
        (target / f'volume-{key}.html').write_text(markup, encoding='utf-8')
