# Knox 1.0.4 桌面版 · 赤霄宗

打开「编程教程」，点「焚天诀 · 织网篇」。也可以从「课程工坊 → 教程总览」选择「从零建站」「编程全书」或「云岫试剑」。三个入口用本机默认浏览器打开附带的 HTML。若系统把 HTML 文件关联到其他软件，请先将默认打开方式改为浏览器。

在「织网篇」跟着中文任务做第一份名片。每三课练一个小作品，最后挑战购物车和个人网站。首次进入可以从头学，也可以打开目录挑一关。发布网站需要另行选择托管服务。导出前检查作品中的姓名和联系方式，想保留进度时先备份，浏览器清理数据或更换应用路径可能影响本地记录。

「编程全书」包括 JavaScript、网页开发、Node.js、C、Java 和 Rust。用鼠标或触屏就能玩「云岫试剑」。隔空操作需要在支持的浏览器里允许相机权限，手部识别在本机进行。原先 8 条内置路线及合订 PDF 仍按原范围提供。

## 打包与核对

在 Apple Silicon Mac 上沿用 [原版构建说明](build.md)。也可在 Intel Mac 上执行 `python3 build/build.py dmg`，将随应用分发的辅助程序与主程序一起对准 arm64。Mac 版使用本地签名，未经 Apple 公证。Windows x64 版可在 Ubuntu 24.04 安装 nsis 后执行 `python3 build/build.py win`，生成当前用户安装包，未做代码签名。

构建时将 `build/academy` 下两份按顺序切分的压缩数据拼接解压，校验原网页的 SHA-256，再写入已暂存扩展的 `academy/game.html`。另外两个 HTML 从扩展目录直接复制。开发时可在仓库根目录运行下列命令预备未打包的游戏入口。

```sh
python3 -c 'from pathlib import Path as P; import gzip; f=P("extension/academy/game.html"); f.open("xb").write(gzip.decompress(b"".join(P(f"build/academy/yunxiu.html.gz.{i}").read_bytes() for i in (1,2))))'
node --test test/academy.test.js
```

GitHub Actions 在 Mac 上挂载镜像，检查两份可执行文件的架构和应用签名。在 Linux 上解开 NSIS 包，检查 x64 启动文件。两端都逐文件比对安装包中的 Knox 扩展和暂存目录。原生 Windows 安装流程和摄像头体验需用实际硬件验证。
