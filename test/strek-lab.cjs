'use strict'
// 离线阅读器、真实源码和原生工程下载。
const {chromium}=require('playwright'),path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict'),os=require('node:os'),{pathToFileURL}=require('node:url')
const studio=path.resolve(__dirname,'../extension/learn/studio')
const c=require(studio+'/strek')
const {page}=require(studio+'/page')
const {builtins}=require(studio+'/catalog')
const {source}=require(studio+'/files')
const {draw}=require(studio+'/figures')
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'nox-strek-')),out=process.env.NOX_SCREENSHOTS
async function verify(){
  const file=path.join(tmp,'index.html')
  fs.writeFileSync(file,page([c]))
  const files=source(c)
  for(const x of c.chapters)for(let i=0;i<=100;i++){
    const d=draw(c,x,i)
    assert.ok(d&&!/NaN|undefined|Infinity/.test(d),x.title)
  }
  const browser=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'})
  try{
    const p=await browser.newPage({viewport:{width:1380,height:950}})
    const errors=[]
    const shot=async name=>{if(out)await p.screenshot({path:path.join(out,name+'.png'),fullPage:true})}
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,190))})
    p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('非离线资源 '+r.url())})
    p.setDefaultTimeout(6000)
    const btn=(act,id)=>p.locator('[data-do="'+act+'"]'+(id==null?'':'[data-id="'+id+'"]')).first()
    const dl=async(act,id)=>{
      const [d]=await Promise.all([p.waitForEvent('download'),btn(act,id).click()])
      return [d.suggestedFilename(),fs.readFileSync(await d.path())]
    }
    const fit=async()=>assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth+1),'页面横向溢出')
    await p.goto(pathToFileURL(file).href)
    await p.locator('.overview').waitFor()
    assert.equal(await p.locator('.overview .strek-link').first().getAttribute('href'),c.sources[1])
    assert.equal(await p.locator('.research a').count(),6)
    assert.equal(await p.locator('.overview-list .toc-link').count(),22)
    await p.locator('.showcase summary').click()
    await p.waitForFunction(()=>document.querySelector('.showcase img').naturalWidth===960)
    assert.equal(await p.locator('.showcase img').getAttribute('src'),'data:image/gif;base64,'+files['Strek/upstream/docs/assets/strek-showcase.gif'].toString('base64'))
    await p.locator('.showcase summary').click()
    await p.locator('.follow summary').click()
    await p.locator('.stages img').evaluateAll(imgs=>Promise.all(imgs.map(img=>img.decode())))
    await shot('strek-offline');await fit()
    for(let i=0;i<3;i++){
      const [name,blob]=await dl('stage',i)
      assert.equal(name,c.artwork[i]+'.strek.json')
      assert.deepEqual(blob,files['Strek/art/'+name])
      const doc=JSON.parse(blob)
      assert.equal(doc.nodes.length,[4,5,8][i])
    }
    const [,zip]=await dl('zip')
    assert.deepEqual(zip,require(studio+'/zip')(files))
    assert.deepEqual(JSON.parse((await dl('json'))[1]),JSON.parse(JSON.stringify(c)))
    for(const [i,x] of c.chapters.entries()){
      await btn('chapter',i).click()
      const lesson=p.locator('.lesson')
      assert.equal(await lesson.locator('h1').textContent(),x.title)
      assert.equal(await lesson.locator('.source-view a').getAttribute('href'),x.origin)
      assert.equal(await lesson.locator('.src-line').count(),x.last-x.first+1)
      assert.equal(+(await lesson.locator('.src-line i').first().textContent()),x.first)
      const a=await p.locator('#plot').innerHTML()
      await p.locator('#vary').focus()
      await p.keyboard.press('Home')
      await p.keyboard.press('End')
      const b=await p.locator('#plot').innerHTML()
      await p.keyboard.press('Home')
      const z=await p.locator('#plot').innerHTML()
      assert.ok(a&&b!==z,x.title)
      if(i===11){
        await p.locator('#vary').press('End')
        await shot('strek-source')
      }
      await btn('complete').click()
      await fit()
    }
    await p.reload();await p.locator('.lesson').waitFor()
    assert.match(await p.locator('.contents .progress').textContent(),/22 \/ 22/)
    await p.setViewportSize({width:390,height:844})
    for(const x of [21,7,15]){
      await p.goto(pathToFileURL(file).href+'#strek/'+(x+1));await p.reload()
      await p.locator('.lesson').waitFor()
      await fit()
      if(x===7)await shot('strek-mobile')
    }
    fs.writeFileSync(path.join(tmp,'all.html'),page(builtins))
    await p.goto(pathToFileURL(path.join(tmp,'all.html')).href)
    await p.locator('.feature').waitFor()
    await p.locator('#filter').fill('Strek')
    await btn('view','strek').last().click()
    await p.locator('.overview').waitFor()
    await fit()
    assert.deepEqual(errors,[])
    console.log('PASS · 离线单册与合订页面，6 项调研，3 份原生稿，22 个源码片段，2222 组图解参数，进度、手机、ZIP 和 JSON 下载')
  }finally{await browser.close()}
}
verify().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>fs.rmSync(tmp,{recursive:true,force:true}))
