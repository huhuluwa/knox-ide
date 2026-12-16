# 参与 Knox IDE

第一份贡献可以很小。翻开 [Python 记账本](examples/topic/python/course.pdf) 或 [Rust 词频表](examples/topic/rust/course.pdf)，从零运行一章。哪一步的输出和课程不一致？请附上最小示例、章节、实际结果和预期结果。

报告桌面问题时，请写明操作系统、CPU 架构、Knox 版本和复现步骤。请用虚构数据，不要上传密钥、验证码、完整会话、私有项目路径或未脱敏的诊断包。

## 修改代码

1. 工作台代码在 [extension](extension)，课程逻辑在 [extension/learn/studio](extension/learn/studio)。新课程请参考 [制课规范](教程规范.md)。
2. 尽量让一次改动解决一个问题。附能复现问题的测试，使用 Node.js 24 运行 `node --test test/*.test.js`。涉及 Rust 或打包时，请参阅 [构建说明](docs/build.md)。
3. 提交 PR 时描述原行为、改动和实际测试的环境。Strek 上游目录与发布源码逐字节比较，教学改动请放在该目录外。

## English

Reproduce a bug in a disposable example. Include the OS, CPU, version, steps and expected output. Remove private data. Keep a pull request focused and run `node --test test/*.test.js` with Node.js 24. Please mention what you tested and any platforms you could not check. Keep the vendored Strek sources unchanged.

[报告问题 / Report an issue](https://github.com/huhuluwa/knox-ide/issues/new/choose)
