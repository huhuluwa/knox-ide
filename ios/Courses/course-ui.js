;(function () {
  'use strict'
  const storageKey = 'knox.ios.courses.v1'
  const labels = {
    c: 'C', python: 'Py', rust: 'Rs', html: '<>', js: 'JS', bay: '3D',
    speed: 'Rs', strek: 'St', 'topic-python': 'Py', 'topic-rust': 'Rs'
  }
  const number = n => String(n + 1).padStart(2, '0')
  const el = (tag, cls, text) => {
    const node = document.createElement(tag)
    if (cls) node.className = 'kc-' + cls
    if (text != null) node.textContent = text
    return node
  }
  function button(text, fn, cls) {
    const b = el('button', cls, text)
    b.type = 'button'
    b.addEventListener('click', fn)
    return b
  }
  function row(...children) {
    const group = el('div', 'row')
    group.append(...children)
    return group
  }
  function block(name, text, open = false) {
    const box = el('details', 'block')
    box.open = open
    box.append(el('summary', '', name), el('pre', '', text))
    return box
  }

  window.mountCourses = function mountCourses(container, { open, getCode, report }) {
    const library = window.KnoxCourses
    let saved = {}
    try { saved = JSON.parse(localStorage.getItem(storageKey)) || {} } catch {}
    const complete = new Set(Array.isArray(saved.done) ? saved.done : [])
    let last = library.all.find(t => t.id === saved.track)
    let index = Number.isInteger(saved.index) && last?.chapters[saved.index] ? saved.index : 0
    const root = el('section', 'root')
    root.setAttribute('aria-label', '课程工坊')
    container.replaceChildren(root)
    const top = el('div', 'top')
    const body = el('div', 'body')
    const footer = el('div', 'footer')
    const note = el('div', 'note')
    note.setAttribute('role', 'status')
    root.append(top, body, footer)
    let busy = false
    let version = 0
    function persist() {
      try {
        localStorage.setItem(storageKey, JSON.stringify({ track: last?.id, index, done: [...complete] }))
      } catch {
        report('学习进度仅保留在本次打开的页面中。练习文件可正常保存。')
      }
    }
    function reset(title, back, subtitle) {
      version++
      body.replaceChildren()
      body.scrollTop = 0
      top.replaceChildren()
      if (back) {
        const previous = button('‹ ' + back[0], back[1], 'back')
        previous.setAttribute('aria-label', '返回' + back[0])
        top.append(previous)
      }
      top.append(el('strong', '', title))
      if (subtitle) top.append(el('span', 'num', subtitle))
      footer.replaceChildren()
      note.replaceChildren()
      note.className = 'kc-note'
    }
    function feedback(message, status = '') {
      note.className = 'kc-note' + (status ? ' kc-' + status : '')
      note.textContent = message
    }
    async function openLesson(filename, source) {
      if (busy) return
      busy = true
      try {
        await open(filename, source)
      } catch (error) {
        const reason = error?.message || '未能打开 ' + filename
        feedback(reason, 'fail')
        report(reason)
      } finally { busy = false }
    }
    function demos(id) {
      const choices = id ? [id] : ['html', 'js']
      return row(...choices.map(lang => button(lang === 'html' ? '海岸观星夜' : '潮汐盘',
        () => openLesson('knox-' + lang + '-demo.html', library.demos[lang]), 'demo')))
    }
    function trackItem(t) {
      const n = t.chapters.filter(x => complete.has(x.filename)).length
      const item = button('', () => chapters(t), 'item')
      item.append(el('span', 'badge', labels[t.id]), el('span', 'name', t.title),
        el('span', 'num', n ? n + '/' + t.chapters.length : t.chapters.length + ' 章'))
      return item
    }
    function home() {
      reset('课程工坊', null, '离线可用')
      if (last) {
        const resume = button('', () => lesson(last, index), 'resume')
        resume.append(el('span', '', '继续学习 · ' + last.track),
          el('strong', '', number(index) + '　' + last.chapters[index].title))
        body.append(resume)
      }
      body.append(el('h3', '', '学习路线 · 143 章'), ...library.tracks.map(trackItem))
      body.append(el('h3', '', '主题课 · 8 章'), ...library.topics.map(trackItem))
      body.append(el('h3', '', '打开示例网页'), demos(),
        el('p', 'muted', '在编辑器打开源码后，点运行查看效果。'))
      footer.append(note)
    }
    function chapters(t) {
      const count = t.chapters.filter(x => complete.has(x.filename)).length
      reset(t.track, ['课程', home], count + ' / ' + t.chapters.length)
      body.append(el('h2', '', t.title), el('p', 'muted', t.summary))
      if (library.demos[t.id]) body.append(demos(t.id))
      let section = null
      for (const [i, chapter] of t.chapters.entries()) {
        if (chapter.section !== section) {
          section = chapter.section
          body.append(el('h3', '', section))
        }
        const item = button('', () => lesson(t, i), 'item')
        const done = complete.has(chapter.filename)
        item.append(el('span', 'index', number(i)), el('span', 'name', chapter.title))
        if (done) item.append(el('span', 'pass', '已完成'))
        else if (chapter.autoCheck) item.append(el('span', 'num', '可检查'))
        if (last === t && i === index) item.setAttribute('aria-current', 'step')
        body.append(item)
      }
      const current = body.querySelector('[aria-current]')
      if (current && current.offsetTop > body.clientHeight) body.scrollTop = current.offsetTop - 50
      footer.append(note)
    }
    function lesson(t, i) {
      last = t
      index = i
      persist()
      const x = t.chapters[i]
      reset(t.track, ['目录', () => chapters(t)], number(i) + ' / ' + t.chapters.length)
      const page = version
      const nav = el('div', 'nav')
      const prev = button('上一章', () => lesson(t, i - 1))
      prev.disabled = i === 0
      const final = i === t.chapters.length - 1
      const next = button(final ? '回到课程' : '下一章', final ? home : () => lesson(t, i + 1))
      const mark = button('', () => {
        if (complete.has(x.filename)) complete.delete(x.filename)
        else complete.add(x.filename)
        persist()
        refreshMark()
      }, 'mark')
      function refreshMark() {
        const done = complete.has(x.filename)
        mark.textContent = done ? '✓ 已完成' : '标为完成'
        mark.setAttribute('aria-pressed', String(done))
      }
      refreshMark()
      nav.append(prev, mark, next)
      body.append(el('h2', '', x.title), el('div', 'tags', x.knowledge.join(' · ')),
        el('p', '', x.why), el('h3', '', '动手练习'), el('p', '', x.exercise))
      const steps = el('ol')
      for (const step of x.steps) steps.append(el('li', '', step))
      const guide = el('details', 'block')
      guide.append(el('summary', '', '分步说明'), steps)
      body.append(guide, block('示例代码', x.example, x.example.length < 370))
      if (x.snippet) body.append(block('Strek 原码 · ' + x.location, x.snippet))
      body.append(block('检查要求', x.check, !x.autoCheck), block('参考解', x.solution))
      if (library.demos[t.id]) body.append(el('h3', '', '打开完整示例'), demos(t.id))
      body.append(el('p', 'muted', x.autoCheck
        ? '在编辑器修改本章练习，再点「检查当前」。已有文件会保留你的修改。'
        : '本章需自行核对结果，完成后可手动标记。桌面端的终端与编译步骤需使用对应工具。'))
      const start = button('打开练习', () => openLesson(x.filename, x.starter), 'primary')
      const verify = button(x.autoCheck ? '检查当前' : '核对要求', async () => {
        if (busy) return
        if (!x.autoCheck) {
          feedback(x.check)
          report(x.title + '\n' + x.check)
          return
        }
        const active = getCode()
        if (active?.filename?.split('/').pop() !== x.filename) {
          feedback('请先打开本章练习 ' + x.filename, 'fail')
          return
        }
        busy = true
        verify.disabled = true
        feedback('正在检查…')
        try {
          const result = await library.check(t.id, i, active.source)
          if (page !== version || !root.isConnected) return
          const now = getCode()
          if (active.filename !== now?.filename || active.source !== now.source) {
            feedback('代码已改变，请重新检查。')
            return
          }
          if (result.passed) {
            complete.add(x.filename)
            persist()
            refreshMark()
          }
          feedback(result.message, result.passed ? 'pass' : 'fail')
          const detail = result.tests.map(test => (test.ok ? '✓ ' : '× ') + test.label +
            (test.note ? '　' + test.note : test.want != null ? '　期望 ' + test.want + '，收到 ' + test.got : ''))
          report([x.title, result.message, ...detail].join('\n'))
        } catch (error) {
          if (page === version) feedback(error.message || '检查失败。', 'fail')
        } finally {
          busy = false
          verify.disabled = false
        }
      }, 'verify')
      footer.append(note, row(start, verify), nav)
    }
    home()
  }
})()
