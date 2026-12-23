# Knox 离线运行

在此目录执行 `npm ci --ignore-scripts` 和 `npm run build`。生成的 `runner.js` 已内嵌 MicroPython 及其许可，发布包无需额外下载解释器。原始包的完整性摘要见 `package-lock.json`。

## 支持范围

- JavaScript 在独立 Worker 里运行。可用 `console.log`、`print`、`prompt` 与 `await`。异步工作请显式等待。没有 DOM、Node.js 或包管理器。
- Python 使用 MicroPython v1.29.0，支持基础语法、`input()`、`sys.argv` 和临时文件。部分 CPython 标准库（如 `csv`）及第三方包不可用。每次运行都使用独立的内存目录。
- 独立脚本运行限时 4 秒，输出上限为 262,144 个字符。返回的 `generated` 最多包含 12 个新增或有变化的 UTF-8 文本文件，总计不超过 256 KiB。它们不会自动写回项目。
- HTML 和 CSS 返回可交互预览。支持把同目录、显式提供的 CSS、JS 和 SVG 嵌入网页。预览期间页面脚本会保持运行，独立脚本的 4 秒限制不适用。请只预览可信 HTML。
- 对于其他语言，编辑与保存仍由主应用负责。

## 接入约定

```js
const result = await KnoxRun.run('main.py', 'print(input())', {
  stdin: '砺石\n',
  argv: ['8'],
  files: { 'demo.txt': '示例内容' }
})
```

使用 `textContent` 呈现 `result.output`。只有 `result.html` 可交给预览框的 `srcdoc`。预览框必须设 `sandbox="allow-scripts allow-forms"` 并保持独立来源。原生层须拒绝子框架发来的文件与网络请求，并限制子框架导航到 `about:srcdoc` 和 `about:blank`。在用户明确选择文件之前，不应把运行结果保存到项目。

## 浏览器验证

可选集成测试需要 Playwright 和浏览器。构建后在本目录运行以下命令。

```sh
npm install --no-save --package-lock=false playwright@1.62.1
npx playwright install webkit chromium
npm test
```

在只装有 WebKit 的环境中可执行 `ENGINE=webkit npm test`。测试从本地文件加载页面，覆盖中文输入输出、参数、程序错误、临时文件、超时后恢复及多文件预览。如果已经构建课程，还会操作原版海岸观星夜活动卡和潮汐盘。
