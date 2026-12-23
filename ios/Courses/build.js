#!/usr/bin/env node
'use strict'

// Run inside the Knox repository, or supply a clean checkout as the first argument.
// No npm dependencies. Only package the lesson content and the offline checkers.
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const root = path.resolve(process.argv[2] || path.join(__dirname, '../..'))
const output = path.resolve(process.argv[3] || path.join(__dirname, 'courses.js'))
const learn = path.join(root, 'extension/learn')
const read = name => fs.readFileSync(path.join(learn, name), 'utf8')
const { builtins } = require(path.join(learn, 'studio/catalog.js'))
const { demo } = require(path.join(learn, 'studio/files.js'))
const { styleOf, judge } = require(path.join(learn, 'run.js'))
const { course, languages } = require(path.join(learn, 'lessons.js'))

// Reuse the upstream geometry functions required by the Python output checker.
const shapes = read('lessons.js').match(/const sequence=[\s\S]*?(?=function course\(lang\))/)?.[0]
assert.ok(shapes, 'The Knox geometry definitions moved; update this adapter.')
const topics = ['python', 'rust'].map(lang => {
  const track = JSON.parse(fs.readFileSync(path.join(root, 'examples/topic', lang, 'course.json'), 'utf8'))
  return { ...track, upstreamId: track.id, id: 'topic-' + lang }
})

function prepare(track) {
  const native = Object.hasOwn(languages, track.id) ? course(track.id) : []
  const chapters = track.chapters.map((x, i) => {
    const original = native[i]
    let kind = x.kind || 'workshop'
    let ext = 'rs'
    let starter = x.starter || x.example
    let autoCheck = false
    if (original) {
      ext = path.extname(original.file || languages[track.id].file).slice(1)
      if (track.id === 'python' && !original.web) {
        kind = 'python'
        autoCheck = true
      }
      if (original.web) {
        kind = 'web'
        autoCheck = true
      }
    } else if (track.id === 'html') {
      autoCheck = x.kind === 'html' && !!x.checks
      ext = autoCheck ? 'html' : 'js'
      if (!autoCheck) starter = "'use strict'\n// 在此写入预览与打印事件。\n"
    } else if (track.id === 'js') {
      autoCheck = x.kind === 'js' && !!x.cases
      ext = autoCheck ? 'js' : 'html'
      if (i === 14) ext = 'js'
    } else if (track.id === 'bay') {
      ext = 'js'
      autoCheck = true
      // Keep a valid, reusable JS file in Files, but only parse the expression in the grader.
      starter = x.solution.split('=>')[0] + '=> ' + x.starter
    } else if (track.id === 'speed') {
      starter = read('studio/fast/main.rs')
    } else if (track.id.startsWith('topic-')) {
      kind = 'topic'
      ext = track.id === 'topic-python' ? 'py' : 'rs'
    }
    const filename = 'knox-' + track.id + '-' + String(i + 1).padStart(2, '0') + '.' + ext
    const python = kind === 'python' ? { tests: original.tests, shape: original.shape } : {}
    return { ...x, ...python, filename, kind, starter, autoCheck, section: x.section || track.title }
  })
  return { ...track, chapters }
}

const courses = {
  tracks: builtins.map(prepare),
  topics: topics.map(prepare),
  demos: { html: demo('html'), js: demo('js') },
  stars: 'data:image/svg+xml;base64,' + Buffer.from(read('studio/attendance/stars.svg')).toString('base64')
}
const chapters = courses.tracks.flatMap(t => t.chapters)
assert.equal(chapters.length, 143, 'Recheck the mobile course mappings after updating Knox.')
assert.equal(chapters.filter(x => x.autoCheck).length, 62)
assert.equal(courses.topics.flatMap(t => t.chapters).length, 8)

// Preserve the original MIT licenses with all distributions, including copies of this JS alone.
const notice = fs.readFileSync(path.join(root, 'LICENSE'), 'utf8')
  + '\nStrek v0.2.4\n' + read('studio/strek/upstream/LICENSE')
const assembled = [
  '/*!\n' + notice.replaceAll('*/', '* /') + '\n*/',
  ';(function (module) {',
  "'use strict'",
  read('bay/rules.js'),
  read('bay/formula.js'),
  read('bay/chapters.js'),
  read('studio/practice.js'),
  styleOf.toString(),
  shapes,
  judge.toString(),
  'const data = ' + JSON.stringify(courses).replaceAll('<', '\\u003c'),
  fs.readFileSync(path.join(__dirname, 'adapter.js'), 'utf8'),
  '})()\n'
].join('\n')
fs.mkdirSync(path.dirname(output), { recursive: true })
fs.writeFileSync(output, assembled)
console.log('Knox courses: 8 tracks / 143 chapters, 2 topics / 8 chapters, 62 offline checks (' + Buffer.byteLength(assembled) + ' bytes)')
