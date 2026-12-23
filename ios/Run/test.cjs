'use strict'
const { chromium, webkit } = require('playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const {pathToFileURL} = require('node:url')
const fixture = path.resolve(__dirname, '.fixture-' + process.pid + '.html')
const csp = "default-src 'none'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; worker-src blob:; child-src blob:; frame-src 'self' data: blob:; connect-src 'none'; base-uri 'none'; form-action 'none'; object-src 'none'"
async function test(engine,options) {
  const browser = await engine.launch(options)
  try {
    const page = await browser.newPage()
    page.setDefaultTimeout(5000)
    const remote = []
    page.on('request', req => { if (/^https?:/.test(req.url())) remote.push(req.url()) })
    if (process.env.DEBUG_RUN) page.on('pageerror', e => console.log('page error', e.message.slice(0,300)))
    if (process.env.DEBUG_RUN) page.on('console', msg => console.log(msg.type(),msg.text().slice(0,300)))
    await page.goto(pathToFileURL(fixture).href)
    const run = async (...args) => {
      const result = await page.evaluate(args=>window.KnoxRun.run(...args), args)
      console.log(engine.name(),args[0],result.ok,result.output.slice(0,80).trim())
      return result
    }
    assert.deepEqual(await run('a.js', 'console.log("你好", 5 + 6, prompt())', {stdin:'abc'}),{ok:true,output:'你好 11 abc\n'})
    assert.equal((await run('a.js','const x = ;')).ok,false)
    assert.equal((await run('a.js','console.log(typeof window); await Promise.resolve(); console.log(2)')).output,'undefined\n2\n')
    const py = await run('路/main.py','import sys\nprint("Hello", sys.argv, input(),input())\nwith open("测试.txt","w") as f:\n f.write("中文你好")\nprint(open("测试.txt").read())',{argv:[12],stdin:'Knox\r\n砺石\n'})
    assert.deepEqual(py,{ok:true,output:"Hello ['main.py', '12'] Knox 砺石\n中文你好\n",generated:{'测试.txt':'中文你好'}})
    assert.equal((await run('a.py','print(open("测试.txt").read())',{files:{'测试.txt':'abc'}})).output, 'abc\n')
    assert.equal((await run('a.py','print(open("测试.txt").read())')).ok,false)
    assert.equal((await run('a.py','print("ok"*40000)')).output.length,80001)
    assert.match((await run('a.py', 'print(1/0)')).output,/ZeroDivisionError/)
    assert.equal((await run('a.rs','fn main() {}')).ok,false)
    const doc = await run('index.html','<html><head><link rel="stylesheet" href="./style.css"></head><body><h1>Test</h1><script src="card.js"></script><img src="stars.svg"></body></html>',{files:{'card.js':'document.querySelector("h1").textContent="星图"','stars.svg':'<svg xmlns="http://www.w3.org/2000/svg" width="36" height="24"/>','style.css':'h1{color:tomato}'}})
    await page.evaluate(html=>{
      const f=document.createElement('iframe')
      f.setAttribute('sandbox','allow-scripts allow-forms')
      f.srcdoc=html
      document.body.append(f)
    },doc.html)
    const stamp = page.frameLocator('iframe').locator('h1')
    await stamp.waitFor({timeout:3000})
    assert.equal(await stamp.textContent(),'星图')
    assert.equal(await stamp.evaluate(el=>getComputedStyle(el).color),'rgb(255, 99, 71)')
    assert.equal(await page.frameLocator('iframe').locator('img').evaluate(el=>el.decode().then(()=>el.naturalWidth)),36)
    // Exercise complete upstream demos when the course build is available.
    const bundle = path.resolve(__dirname, '../Courses/courses.js')
    if (fs.existsSync(bundle)) {
      require(bundle)
      async function show(name, source) {
        const item = await run(name, source)
        await page.evaluate(html => {
          const prev = document.querySelector('iframe')
          const frame = document.createElement('iframe')
          frame.setAttribute('sandbox', 'allow-scripts allow-forms')
          frame.srcdoc = html
          prev.replaceWith(frame)
        }, item.html)
        return page.frameLocator('iframe')
      }
      const card = await show('knox-html-demo.html', KnoxCourses.demos.html)
      await card.locator('[name=nickname]').fill('小海')
      await card.locator('[name=date]').fill('2026-12-23')
      await card.locator('form button[type=submit]').click()
      assert.match(await card.locator('#ticket').innerText(),/小海/)
      const quotes = await show('knox-js-demo.html',KnoxCourses.demos.js)
      await quotes.locator('#chart path').first().waitFor({state:'attached', timeout:4000})
      await quotes.locator('#submit').click()
      assert.match(await quotes.locator('#notice').innerText(),/买入/)
    }
    assert.deepEqual(remote,[])
    assert.match((await run('a.js','while (true) {}')).output,/4 秒/)
    assert.equal((await run('a.js','console.log(1)')).output,'1\n')
    assert.equal(await page.locator('iframe').count(),1)
  } finally {
    await browser.close()
  }
}
async function main() {
  fs.writeFileSync(fixture,'<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="' + csp + '"><script src="./runner.js"></script><body></body>')
  try {
    const tests = []
    if (process.env.ENGINE !== 'webkit') tests.push(test(chromium,process.env.CHROME ? {executablePath:process.env.CHROME} : {}))
    if (process.env.ENGINE !== 'chromium') tests.push(test(webkit,{executablePath:webkit.executablePath()}))
    for (const result of await Promise.allSettled(tests)) if(result.status==='rejected') { console.error(result.reason); process.exitCode=1 }
  } finally { fs.unlinkSync(fixture) }
}
main().catch(err=>{ console.error(err); process.exitCode=1 })
