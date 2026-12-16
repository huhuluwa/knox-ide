<p align="center"><img src="build/Knox.svg" width="66" alt="Knox"></p>
<h1 align="center">Knox IDE · 砺石</h1>
<p align="center"><strong>写下想学的主题，在编辑器里做出第一个作品。</strong><br>Turn a topic into a coding course you can edit, run and take offline.</p>
<p align="center"><a href="README.en.md">English</a> · <a href="https://github.com/huhuluwa/knox-ide/releases/latest">下载桌面版</a> · <a href="https://github.com/huhuluwa/knox-ide/releases/download/v1.0.3/Knox-1.0.3-offline-lessons.zip">离线学 143 章</a> · <a href="examples/topic/python/course.pdf">试读 PDF</a> · <a href="examples/topic">试跑示例</a> · <a href="LICENSE">MIT</a></p>

输入 **Rust 所有权与借用**，Knox 会查找公开资料，生成带目录、练习和参考解的课程。先试试移动一个字符串，最后用借来的单词做一张词频表。每章都能改，整门课可以带走。

[![在 Knox 的课程工坊中，从一个 Rust 主题生成四章课程，含两个参考来源和离线导出入口](docs/images/rust-course.png)](examples/topic/rust/course.pdf)

## 先试一课

两门中文示例课都可以直接在 GitHub 阅读。每门 4 章，附 8 段已运行核对的程序。**无需账号、API Key 或模型**。

| 学什么 | 第一件作品 | 阅读 | 动手 |
| --- | --- | --- | --- |
| Python 文件读写 | 存入两笔午餐费，关掉再打开，还能看到分类合计 | [翻看 PDF](examples/topic/python/course.pdf) | [看代码](examples/topic/python/ch04_solution.py) · [离线包](https://github.com/huhuluwa/knox-ide/releases/download/v1.0.3/Knox-1.0.3-python-course.zip) |
| Rust 所有权与借用 | 从一句话取出单词，按词频排序，同频时按字母排序 | [翻看 PDF](examples/topic/rust/course.pdf) | [看代码](examples/topic/rust/ch04_solution.rs) · [离线包](https://github.com/huhuluwa/knox-ide/releases/download/v1.0.3/Knox-1.0.3-rust-course.zip) |

**[下载全套离线课](https://github.com/huhuluwa/knox-ide/releases/download/v1.0.3/Knox-1.0.3-offline-lessons.zip)**　约 32 MB，解压后打开「课程工坊/index.html」，或直接看 153 页合订 PDF。包含 8 条学习路线、示例源码和练习素材，可离线阅读。

<details>
<summary>看 18 秒离线演示 · 从一张星图到观星活动卡</summary>

打开「HTML · 海岸观星夜」第 3 章，用下面四行替换练习区里的代码。

```html
<figure>
  <img src="stars.svg" alt="三颗亮星连成三角形">
  <figcaption>夏季大三角</figcaption>
</figure>
```

运行检查，应当通过 3 项。删掉 `alt` 属性再试一次，看看哪一项变红。补回说明后，打开结课示例，填入昵称和日期，做一张可以打印的活动卡。

![断网打开 HTML 课，填写图片说明，通过三项检查，预览活动卡并导出源码](docs/images/observing-night.webp)

</details>

[从第一行到可运行的程序](examples/topic) · [在 Knox 里继续编辑](examples/topic/README.md#导入课程)

## 下载 1.0.3

| 平台 | 安装或启动 | 验证情况 |
| --- | --- | --- |
| [macOS · Apple Silicon](https://github.com/huhuluwa/knox-ide/releases/download/v1.0.3/Knox-1.0.3-mac-arm64.dmg) | 打开 DMG，将 Knox IDE 拖入应用程序 | 已运行桌面测试。本机签名，未经 Apple 公证 |
| [Windows · x64](https://github.com/huhuluwa/knox-ide/releases/download/v1.0.3/Knox-1.0.3-win-x64-Setup.exe) | 运行 EXE，按当前用户安装 | 未签名。已检查安装包和 3,256 份文件，尚未在原生 Windows 运行 |
| [Linux · x64](https://github.com/huhuluwa/knox-ide/releases/download/v1.0.3/Knox-1.0.3-linux-x64.tar.gz) | 解压后以普通用户运行 `./Knox-1.0.3/knox` | 预览版。已在 Debian 13 x86-64 虚拟机[运行验证](docs/build.md#linux) |

[发布说明和 SHA-256](https://github.com/huhuluwa/knox-ide/releases/tag/v1.0.3) · [从源码构建](docs/build.md)

## 用自己的主题生成课

1. 打开 **编程教程 → 课程工坊 → ＋ 主题制课**。只写「Python 记账本」即可，链接和笔记可留空。
2. 选择信源，确认搜索开关，点 **生成并保存课程**。默认从零开始，分成 4 章，可调到 2–10 章。
3. 核对参考资料，在练习目录试跑代码。可以修改步骤和参考解，再导出 PDF、离线网页、课程 JSON 或源码包。

<details>
<summary>查看主题输入页和 Python 成品</summary>

![输入 Rust 所有权与借用，选择起点、章节数和本地模型](docs/images/topic.png)
![导入校订后的 Python 记账本，四章完成一个可重复打开的记账本](docs/images/python-course.png)
</details>

制课默认联网。读取公开文档和调用云服务都会产生网络请求，云端模型与搜索可能收费。示例课经过人工校订，生成的原稿可能有编译或逻辑错误。Knox 不会为验证课程而自动执行生成的代码。

## 编辑和学习

- **离线课堂**有 [8 条路线、143 章](extension/learn/studio/catalog.js)。从 C、Python、Rust 的坐标和粒子练习，到 HTML 活动页、JavaScript 模拟行情、Three.js 海湾、Rust 性能实验和 Strek 矢量编辑器源码。
- **写代码**时可以选 Codex CLI、API 或本地服务，按信源调整模型与推理选项。改动、测试和服务回执分开显示。首次试用请打开练习目录，保留操作确认。[连接与权限](连接与权限.md)
- **文件归自己**。首次启动创建 `~/Documents/Knox`，按项目、导出、本地模型和编程工具分开保存。运行编程练习需自行安装相应工具链。模型权重不随安装包分发。

## 参与开发

Knox 使用 VSCodium 的 Code - OSS 桌面底座。工作台与课程逻辑位于 [extension](extension)，安装包脚本位于 [build](build)。用 Node.js 24 在仓库根目录运行 `node --test test/*.test.js`，无需模型账号。

[构建与验证](docs/build.md) · [制课规范](教程规范.md) · [贡献指南](CONTRIBUTING.md) · [报告问题](https://github.com/huhuluwa/knox-ide/issues/new/choose)

Knox 自有代码采用 [MIT](LICENSE) 许可。[第三方组件](THIRD_PARTY.md) 保留各自的许可和署名。
