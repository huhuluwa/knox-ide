"""Run npm ci --ignore-scripts first. ESBUILD may point to an esbuild 0.25.10 binary."""
import os,pathlib,subprocess,json,sys
here=pathlib.Path(__file__).resolve().parent
dest=here.parents[1]/'extension/vendor'
deps=pathlib.Path(sys.argv[1]).resolve() if len(sys.argv)>1 else here
bin=os.environ.get('ESBUILD','esbuild')
subprocess.run([bin,'--bundle','--platform=node','--main-fields=module,main','--format=cjs','--minify','--outfile='+str(dest/'html.min.js')],cwd=deps,input=b'export {Parser} from "htmlparser2"; export {jsonrepair} from "jsonrepair"',check=True)
lock=json.loads((here/'package-lock.json').read_text())
with (dest/'html.LICENSE').open('w') as out:
    for name,info in lock['packages'].items():
        if name:
            directory=deps/name
            print(directory.name,info['version'],file=out)
            print(next(directory.glob('LICENSE*')).read_text(),file=out)
