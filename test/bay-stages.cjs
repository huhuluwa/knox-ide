// 固定画面时钟用于可重复的输入测试。只从物理模块读取位置，操作通过按键和按钮送入。
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict'),path=require('node:path')
const html=process.argv[2]||path.resolve(__dirname,'../extension/learn/bay/index.html')
const snaps=process.env.NOX_SCREENSHOTS
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true})
 try{
  const p=await browser.newPage({viewport:{width:1280,height:780},deviceScaleFactor:1})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,240))})
  p.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url().slice(0,150))})
  await p.context().setOffline(true)
  await p.addInitScript(()=>{
    let ms=0,queue=[]
    window.requestAnimationFrame=f=>queue.push(f)
    window.framesOfGame=(n,hz=30)=>{
      for(let i=0;i<n;i++){
        ms+=1000/hz
        queue.splice(0).forEach(f=>f(ms))
      }
    }
  })
  await p.addInitScript({path:path.resolve(__dirname,'bay-pilot.js')})
  await p.goto(pathToFileURL(html).href)
  const snap=async n=>{if(snaps)await p.screenshot({path:path.join(snaps,n+'.png')})}
  const click=id=>p.evaluate(id=>document.querySelector('#'+id).click(),id)
  const mode=()=>p.evaluate(()=>document.body.dataset.mode)
  const draw=n=>p.evaluate(n=>framesOfGame(n),n)
  await p.evaluate(()=>{
    const fresh=BayRace.fresh
    BayRace.fresh=l=>(window.player=fresh(l))
    const key=(code,on)=>document.getElementById('ocean').dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code,bubbles:true,cancelable:true}))
    window.driveTo=distance=>{
      let mask=0
      for(let i=0;i<2100&&player.s<distance&&document.body.dataset.mode==='play';i++){
        const cmd=autoPilot(player)
        if(mask!==cmd.turn){
          if(mask)key(mask>0?'ArrowRight':'ArrowLeft',false)
          if(cmd.turn)key(cmd.turn>0?'ArrowRight':'ArrowLeft',true)
          mask=cmd.turn
        }
        if(cmd.jump){key('Space',true);key('Space',false)}
        if(cmd.boost){key('ShiftLeft',true);key('ShiftLeft',false)}
        framesOfGame(1)
      }
      if(mask)key(mask>0?'ArrowRight':'ArrowLeft',false)
      return [player.level.id,player.s,player.stars,player.rings,player.medal,player.crash?.at]
    }
  })
  await draw(4)
  await snap('首页')
  await click('levels');await snap('选关')
  const stages=await p.locator('#stages button').count()
  assert.ok(stages>=6)
  await click('stages [data-id="1"]');await click('start');await draw(68)
  assert.equal(await mode(),'play')
  await draw(92);await snap('预警')
  for(let i=0;i<38&&await mode()==='play';i++)await draw(1)
  assert.equal(await mode(),'crash')
  await draw(7);await snap('撞击')
  await draw(24);assert.equal(await mode(),'failed');await snap('失败')
  const failedAt=await p.evaluate(()=>player.s)
  await draw(10)
  assert.equal(await p.evaluate(()=>player.s),failedAt)
  assert.equal(await p.evaluate(()=>Object.keys(Bay.save.scores).length),0)
  console.log('直行碰撞后冻结里程',failedAt.toFixed(2),'未写入成绩。')
  await click('retry');await draw(21)
  assert.equal(await mode(),'play')
  for(let i=1;i<=6;i++){
    if(i!==1){await click('nextCourse');await draw(66)}
    await p.evaluate(()=>{window.autoPilot=pilot(player.level)})
    let stat
    const marks=[[54,119,188],[47,180,191],[39,73,171],[54,185,310],[151,351,512],[283,424,706]][i-1]
    for(const distance of [...marks,999]){
      stat=await p.evaluate(s=>driveTo(s),distance)
      if(distance!==999)await snap('关'+i+'-'+distance)
    }
    console.log('完赛',...stat.slice(0,5),stat[5]||'')
    assert.equal(stat[0],i)
    assert.equal(stat[4],'金翼',JSON.stringify(stat))
    await draw(58)
    assert.equal(await mode(),'results')
    await snap('通关'+i)
  }
  await click('back');await draw(4)
  await p.reload();await draw(4)
  assert.equal(await p.locator('#wins').textContent(),'6 / 6')
  assert.match(await p.locator('#courseName').innerText(),/总决赛/)
  await click('levels');await snap('进度')
  assert.equal(await p.locator('#stages button b').filter({hasText:'金翼　'}).count(),6)
  assert.deepEqual(errors,[])
  console.log('完成 6 / 6，重载保留每关纪录、奖牌和所选关卡。无脚本异常或外部请求。')
 }finally{await browser.close()}
})().catch(e=>{console.error(e.stack);process.exitCode=1})

