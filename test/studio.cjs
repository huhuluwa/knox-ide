'use strict'
const {chromium}=require('playwright'),path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict'),os=require('node:os'),{pathToFileURL}=require('node:url')
const {page}=require('../extension/learn/studio/page'),{builtins}=require('../extension/learn/studio/catalog')
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nox-classes-')),out=process.env.NOX_SCREENSHOTS
async function verify(){
  const file=path.join(dir,'index.html')
  fs.writeFileSync(file,page(builtins))
  const browser=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'})
  try{
    const p=await browser.newPage({viewport:{width:1360,height:940}})
    const errors=[]
    const shot=async name=>{if(out)await p.screenshot({path:path.join(out,name+'.png'),fullPage:true})}
    p.on('pageerror',err=>errors.push(err.message));p.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,210));errors.push(m.text().slice(0,140))}})
    p.on('dialog',d=>d.accept())
    p.setDefaultTimeout(4000)
    await p.goto(pathToFileURL(file).href)
    await p.locator('.feature').waitFor()
    await shot('overview')
    const btn=(act,id)=>p.locator('[data-do="'+act+'"]'+(id!=null?'[data-id="'+id+'"]':'')).first()
    const results=p.locator('#results')
    let passed=0
    for(const c of builtins.filter(c=>['js','html'].includes(c.id))){
      await btn('view',c.id).click()
      await btn('demo',c.id).click()
      const app=p.frameLocator('#app')
      if(c.id==='js'){
        await app.locator('#itemBAY').click()
        await app.locator('#submit').click()
        assert.match(await app.locator('#held').textContent(),/10 股/)
      }else{
        await app.locator('#nickname').fill('海风')
        await app.locator('#date').fill('2026-08-12')
        await app.locator('#date').press('Tab')
        await app.locator('body').evaluate(()=>document.fonts.ready.then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))))
        await app.locator('[type=submit]').click()
        const ticket=app.locator('#ticket')
        try{await ticket.filter({hasText:'海风'}).waitFor({timeout:3000})}catch(e){
          console.error('预览状态',await ticket.evaluate(t=>[document.querySelector('form').checkValidity(),...Array.from(document.querySelectorAll('input'),x=>[x.id,x.value,x.validationMessage]),t.textContent]))
          await shot('form-failure');throw e
        }
        assert.match(await ticket.textContent(),/海风/)
      }
      await btn('close').click()
      for(let i=0;i<c.chapters.length;i++){
        const x=c.chapters[i]
        if(!x.kind)continue
        await p.locator('.toc .toc-link[data-id="'+i+'"]').click()
        async function test(src){
          await p.fill('#draft',src);await btn('run').click()
          await p.waitForFunction(()=>!document.getElementById('results').textContent.includes('正在检查'))
          return results.textContent()
        }
        const n=(x.cases||x.checks).length
        if(i===0){
          const bad=await test(x.starter)
          assert.ok(!bad.startsWith('通过 '+n+' / '+n),x.title+' 空答案误过')
          if(x.kind==='js')assert.match(await test('function yuan(){while(true){}}'),/2 秒/)
        }
        const text=await test(x.solution)
        assert.ok(text.startsWith('通过 '+n+' / '+n),x.title+' '+text)
        passed+=n
        if(i===2)await shot(c.id+'-chapter')
        if(await p.locator('#vary').count()){
          const before=await p.innerHTML('#plot')
          await p.locator('#vary').press('End')
          assert.notEqual(await p.innerHTML('#plot'),before)
        }
        if(x.kind==='html'&&i===2)assert.ok(await p.frameLocator('#preview').locator('img').evaluate(el=>el.naturalWidth>0))
      }
      const download=p.waitForEvent('download')
      await btn('zip').click()
      const file=await download
      assert.ok(fs.statSync(await file.path()).size>5000)
      await btn('home').click()
    }
    await p.setViewportSize({width:390,height:840})
    for(const c of builtins){
      await btn('view',c.id).click()
      const overflow=await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth)
      assert.ok(!overflow,'小屏目录溢出 '+c.id)
      await p.locator('.overview-list button').last().click()
      assert.ok(!await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),'小屏正文溢出 '+c.id)
      await btn('home').click()
    }
    console.log('JavaScript 和 HTML 判题通过 '+passed+' 项，含两项成品实操、下载与八条窄屏路线。')
    assert.deepEqual(errors,[])
  }finally{await browser.close();fs.rmSync(dir,{recursive:true,force:true})}
}
verify().catch(e=>{console.error(e);process.exitCode=1})
