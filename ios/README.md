# Knox IDE · 砺石 | iPad 与 iPhone

基于 Knox 1.0.3。最低系统版本为 iPadOS 16 或 iOS 16。UIKit 负责文件系统、目录授权和键盘布局，编辑器使用本地 WebKit 和 CodeMirror。首次启动不需要联网或模型账号。

## 安装到自己的设备

GitHub Actions 的 Knox-iOS-unsigned 包含未签名的 arm64 IPA。安装到普通设备前，需要 Apple 开发签名和与设备匹配的描述文件。签名只在自己的 Mac 上进行，不把证书、密钥或个人资料提交到此公开仓库。

使用预构建的 Knox-Xcode 工程包时，解压后直接从下面第 2 步开始。该工程包已包含编译好的离线资源，不需要 npm。

1. 如果从仓库开始，请在 Mac 安装完整 Xcode 和 Node.js 24。进入仓库根目录，执行 `bash ios/prepare.sh`。首次构建需下载 npm 依赖。
2. 用 Xcode 打开 `ios/Knox.xcodeproj`。在 Xcode 设置中登录自己的 Apple 账号。在 Knox target 的 Signing & Capabilities 中勾选自动签名并选择 Team。如应用标识已被占用，改成自己唯一的 Bundle Identifier。后续更新保持相同的 Team 和标识。
3. 连接并信任 iPad，按系统提示启用开发者模式。选择该设备，按 ⌘R。免费 Personal Team 也可进行个人设备测试，需按 Apple 的期限重新签名。

如果已有开发团队 ID、应用标识和已配对的设备 UDID，可以在 Mac 仓库根目录执行下面的命令。脚本使用 Xcode 的自动签名，可能向 Apple 注册设备和应用标识。加 `--build-only` 只打包，不安装。

```bash
bash ios/sign-install.sh TEAM_ID BUNDLE_ID DEVICE_UDID
```

开发签名包输出到 `ios/build/Knox-development.ipa`。首次签名前可参阅 [Apple 账号与个人团队](https://developer.apple.com/help/account/basics/about-your-developer-account/) 和 [设备开发者模式](https://developer.apple.com/documentation/xcode/enabling-developer-mode-on-a-device/)。

## 在 iPad 上使用

- 首次进入本机文稿会生成 hello.js、main.py 和海岸观星夜网页。点「运行」查看输出。点「课程工坊」选择 8 条学习路线中的 143 章，或两个主题课的 8 章。62 章支持自动检查，其余按题目提示人工核对。
- 在文件页点文件夹加号建立项目，点文件加号新建文件。可切换标签、撤销、搜索替换和自动换行。键盘支持 ⌘S 保存、⌘F 查找、⌘Enter 运行。UTF-8 文本每个最大 2 MB。
- 停止输入约 0.8 秒后自动保存。写入后会回读核对。在「文件 → 浏览 → 我的 iPad → Knox IDE」可查看本机文稿。卸载应用前请备份。
- 「打开文件夹」通过系统选择器授权访问 iCloud Drive 或其他提供商的目录，保存会写回该目录，需提供商允许写入。重新启动后重新选择外部目录。「导入文件副本」仅拷贝到当前目录，原件不变。「导出副本」可另存到其他位置。
- 保存时如果磁盘内容已经变化，会阻止覆盖。先用右上角「… → 另存为新文件」保留修改，再回到原标签重新载入。
- JavaScript 与 MicroPython 运行在独立的临时环境。Python 生成的文本需在输出区点「另存临时文件」。HTML / CSS 可以预览同目录引用的 CSS、JS 和 SVG。只预览可信网页。详见 [离线运行范围](Run/README.md)。
- AI 助手支持手填 HTTPS 的 Responses 或 Chat Completions 兼容接口。仅在点发送时发出问题，附带代码需手动勾选。密钥仅在当前页面内存中使用。请确认接口地址和服务商收费。
- 移动版未包含 Electron、VSCodium 扩展宿主、桌面终端、Codex CLI、本地模型、联网检索制课以及本机 C / Rust 编译器。MicroPython 与桌面 CPython 的标准库不完全相同。

## 构建和验证

```bash
bash ios/build.sh
bash ios/Tests/simulator.sh
```

第一条命令会构建真机目标，校验 Mach-O、平台、文件权限、课程和资源。第二条在 iPad 模拟器内新建中文目录，用编辑器写入文件，终止进程，再次启动并读取原文件。测试还会检查同名新建、外部修改冲突、脚本输出及课程数量。模拟器测试使用专用测试目录，运行前请确保有可用的 iOS runtime。

可额外在开发机安装 Playwright，执行 `node ios/Tests/web.cjs`、`node ios/Courses/browser-test.js` 和 `ENGINE=webkit node ios/Run/test.cjs`。网页测试使用临时文件夹模拟原生接口。系统选择器、第三方云盘同步、联网模型和实体键盘需要真机确认。

本项目沿用仓库 MIT 许可。应用内的「… → 关于 Knox 与开源许可」包含课程、编辑器与解释器的许可说明。
