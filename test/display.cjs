// 仅操作独立用户配置内的首页，不发送模型请求。
const assert=require('node:assert/strict')
const {launch,shot,wait,stop}=require('./learn-desktop.cjs')
async function run(){
  const {app,w,f,btn}=await launch()
  const contrast=process.env.THEME?.includes('High Contrast')
  const theme=(contrast?'contrast-':'')+(process.env.THEME?.includes('Light')?'light':'dark')
  const home=f.locator('body'),draft=f.locator('#draft'),dialog=f.locator('#settings')
  const controls=['pickSource','pickModel','pickEffort']
  const values=()=>Promise.all(controls.map(action=>btn(action).innerText()))
  const initial=await values()
  if(contrast)assert.match(await home.getAttribute('class'),/vscode-high-contrast/)
  const glint=f.locator('.glint').first()
  const animation=()=>glint.evaluate(el=>getComputedStyle(el).animationName)
  await shot(theme+'-home')
  await w.emulateMedia({reducedMotion:'reduce'})
  await wait(220)
  assert.equal(await animation(),'none')
  await w.emulateMedia({reducedMotion:'no-preference'})
  await wait(220)
  if(!await home.evaluate(el=>el.classList.contains('vscode-reduce-motion')))assert.equal(await animation(),'drift')
  console.log(theme,'减少动效时关闭动画，重置后遵循工作台设置')
  const sentinel='保留这一段未发送的草稿。\n第二行 123 ✓'
  await draft.fill(sentinel)
  for(const name of controls){
    await btn(name).click()
    await dialog.waitFor()
    const option=f.locator('#options button').first()
    await option.waitFor()
    await option.press('ArrowDown')
    assert.equal(await f.locator('#options button:focus').count(),1)
    await w.keyboard.press('Escape')
    await dialog.waitFor({state:'hidden'})
    assert.deepEqual(await values(),initial)
    assert.equal(await draft.inputValue(),sentinel)
  }
  console.log(theme,'三个菜单的方向键、Esc 取消、型号、强度和多行草稿通过')
  await draft.fill('')
  for(const [width,height,zoom=1] of [[1320,856],[860,740],[580,656],[400,566],[1280,800,1.5],[1920,1080,1.5]]){
    const factor=await app.evaluate(({BrowserWindow},[x,y,z])=>{
      const b=BrowserWindow.getAllWindows().find(b=>b.isVisible())
      b.setSize(x,y)
      b.webContents.setZoomFactor(z)
      return b.webContents.getZoomFactor()
    },[width,height,zoom])
    assert.ok(Math.abs(factor-zoom)<.01)
    await wait(300)
    const [inner,scroll]=await home.evaluate(el=>[el.clientWidth,el.scrollWidth])
    assert.equal(scroll,inner)
    for(const action of controls){
      const {left,right,width:w}=await btn(action).evaluate(n=>n.getBoundingClientRect().toJSON())
      assert.ok(w>24 && left>=-1 && right<=inner+1,action+' '+width)
    }
    if(width===400)await shot(theme+'-narrow')
    if(zoom>1){
      assert.ok(inner<width*.75)
      await btn('pickEffort').click()
      const max=f.locator('#options [data-value="max"]')
      await max.scrollIntoViewIfNeeded()
      await max.focus()
      const visible=await max.evaluate(el=>{
        const rect=el.getBoundingClientRect(),hit=document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2)
        const dlg=el.closest('dialog').getBoundingClientRect()
        return el.contains(hit)&&dlg.left>=-1&&dlg.right<=innerWidth+1&&dlg.top>=-1&&dlg.bottom<=innerHeight+1
      })
      assert.ok(visible,'强度弹窗需要在屏幕内，Max 选项可以命中')
      if(width===1280&&process.env.NOX_SCREENSHOTS){
        await wait(300)
        const png=await app.evaluate(async({BrowserWindow})=>(await BrowserWindow.getAllWindows().find(b=>b.isVisible()).capturePage()).toPNG().toString('base64'))
        require('node:fs').writeFileSync(require('node:path').join(process.env.NOX_SCREENSHOTS,theme+'-zoom.png'),Buffer.from(png,'base64'))
      }
      await w.keyboard.press('Escape')
      await dialog.waitFor({state:'hidden'})
    }
    console.log(theme,width,'×',height,zoom*100+'%','内容宽度',inner,'无横向溢出，三个按钮均在窗口内')
  }
}
run().catch(e=>{console.error(e.message.slice(0,520));process.exitCode=1}).finally(stop)

