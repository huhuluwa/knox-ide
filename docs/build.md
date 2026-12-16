# Build and verify · 构建与验证

Knox 1.0.3 基于 [VSCodium 1.143.17232](https://github.com/VSCodium/vscodium/releases/tag/1.143.17232) 的桌面发行包。构建脚本校验输入文件，保留底座和第三方许可，替换产品标识和中文资源，再加入工作台、课程与 Strek。仓库中的 [扩展](../extension) 是 Knox 的主要实现。

## 快速检查

在仓库根目录使用 Node.js 24。下面的单元测试不需要 API Key，也不需要安装完整的桌面应用。使用临时目录测试，避免让本地的开发设置影响结果。

```sh
node --test test/*.test.js
```

安装 Rust 工具链后，还可以运行两组练习测试。

```sh
node test/course-examples.cjs
node test/strek-exercises.cjs
```

仓库中的 `examples/待办清单` 故意保留一个计数错误，用来练习审查和修复。请明确指定上面的测试路径。部分桌面集成脚本需要特定的系统、编译器或已经配置的模型，运行前请阅读文件头。

## 打包

使用 Python 3.12、Pillow、curl 和 Git。初次打包需要联网。[锁定清单](../build/lock.json) 记录依赖来源和 SHA-256。Strek 的完整源码也会逐文件核对，避免在上游目录放置临时文件。`NOX_BUILD` 和 `NOX_DIST` 默认指向仓库内的 `.build` 与 `dist`。脚本会重建工作目录中的平台暂存区，请使用专用目录。

```sh
python3 -m venv .venv
.venv/bin/python -m pip install Pillow
.venv/bin/python build/build.py linux
```

**Mac 和 Windows 安装包**使用 Apple Silicon Mac 构建。需要 Xcode 命令行工具、Node.js 24 和系统自带的打包工具。`mac` 只产生 .app，`dmg` 额外生成磁盘镜像，`win` 通过 NSIS 交叉打包 Windows x64 应用。

```sh
.venv/bin/python build/build.py dmg win
```

模型和编程工具是独立下载项，构建桌面包不会下载这些组件。参考 [可选依赖](../build/local-lock.json) 和 [连接指南](../连接与权限.md)。

### 离线课程

打包机另需安装 Chrome、Chromium 或 Edge 以导出 PDF。在 Apple Silicon Mac 上可运行 `NOX_BUILD="$PWD/.build" node build/courses.cjs`。此命令调用 Python 3，需先激活已安装 Pillow 的环境。它生成 HTML、合订 PDF、分册和源文件。发布时将 `dist/Knox-1.0.3-教程.zip` 改名为 `Knox-1.0.3-offline-lessons.zip`。安装 pypdf 后可运行 `python3 test/course-pdf.py` 检查所有章节与目录链接。

## Linux

面向 x86-64 的桌面系统，需要 glibc、GTK 3、NSS、ALSA、图形环境和中文字体。解压后请保留完整目录。用普通用户启动，命令行入口位于 `bin/knox`。

```sh
tar xzf Knox-1.0.3-linux-x64.tar.gz
./Knox-1.0.3/knox
```

准备导出 PDF 时，请先安装系统版 Chromium、Google Chrome 或 Microsoft Edge。Strek 是单独的原生窗口，需要系统图形库。此版本未提供系统菜单安装程序或自动更新。

## 1.0.3 验证范围

| 项目 | 已检查的内容 | 仍需验证 |
| --- | --- | --- |
| macOS arm64 | DMG、应用签名、离线启动、工作台、中文输入、制课与导出 | Apple 公证和其他机型 |
| Windows x64 | NSIS 校验和、解压数据、3,256 份文件的摘要、主程序架构 | 原生 Windows 安装、运行与卸载 |
| Linux x64 预览版 | 对照压缩包核对 2,732 份文件和权限。QEMU 下运行 Debian 13 x86-64，用 Xvfb 启动真实应用，激活工作台、课堂和课程工坊，保存中文文件，观察到 Strek 窗口 | 物理设备、Wayland、其他发行版、真实输入法和 GPU 性能 |

Linux 测试环境没有外部网络和完整桌面总线，日志包含缺少系统 D-Bus、网卡的提示。课程入口通过编辑器命令执行，中文文本通过编辑器接口保存。原生拼音候选框和 Linux 图形加速不在此次验证范围内。

Mac 和 Windows 的原始安装包对应 [桌面代码基线](https://github.com/huhuluwa/knox-ide/commit/d232c33c8344da44947d115ceb149c0a3d4cf4d8)。后续增加 Linux 打包和 Strek 路径分支。原始包内的第三方声明首行沿用 1.0.0 的标题，当前构建文件已校正。可在系统的应用信息和扩展清单中确认实际版本。签名、时间戳和压缩方式会影响重建产物的摘要。

## 检查下载

在 [Release](https://github.com/huhuluwa/knox-ide/releases/tag/v1.0.3) 同时下载校验清单与目标文件，按文件名比较 SHA-256。只下载单个平台时可用下面任意一条命令计算摘要。

```sh
shasum -a 256 Knox-1.0.3-mac-arm64.dmg
sha256sum Knox-1.0.3-linux-x64.tar.gz
```

```powershell
Get-FileHash -Algorithm SHA256 .\Knox-1.0.3-win-x64-Setup.exe
```

[项目首页](../README.md) · [第三方许可](../THIRD_PARTY.md)
