'use strict'
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright')
const {builtins}=require('../extension/learn/studio/catalog'),{source,bayKit}=require('../extension/learn/studio/files')
const {all}=require('../extension/learn/bay/chapters')
const base=fs.mkdtempSync(path.join(os.tmpdir(),'nox-offline-kit-'))
const save=(id,files)=>{
  const root=path.join(base,id)
  fs.mkdirSync(root,{recursive:true})
  for(const [name,data] of Object.entries(files)){
    const file=path.join(root,name)
    fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,data)
  }
  return root
}
async function test(){
  const browser=await chromium.launch({channel:'chrome',args:['--enable-webgl']})
  try{
    const p=await browser.newPage({viewport:{width:1420,height:930},deviceScaleFactor:1})
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('非离线资源 '+r.url())})
    p.on('dialog',d=>d.accept())
    p.setDefaultTimeout(12000)
    await p.context().setOffline(true)
    const shot=async name=>{if(process.env.NOX_SCREENSHOTS)await p.screenshot({path:path.join(process.env.NOX_SCREENSHOTS,name+'.png'),fullPage:true})}
    const open=async file=>p.goto(pathToFileURL(file).href)
    for(const c of builtins){
      const root=save(c.id,source(c))
      if(['c','python','rust'].includes(c.id)){
        const html=fs.readdirSync(root+'/作品',{recursive:true}).filter(s=>s.endsWith('html'))
        assert.equal(html.length,4)
        for(const name of html){
          await open(root+'/作品/'+name)
          await p.locator('#sky').waitFor()
          await p.locator('#pause').click()
        }
        console.log(c.id+' 已打开四个导出的粒子网站')
      }
      if(c.id==='js'){
        await open(root+'/完整项目/index.html')
        const price=Number(await p.innerText('#price'))
        const total=await p.locator('#metrics strong').first().innerText()
        await p.click('#submit')
        assert.equal(await p.locator('#metrics strong').first().innerText(),total)
        await p.click('#sell');await p.fill('#size','11');await p.click('#submit')
        assert.match(await p.innerText('#notice'),/持股不足/)
        await p.click('#step');await p.fill('#size','5');await p.click('#submit')
        assert.equal(await p.innerText('#held'),'5 股')
        await p.reload()
        assert.equal(await p.innerText('#held'),'5 股');assert.equal(await p.innerText('#count'),'2 笔')
        await p.click('[data-n="25"]')
        await p.locator('#chart').hover({position:{x:120,y:80}})
        await shot('trades')
        const pending=p.waitForEvent('download');await p.click('#download')
        const csv=fs.readFileSync(await (await pending).path(),'utf8')
        assert.equal(csv.split('\r\n').length,3)
        assert.match(csv,/买入/);assert.match(csv,/卖出/)
        await p.click('#itemNOVA')
        assert.equal(await p.innerText('#held'),'0 股')
        await p.selectOption('#speed','320');const t=await p.innerText('#now')
        await p.click('#play')
        await p.waitForFunction(t=>document.querySelector('#now').innerText!==t,t)
        await p.click('#play');await p.click('#reset')
        assert.equal(await p.innerText('#count'),'0 笔')
        assert.equal(Number(await p.innerText('#price')),price)
        console.log('潮汐盘 · 买卖、总值、拒绝超卖、恢复、CSV 三行、时钟与重放通过')
      }
      if(c.id==='html'){
        await open(root+'/完整项目/index.html')
        assert.equal(await p.locator('form').evaluate(f=>f.checkValidity()),false)
        await p.fill('#nickname','夏夜')
        await p.fill('#date','2027-07-22');await p.fill('#count','7')
        assert.equal(await p.locator('form').evaluate(f=>f.checkValidity()),false)
        await p.fill('#count','3');await p.check('[value=牛郎星]');await p.click('[type=submit]')
        assert.match(await p.innerText('#ticket'),/3 人 · 寻找牛郎星/)
        assert.ok(await p.locator('img').evaluate(i=>i.naturalWidth>0))
        await shot('card-result')
        const file=await p.pdf({format:'A4'});assert.ok(file.length>25000)
        await p.fill('#count','1')
        assert.equal(await p.innerText('#ticket'),'')
        console.log('海岸观星夜 · 输入约束、星图、活动卡、打印和修改后失效通过')
      }
      if(c.id==='bay'){
        const valid=Object.fromEntries(all.map(t=>[t.key,t.solution]))
        for(const [i,drafts,n] of [[0,{},0],[1,{...valid,fraction:'s'},13],[2,valid,14]]){
          const sub=save('kit'+i,bayKit(drafts))
          await open(sub+'/index.html')
          await p.locator('#loading').waitFor({state:'hidden'})
          assert.match(await p.innerText('#logicStatus'),new RegExp('自写公式 '+n+' / 14'))
          assert.equal(await p.evaluate(()=>Rules.fraction(375,750)),0.5)
          if(i===1)assert.match(await p.innerText('#logicStatus'),/有误/)
          if(i===2){
            await shot('student-bay')
            assert.equal(await p.evaluate(()=>Rules.fraction.toString()!==Chapters.all[0].solution&&Rules.advance(10,20,.5)===20),true)
            await p.click('#study');await p.locator('#lab').waitFor()
            await p.fill('#formula','s / length');await p.click('#check')
          }
        }
        console.log('海湾逻辑包 · 全留空、错一题、全 14 题接入与实验室运行通过')
      }
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close();fs.rmSync(base,{recursive:true,force:true})}
}
test().catch(e=>{console.error(e);process.exitCode=1})
