// node test/bay.cjs [独立项目目录]。只读发布文件，拼装出的学习者项目存放在临时目录。
const assert=require('node:assert/strict')
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')
const root=path.resolve(process.argv[2]||path.join(__dirname,'../extension/learn/bay'))
const {all}=require(path.join(root,'chapters.js'))
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'海湾学堂-'))
const shot=async(p,name)=>{
  if(!process.env.NOX_SCREENSHOTS)return
  await p.waitForTimeout(190)
  await p.screenshot({path:path.join(process.env.NOX_SCREENSHOTS,name+'.png')})
}
const href=name=>pathToFileURL(path.join(root,name)).href
async function practice(p){
  await p.locator('#study').click()
  await p.locator('#lab').waitFor()
  let checks=0
  for(const [i,chapter] of all.entries()){
    const {key,solution}=chapter
    assert.equal(await p.locator('#chapters').inputValue(),String(i))
    await p.locator('#hint').click()
    assert.ok((await p.locator('#hintText').innerText()).length>4)
    await p.locator('#hint').click()
    if(i===0){
      await p.locator('#formula').fill('s /')
      await p.locator('#check').click()
      assert.match(await p.locator('#feedback').innerText(),/还没写完/)
      await p.locator('#resetExpr').click()
    }
    await p.locator('#check').click()
    await p.locator('#feedback.wrong').waitFor()
    await p.locator('#answer').click()
    assert.equal(await p.locator('#reference').textContent(),solution)
    await p.locator('#answer').click()
    await p.locator('#formula').fill(solution)
    await p.locator('#formula').press('Control+Enter')
    await p.locator('#feedback.ok').waitFor()
    const count=await p.locator('#rows li').count()
    assert.equal(count,chapter.cases.length)
    checks+=count
    await p.locator('#original').click();await p.locator('#mine').click()
    await p.locator('#dial').press('ArrowRight')
    assert.equal(await p.locator('#lessonView').textContent(),'我的公式')
    await p.waitForFunction(()=>document.getElementById('telemetry').textContent.length>0)
    await shot(p,'lab-'+key)
    console.log(i+1,key,await p.locator('#telemetry').textContent(),count)
    if(i<all.length-1)await p.locator('#next').click()
  }
  assert.equal(await p.locator('#units').textContent(),'14 / 14')
  await p.locator('#graduate').waitFor()
  await p.reload()
  await p.locator('#study').click()
  assert.equal(await p.locator('#units').textContent(),'14 / 14')
  assert.equal(await p.locator('#formula').inputValue(),all.at(-1).solution)
  await p.locator('#leave').click()
  console.log('14 份起始作答未通过，'+checks+' 组解题检查通过，重载恢复课程、草稿和进度。')
}
async function build(p){
  await p.goto(href('搭建指南.html'))
  const html=await p.locator('#template').textContent(),parts=[]
  for(let i=1;i<=6;i++){
    assert.equal(await p.locator('#progress').textContent(),i+' / 6')
    parts.push(await p.locator('#example').textContent())
    if(i===1||i===4||i===6)await shot(p,'step'+i)
    if(i<6)await p.locator('#after').click()
  }
  await p.locator('#miniReset').click()
  await p.keyboard.down('ArrowLeft');await p.waitForTimeout(170);await p.keyboard.up('ArrowLeft')
  await p.waitForFunction(()=>parseInt(document.getElementById('miniStatus').textContent)>2)
  fs.writeFileSync(path.join(tmp,'我的游戏.html'),html)
  fs.writeFileSync(path.join(tmp,'my.js'),parts.join('\n\n'))
  fs.copyFileSync(path.join(root,'three.min.js'),path.join(tmp,'three.min.js'))
  await p.goto(pathToFileURL(path.join(tmp,'我的游戏.html')).href)
  await p.waitForFunction(()=>document.getElementById('score')?.textContent?.startsWith('抵达'),null,{timeout:26000})
  const result=await p.locator('#score').textContent()
  assert.match(result,/5 \/ 9/)
  await shot(p,'built')
  console.log('从页面读取并顺序拼接六段代码，独立目录离线打开，直行结果',result)
  await p.goto(href('第一条栈道.html'))
  await p.locator('#miniReset').click()
  await p.waitForFunction(()=>parseInt(document.getElementById('miniStatus').textContent)>1)
  console.log('随附 75 米项目加载、启动与移动通过。')
}
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true})
  try{
    const p=await browser.newPage({viewport:{width:1360,height:825}})
    p.setDefaultTimeout(4500)
    const errors=[]
    p.on('pageerror',e=>errors.push(e.stack))
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    p.on('request',r=>{if(!r.url().startsWith('file:'))errors.push('非文件请求 '+r.url().slice(0,54))})
    await p.context().setOffline(true)
    await p.goto(href('index.html'))
    const route=await p.evaluate(()=>{
      const road=makeRoad(THREE,Rules,BayRace,Art)
      const distance=road.curve.getLength()
      let offset=0,tilt=0
      for(let s=0;s<distance-1;s++){
        const f=road.frame(s)
        offset=Math.max(offset,Math.abs(f.p.distanceTo(road.frame(s+1).p)-1))
        tilt=Math.max(tilt,Math.abs(f.r.dot(f.f)),Math.abs(f.up.dot(f.f)))
      }
      return {distance,offset,tilt,total:Routes.courses[0].total,revision:THREE.REVISION}
    })
    assert.equal(route.revision,'180')
    assert.ok(Math.abs(route.distance-750)<1e-6&&route.tilt<1e-8&&route.offset<.01)
    assert.deepEqual(await p.locator('[data-total]').allTextContents(),Array(2).fill(String(route.total)))
    console.log('赛道弧长与逐米取样',route)
    await practice(p)
    await build(p)
    assert.deepEqual(errors,[])
    console.log('无页面报错或外部请求。')
  }finally{await browser.close();fs.rmSync(tmp,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1})
