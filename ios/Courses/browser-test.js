'use strict'
// Optional integration test. Use Playwright with WebKit, or pass CHROMIUM for an additional Chromium run.
// node ios/Courses/browser-test.js
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const assert = require('node:assert/strict')
const { chromium, webkit } = require('playwright')

async function run() {
  const browser = process.env.CHROMIUM ? await chromium.launch({ executablePath: process.env.CHROMIUM }) : await webkit.launch({ executablePath: webkit.executablePath() })
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'knox-lessons-'))
  try {
    fs.copyFileSync(path.join(__dirname, 'courses.js'), path.join(dir, 'courses.js'))
    for (const filename of ['course-ui.css', 'course-ui.js', '../Run/runner.js']) {
      fs.copyFileSync(path.join(__dirname, filename), path.join(dir, path.basename(filename)))
    }
    const file = path.join(dir, 'index.html')
    fs.writeFileSync(file, `<!doctype html><meta charset="utf-8">
      <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; worker-src blob:; child-src blob:; frame-src 'self' data: blob:; connect-src 'none'; base-uri 'none'; form-action 'none'; object-src 'none'">
      <link rel="stylesheet" href="./course-ui.css">
      <style>:root{--bg:#0d1218;--surface:#151d25;--hover:#202d37;--line:#2c3943;--fg:#edf4f7;--sub:#a1b0bd;--blue:#7de3d3;--action:#77e4ca;--good:#69dbbf;--onAction:#092924;--red:#ff998e}
       body { margin:0 } #shell { width:min(100vw,330px);height:100vh }</style>
      <script src="./runner.js"></script><script src="./courses.js"></script><script src="./course-ui.js"></script>
      <div id="shell"></div>`)
    const page = await browser.newPage()
    if (process.env.DEBUG_RUN) page.on('console', msg => console.log(msg.text().slice(0, 160)))
    const remote = []
    page.on('request', req => { if (/^https?:/.test(req.url())) remote.push(req.url()) })
    await page.goto(pathToFileURL(file).href)
    const mount = () => page.evaluate(() => {
      const files = {}
      let active = ''
      const open = async (filename, source) => {
        active = filename
        files[active] ??= source
      }
      const getCode = () => ({ filename: active, source: files[active] })
      const report = msg => { window.lastReport = msg }
      window.applySolution = code => { files[active] = code }
      window.mountCourses(document.getElementById('shell'), { open, getCode, report })
      window.getCode = getCode
    })
    await page.setViewportSize({ width: 320, height: 615 })
    await mount()
    const click = name => page.getByRole('button', { name, exact: true }).click({ timeout: 3000 })
    await click('海岸观星夜')
    assert.equal(await page.evaluate(() => getCode().filename), 'knox-html-demo.html')
    await click('潮汐盘')
    assert.equal(await page.evaluate(() => getCode().filename), 'knox-js-demo.html')
    await page.locator('.kc-item').nth(3).click()
    await page.locator('.kc-item').nth(2).click()
    await click('检查当前')
    assert.match(await page.locator('.kc-note').innerText(), /先打开/)
    await click('打开练习')
    await click('检查当前')
    assert.match(await page.locator('.kc-note').innerText(), /0 \/ 3/)
    await page.evaluate(() => applySolution(KnoxCourses.tracks[3].chapters[2].solution))
    await click('打开练习')
    await click('检查当前')
    assert.match(await page.locator('.kc-note').innerText(), /3 \/ 3/)
    assert.ok(await page.evaluate(() => lastReport.includes('替代文字含三角')))
    assert.ok(await page.evaluate(() => document.body.scrollWidth <= 320))
    await page.reload()
    await mount()
    await page.locator('.kc-resume').click({ timeout: 2500 })
    assert.equal(await page.locator('.kc-mark').getAttribute('aria-pressed'), 'true')
    await click('下一章')
    assert.equal(await page.locator('.kc-mark').getAttribute('aria-pressed'), 'false')
    await click('返回目录')
    await click('返回课程')
    assert.equal(await page.locator('.kc-item').count(), 10)
    const preview = async id => {
      await page.evaluate(async name => {
        document.querySelector('#demo')?.remove()
        const iframe = document.createElement('iframe')
        iframe.id = 'demo'
        iframe.setAttribute('sandbox', 'allow-scripts allow-forms')
        const result = await KnoxRun.run(name + '.html', KnoxCourses.demos[name])
        if (!result.ok) throw Error(result.output)
        iframe.srcdoc = result.html
        document.body.append(iframe)
      }, id)
      return page.frameLocator('#demo')
    }
    const attendance = await preview('html')
    await attendance.locator('#nickname').fill('阿星', { timeout: 3500 })
    await attendance.locator('#date').fill('2026-12-23')
    await attendance.locator('[type="submit"]').click()
    assert.match(await attendance.locator('#ticket').textContent(), /阿星/)
    const market = await preview('js')
    await market.locator('#step').waitFor({ timeout: 3500 })
    const time = await market.locator('#now').textContent()
    await market.locator('#step').click()
    assert.notEqual(await market.locator('#now').textContent(), time)
    await page.locator('#demo').evaluate(node => node.remove())
    const stats = await page.evaluate(async () => {
      let chapters = 0, assertions = 0
      const courses = window.KnoxCourses
      for (const track of courses.tracks) {
        for (const [i, lesson] of track.chapters.entries()) {
          if (!lesson.autoCheck) continue
          console.debug('Checking:', lesson.filename)
          const pass = await courses.check(track.id, i, lesson.solution)
          if (!pass.passed) throw Error(lesson.filename + ' ' + pass.message)
          const fail = await courses.check(track.id, i, lesson.starter)
          if (fail.passed || !fail.supported || !fail.tests.length) throw Error('Unexpected starter result: ' + lesson.filename + ' ' + fail.message)
          chapters++
          assertions += pass.tests.length
        }
      }
      const invalid = await courses.check('js', 0, 'function yuan(cents){')
      const timeout = await courses.check('js', 0, 'function yuan(cents) { while(true){} }')
      const recovered = await courses.check('js', 0, 'function yuan(n) { return (n / 100).toFixed(2) }')
      const alt = await courses.check('html', 2, '<figure><img src="stars.svg"><figcaption>星</figcaption></figure>')
      return { chapters, assertions, invalid, timeout, recovered, alt }
    })
    assert.deepEqual(remote, [])
    assert.equal(stats.chapters, 62)
    assert.ok(!stats.invalid.passed && stats.invalid.message)
    assert.match(stats.timeout.message, /2 秒/)
    assert.equal(stats.recovered.passed, true)
    assert.deepEqual(stats.alt.tests.map(t => t.ok), [true, false, true])
    console.log('Offline checks passed: ' + stats.chapters + ' reference solutions, ' + stats.assertions + ' assertions, 62 rejected starters, syntax error, timeout and recovery, missing alt.')
  } finally {
    await browser.close()
    fs.rmSync(dir, { recursive: true, force: true })
  }
}
run().catch(e => { console.error(e); process.exitCode = 1 })
