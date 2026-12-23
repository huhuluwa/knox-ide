import {readFileSync as read, writeFileSync as write, readdirSync, mkdirSync, copyFileSync} from 'node:fs'
import {build} from 'esbuild'
import {Resvg} from '@resvg/resvg-js'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const root=process.env.KNOX_ROOT || '../..'
const raw=path=>read(path,'utf8')
const assets='../Resources/Assets.xcassets', web='../Resources/Web'
mkdirSync(web,{recursive:true})
mkdirSync(assets+'/AppIcon.appiconset',{recursive:true})
const svg=raw(root+'/build/Knox.svg')
write(web+'/Knox.svg',svg)
const png=new Resvg(svg.replace('viewBox="0 0 40 40"','viewBox="0 0 40 40"').replace('<rect','<rect width="40" height="40" fill="#0a161d"/><rect'),{fitTo:{mode:'width',value:1024}}).render().asPng()
write(assets+'/AppIcon.appiconset/Knox.png',png)
const info={author:'xcode',version:1}
write(assets+'/Contents.json',JSON.stringify({info}))
write(assets+'/AppIcon.appiconset/Contents.json', JSON.stringify({images:[{size:'1024x1024',idiom:'universal',platform:'ios',filename:'Knox.png'}],info}))
const result=await build({entryPoints:['index.js'],outfile:web+'/editor.js',target:'safari16',bundle:true,minify:true,metafile:true,legalComments:'eof'})
const notices=['Knox IDE',raw(root+'/LICENSE'),'Strek',raw(root+'/extension/learn/studio/strek/upstream/LICENSE'),raw('../Run/MicroPython-LICENSE.txt')]
const dirs=new Set(Object.keys(result.metafile.inputs).map(path=>path.match(/^node_modules\/(?:@[^/]+\/)?[^/]+/)?.[0]).filter(Boolean))
for(const dir of dirs){
  const file=readdirSync(dir).find(n=>/^licen[sc]e(\.\w+)?$/i.test(n))
  if(!file) throw Error('Missing license '+dir)
  notices.push(dir.slice(13),raw(dir+'/'+file))
}
write(web+'/notices.js','window.knoxNotices='+JSON.stringify(notices.join('\n\n')))
for(const p of ['index.html','style.css','../Courses/course-ui.js','../Courses/course-ui.css','../Courses/courses.js','../Run/runner.js'])
  copyFileSync(p,web+'/'+p.split('/').pop())
