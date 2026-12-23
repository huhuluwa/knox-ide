// Appended by build.js inside a local scope holding Knox's original practice modules.
const all = data.tracks.concat(data.topics)
function gradeBay(index, source) {
  const question = Chapters.all[index]
  const arrow = source.indexOf('=>')
  let expr = source.trim()
  if (arrow !== -1) {
    const signature = source.slice(0, arrow).replace(/\s+/g, '')
    if (signature !== ('const ' + question.key + '=' + question.params).replace(/\s+/g, '')) {
      throw Error('请保留起始代码中的函数名和参数，只修改 => 后的表达式。')
    }
    expr = source.slice(arrow + 2).trim()
  }
  return Chapters.check(question, expr).tests
}
async function gradePython(chapter, source) {
  const tests = []
  for (const sample of chapter.tests) {
    const argv = sample.n === undefined ? [] : [String(sample.n)]
    const run = await globalThis.KnoxRun.run(chapter.filename, source, { argv })
    const text = String(run.output || '').replace(/\r\n/g, '\n').trim()
    const label = argv.length ? 'n = ' + sample.n : '标准输出'
    if (!run.ok) {
      tests.push({ ok: false, label, note: text.slice(0, 500) || '程序未完成。' })
      break
    }
    const result = judge({ shape: chapter.shape }, sample, text)
    tests.push({ label, ok: !result.error, note: result.error || (result.points ? result.points.length + ' 行坐标' : text) })
  }
  return tests
}
async function check(trackId, index, source) {
  const chapter = all.find(t => t.id === trackId)?.chapters[index]
  if (!chapter || !Number.isInteger(index)) {
    return { supported: false, passed: false, tests: [], message: '未找到此章节。' }
  }
  if (!chapter.autoCheck) {
    return { supported: false, passed: false, tests: [], message: '本章需自行核对。' + chapter.check }
  }
  try {
    if (typeof source !== 'string' || !source.trim() || source.length > 24000)
      throw Error('请写入 1 至 24000 个字符的代码。')
    let tests
    if (chapter.kind === 'python') {
      if (!globalThis.KnoxRun?.run)
        return { supported: false, passed: false, tests: [], message: 'Python 运行环境尚未就绪。' }
      tests = await gradePython(chapter, source)
    } else if (chapter.kind === 'html') {
      // Keep the upstream preview detached. The host decides how to present HTML safely.
      tests = Practice.html(chapter, source, data.stars, {})
    } else if (chapter.kind === 'js') {
      const output = await Practice.javascript(chapter, source)
      if (output.length !== chapter.cases.length) throw Error('未收到全部测试结果。')
      tests = output.map(t => ({
        ok: t?.ok === true, label: String(t?.label || '').slice(0, 500), note: String(t?.note || '').slice(0, 650)
      }))
    } else if (chapter.kind === 'bay') {
      tests = gradeBay(index, source)
    } else if (chapter.kind === 'web') {
      tests = [{ ok: !!styleOf(chapter.key, source), label: chapter.exercise, note: chapter.steps.at(-1) }]
    } else {
      throw Error('此版本尚未提供该检查器。')
    }
    const count = tests.filter(t => t.ok === true).length
    const passed = count === tests.length && count > 0
    const missed = tests.find(t => !t.ok)
    const reason = missed ? (missed.note || missed.label + '，期望 ' + missed.want + '，收到 ' + missed.got) : ''
    const message = count + ' / ' + tests.length + ' 项通过' + (reason ? '。' + reason : '')
    return { supported: true, passed, tests, message }
  } catch (error) {
    return { supported: true, passed: false, tests: [], message: String(error.message || error).slice(0, 650) }
  }
}
globalThis.KnoxCourses = Object.freeze({ ...data, all, check })
