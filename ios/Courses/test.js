'use strict'
// node --test ios/Courses/test.js (build.js must already have run)
const { test } = require('node:test')
const assert = require('node:assert/strict')
require('./courses.js')
const { all, tracks, topics, demos, check } = globalThis.KnoxCourses
const entries = all.flatMap(t => t.chapters.map((c, i) => [t.id, i, c]))
test('All 143 original lessons and both four-part topics have complete reading and practice data', () => {
  assert.deepEqual(tracks.map(t => t.chapters.length), [19, 19, 35, 12, 15, 14, 7, 22])
  assert.deepEqual(topics.map(t => t.chapters.length), [4, 4])
  assert.equal(entries.length, 151)
  assert.equal(new Set(entries.map(([, , c]) => c.filename)).size, 151)
  assert.equal(entries.filter(([, , c]) => c.autoCheck).length, 62)
  for (const [id, i, c] of entries) {
    for (const key of ['title', 'exercise', 'example', 'check', 'solution', 'why', 'section', 'knowledge', 'diagram', 'steps', 'starter']) {
      assert.ok(c[key]?.length, id + ' / ' + i + ' / ' + key)
    }
    assert.match(c.filename, /^knox-[a-z-]+-\d{2}\.(?:py|c|rs|html|css|js)$/)
    if (id === 'strek') assert.equal(c.snippet.split('\n').length, c.last - c.first + 1)
  }
  for (const html of Object.values(demos)) {
    assert.match(html, /<script>/)
    assert.doesNotMatch(html, /<script src=|<link rel="stylesheet"/)
  }
})
test('All 14 original Three.js formula exercises and 9 web fragments accept the reference and reject the starter', async () => {
  let count = 0
  for (const [id, i, c] of entries) {
    if (!['bay', 'web'].includes(c.kind)) continue
    const result = await check(id, i, c.solution)
    assert.ok(result.passed, c.filename + ': ' + result.message)
    assert.equal((await check(id, i, c.starter)).passed, false, c.filename)
    count++
  }
  assert.equal(count, 23)
  assert.ok((await check('bay', 0, 's / length')).passed)
  assert.equal((await check('bay', 0, 'const wrong = (s, length) => s / length')).passed, false)
  assert.equal((await check('bay', 0, 's+'.repeat(1000))).passed, false)
})
test('Manual exercises never report automated success, including submission of the reference answer', async () => {
  for (const [id, i, c] of entries.filter(([, , c]) => !c.autoCheck)) {
    const result = await check(id, i, c.solution)
    assert.equal(result.passed, false)
    assert.equal(result.supported, false)
    assert.ok(result.message.includes(c.check))
  }
  assert.equal((await check('missing', 0, '')).supported, false)
})
test('16 Python exercises run the original input sets through the Knox numeric grader', async () => {
  // Local control test of the grading adapter. Device checks use the bundled MicroPython Worker.
  const { spawnSync } = require('node:child_process')
  globalThis.KnoxRun = {
    run(_, source, { argv }) {
      const p = spawnSync('python3', ['-I', '-S', '-c', source, ...argv], { encoding: 'utf8', timeout: 3000 })
      if (p.error) throw p.error
      return { ok: p.status === 0, output: p.stdout || p.stderr }
    }
  }
  try {
    let count = 0
    for (const [id, i, c] of entries) {
      if (c.kind !== 'python') continue
      const result = await check(id, i, c.solution)
      assert.ok(result.passed, c.filename + ' ' + result.message)
      assert.equal(result.tests.length, c.tests.length)
      assert.ok(!(await check(id, i, c.starter)).passed, c.filename)
      count++
    }
    assert.equal(count, 16)
  } finally {
    delete globalThis.KnoxRun
  }
})
