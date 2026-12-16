// 在已装有三门工具链的 Mac 上运行。--examples 会把三个验证过的样例写入 examples/三维作品。
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')
const {languages,course}=require('../extension/learn/lessons')
const {run}=require('../extension/learn/run')
const {saveProject}=require('../extension/learn/site')
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'砺石项目-'))
const selected={c:'ring',python:'wave',rust:'sphere'}
async function check(lang){
  const list=course(lang)
  let checks=0,site
  for(const lesson of list){
    const result=await run(lang,lesson,lesson.solution)
    assert.ok(result.passed,lang+' '+lesson.id+' '+result.summary)
    assert.equal(result.warnings||'','')
    checks+=lesson.tests.length||1
    assert.equal((await run(lang,lesson,lesson.starter)).passed,false,lang+' '+lesson.id+' 的起始代码意外通过')
    if(lesson.id===selected[lang]){
      const out=saveProject(dir,{lang,lesson,code:lesson.solution,points:result.points,drafts:{}})
      site={out,lesson,count:result.points.length}
    }
  }
  console.log(languages[lang].name,list.length+' 课，'+checks+' 项检查通过，全部起始代码能提示未通过')
  return site
}
async function verify(browser,{out,lesson,count}){
  const page=await browser.newPage({viewport:{width:1280,height:800},reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())})
  await page.context().setOffline(true)
  await page.goto(pathToFileURL(path.join(out,'index.html')).href)
  const canvas=page.locator('canvas')
  const pause=page.locator('#pause')
  const snap=async()=>{await page.waitForTimeout(100);return canvas.evaluate(c=>c.toDataURL())}
  assert.equal(await pause.textContent(),'播放')
  assert.equal(await page.evaluate(()=>points.length),count)
  // DOM load may finish before the first animation frame, especially during builds.
  await page.waitForFunction(()=>{
    const c=document.querySelector('canvas')
    return c.width&&c.height&&c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(x=>x>0)
  },null,{timeout:4000})
  const a=await snap()
  await canvas.focus()
  await page.keyboard.press('ArrowRight')
  const turned=await snap()
  assert.notEqual(a,turned)
  await page.keyboard.press('-')
  assert.notEqual(turned,await snap())
  await page.keyboard.press('0')
  assert.equal(a,await snap())
  await page.mouse.move(640,400);await page.mouse.down();await page.mouse.move(760,480,{steps:8});await page.mouse.up()
  const b=await snap()
  assert.ok(a!==b)
  await page.mouse.wheel(0,-240)
  assert.ok(b!==await snap())
  await canvas.dblclick()
  assert.ok(a===await snap())
  await pause.click()
  assert.ok(a!==await snap())
  await pause.click()
  await page.locator('#reset').click()
  if(process.env.NOX_SCREENSHOTS)await page.screenshot({path:path.join(process.env.NOX_SCREENSHOTS,lesson.id+'-site.png')})
  await page.setViewportSize({width:375,height:720})
  await page.locator('#in').click()
  await page.locator('#out').click()
  await page.locator('#reset').click()
  assert.equal(await page.evaluate(()=>document.body.scrollWidth<=innerWidth),true)
  assert.deepEqual(errors,[])
  await page.close()
  console.log(lesson.project,count+' 点，离线打开、键盘、拖动、缩放、复位、暂停、窄屏检查通过')
  const target=path.resolve(__dirname,'../examples/三维作品',lesson.project)
  if(process.argv.includes('--examples')){
    fs.mkdirSync(path.dirname(target),{recursive:true})
    fs.cpSync(out,target,{recursive:true,force:false,errorOnExist:true})
  }else{
    for(const file of fs.readdirSync(out))assert.deepEqual(fs.readFileSync(path.join(target,file)),fs.readFileSync(path.join(out,file)),lesson.project+' '+file)
    console.log(lesson.project,'随附网页、源码和说明与本机重新导出的内容一致')
  }
}
;(async()=>{
  const sites=await Promise.all(Object.keys(languages).map(check))
  // 复位前后逐字节比较 PNG，固定 2D 绘制方式，避免连续读回时切换光栅化后端。
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-accelerated-2d-canvas']})
  try{
    for(const site of sites)await verify(browser,site)
    const page=await browser.newPage()
    const guide=fs.readFileSync(path.join(sites[0].out,'说明.md'),'utf8')
    await page.setContent(guide.split('```html\n')[1].split('```')[0])
    assert.equal(await page.evaluate(()=>points.length),120)
    await page.mouse.move(310,180);await page.mouse.down();await page.mouse.move(430,240);await page.mouse.up()
    assert.ok(await page.evaluate(()=>angle>0))
    await page.locator('canvas').dblclick()
    assert.equal(await page.evaluate(()=>angle),0)
    console.log('网页拆解四段代码连成的独立页面可拖动、复位')
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>fs.rmSync(dir,{recursive:true,force:true}))
