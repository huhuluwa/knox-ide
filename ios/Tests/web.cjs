// Optional WebKit / Chromium UI integration test using a temporary filesystem.
// The native bridge is exercised separately in simulator.sh.
const {webkit,chromium}=require('playwright')
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
async function test(){
  const web=process.env.CHROME?chromium:webkit
  const browser=await web.launch({executablePath:process.env.CHROME||web.executablePath()})
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'knox-test-'))
  let stage='write'
  let root=path.join(tmp,'Documents'), exported=null
  fs.mkdirSync(root)
  fs.mkdirSync(path.join(tmp,'shared'))
  const page=await browser.newPage({viewport:{width:1194,height:834},hasTouch:true})
  const errors=[]
  const capture=process.env.CAPTURE
  page.setDefaultTimeout(12000)
  page.on('pageerror',e=>{console.log(e);errors.push(e.message)})
  page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,150))})
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  await page.exposeFunction('knoxTestBridge',async m=>{
    const p=path.resolve(root,m.path||'')
    if(p!==root&&!p.startsWith(root+path.sep))throw Error('invalid path')
    switch(m.op){
      case 'boot': return {stage}
      case 'list': return fs.readdirSync(p,{withFileTypes:true}).map(d=>({name:d.name,dir:d.isDirectory()}))
      case 'read': return {source:fs.readFileSync(p,'utf8'),bom:false}
      case 'mkdir': fs.mkdirSync(p);return true
      case 'create': fs.writeFileSync(p,m.source,{flag:'wx'});return true
      case 'save':
        if(fs.readFileSync(p,'utf8')!==m.previous)throw Error('文件已被外部修改')
        fs.writeFileSync(p,m.source);return true
      case 'folder':root=path.join(tmp,'shared');return 'shared'
      case 'home':root=path.join(tmp,'Documents');return 'Knox IDE'
      case 'import':return {name:'导入.md',source:'测试',bom:false}
      case 'export':exported=m;return true
      default:throw Error('unsupported')
    }
  })
  await page.addInitScript(()=>{window.webkit={messageHandlers:{knox:{postMessage:m=>window.knoxTestBridge(m)}}}})
  async function wait(name){
    for(let i=0;i<145;i++){
      if(fs.existsSync(path.join(root,name)))return
      const e=path.join(root,'test-error.txt')
      if(fs.existsSync(e))throw Error(fs.readFileSync(e,'utf8'))
      await page.waitForTimeout(100)
    }
    throw Error('Missing '+name+' '+(await page.locator('body').innerText()).slice(-480))
  }
  const click=s=>page.locator(s).first().click()
  const saveName=async name=>{await page.locator('#modal input').fill(name);await click('#modal .accent')}
  const opened=async name=>page.locator('.tab.selected').filter({hasText:name}).waitFor()
  try{
    await page.goto(pathToFileURL(path.resolve(__dirname,'../Resources/Web/index.html')).href)
    await wait('written.ok');stage='read';await page.reload();await wait('reopened.ok')
    console.log('Reopen, conflict checks and script engines passed')
    if(capture)await page.screenshot({path:capture+'tablet.png'})
    stage='';await click('#learn');await click('.kc-item:nth-of-type(4)')
    if(capture)await page.screenshot({path:capture+'course.png'})


    await page.locator('.kc-item').nth(2).click()
    await click('.kc-primary')
    await opened('knox-html-03.html')
    await click('.kc-verify')
    await page.locator('.kc-note',{hasText:'0 / 3'}).waitFor()
    await click('.cm-content')
    await page.keyboard.press('Control+a')
    await page.keyboard.insertText('<figure>\n  <img src="stars.svg" alt="夏季大三角">\n  <figcaption>星图</figcaption>\n</figure>')
    await click('.kc-verify')
    await page.locator('.kc-note',{hasText:'3 / 3'}).waitFor()
    await click('#save')
    await page.waitForTimeout(200)
    assert.match(fs.readFileSync(path.join(root,'knox-html-03.html'),'utf8'), /夏季大三角/)
    await page.reload()
    await click('#learn')
    await click('.kc-resume')
    assert.equal(await page.locator('.kc-mark').getAttribute('aria-pressed'), 'true')
    await click('.kc-primary')
    await opened('knox-html-03.html')
    await click('.kc-verify')
    await page.locator('.kc-note',{hasText:'3 / 3'}).waitFor()
    await click('#run')
    await page.frameLocator('iframe').locator('img').waitFor()
    console.log('Integrated chapter -> CodeMirror -> save -> reload -> re-check -> image preview verified.')
    await click('#files');await click('#folder');await page.locator('#workspace',{hasText:'shared'}).waitFor()
    await click('#newFolder');await saveName('中文目录');await page.locator('#crumb',{hasText:'中文目录'}).waitFor()
    await click('#new');await saveName('程序.py');await opened('程序.py')
    await click('.cm-content');await page.keyboard.insertText('print(3+4)')
    await page.waitForTimeout(1200)
    const file=path.join(root,'中文目录','程序.py')
    assert.equal(fs.readFileSync(file,'utf8'),'print(3+4)')
    await click('#run');await page.locator('#output',{hasText:'7'}).waitFor()
    fs.writeFileSync(file,'outside edit')
    await click('.cm-content');await page.keyboard.insertText('0')
    await click('#save');await page.locator('#status.bad').waitFor()
    assert.equal(fs.readFileSync(file,'utf8'),'outside edit')
    await click('#more');await click('#modal .option:has-text("另存")');await saveName('新文件.py')
    await opened('新文件.py');assert.equal(fs.readFileSync(path.join(root,'中文目录','新文件.py'),'utf8').length,11)
    await click('#import');await click('#modal .accent');await opened('导入.md');await click('#export')
    await page.waitForTimeout(100);assert.equal(exported.source,'测试')
    await page.setViewportSize({width:390,height:780})
    await click('#learn')
    assert.ok(await page.evaluate(()=>document.body.scrollWidth<=390))
    if(capture)await page.screenshot({path:capture+'phone.png'})
    assert.deepEqual(errors,[])
    console.log(web.name(),'touch editor, folder, auto-save, external conflict, save as, import, export, layout OK')
  }catch(e){
    console.log((await page.locator('body').innerText()).slice(-630))
    if(capture)await page.screenshot({path:capture+'error.png'})
    throw e
  }finally{await browser.close();fs.rmSync(tmp,{recursive:true,force:true})}
}
test().catch(e=>{console.error(e);process.exitCode=1})
