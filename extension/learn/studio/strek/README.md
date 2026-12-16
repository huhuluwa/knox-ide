# Strek 0.2.4 · 从一笔线到一枚矢量图标

打开上一级的「教程.html」学习 22 章。砺石的「课程工坊 → Strek」还提供运行判题、原码定位和启动原版三个入口。绘图窗口、菜单、快捷键与文件格式均来自原项目。

## 第一次打开

1. 在砺石里点「打开原版 Strek」。独立的 Strek 课程包另附「官方原版」目录，macOS 可使用其中的官方 pkg，Windows x64 解压其中的 zip 后运行 strek.exe。若手头只有源码，请到[官方发布页](https://github.com/HelgeSverre/strek/releases/tag/v0.2.4)获取对应版本。
2. 首屏为 Strek Showcase。新建文档后，点击顶部磁铁右边的小箭头，开启 Show grid。勾选 Snapping 和它下面的 Grid。间距 Spacing 设为 20，Major every 设为 4。屏幕太小时先放大，再数小格。
3. 按 R 拖矩形，O 拖椭圆，P 选钢笔。连续单击得到折线，按住拖动拉出贝塞尔手柄。Shift 约束到 45° 的倍数。Alt 或 Option 可产生独立手柄。至少三个点后回到首点闭合。开放路径用 Command + Enter 或 Ctrl + Enter 收笔。
4. 按 V 选择路径，进入 Edit Vector 后调整锚点和手柄。原版的钢笔按实际位置记录点，矩形等工具会使用网格候选。第 8 章和本目录的源码实验可验证这一区别。
5. 在 File 菜单打开 [第三阶段原稿](art/03-潮汐.strek.json)，先另存副本。图层顺序从底向上为夜空、月亮、远浪、浪尖、近浪、深水。选中任一层后可以修改颜色和轮廓。保存 .strek.json 便于再编辑，SVG 用在网页，PNG 用于预览。

## 三个进度

| 文档 | 学到的操作 | 原版导出 |
| --- | --- | --- |
| [01 夜空](art/01-夜空.strek.json) | 放置矩形和圆形 | [SVG](art/01-夜空.svg) · [PNG](art/01-夜空.png) |
| [02 远浪](art/02-远浪.strek.json) | 拖出两对水平手柄，回到起点闭合 | [SVG](art/02-远浪.svg) · [PNG](art/02-远浪.png) |
| [03 潮汐](art/03-潮汐.strek.json) | 用不同高度的路径和图层顺序塑造海浪 | [SVG](art/03-潮汐.svg) · [PNG](art/03-潮汐.png) |

![原生示例导出的潮汐图标](art/03-潮汐.png)

## 如何读原仓库

[Strek 的固定提交](https://github.com/HelgeSverre/strek/tree/24a7ba1ea827a22adf4bf3ef08a55dba501b0f8b) 与官方 v0.2.4 发布源码一致。这里的 [upstream](upstream) 保留了全部 147 份原文件。上游教程、原始演示和许可见 [README](upstream/README.md)、[原版演示](upstream/docs/assets/strek-showcase.gif)、[MIT 许可](upstream/LICENSE) 和 [Inter 字体许可](upstream/apps/gpui/assets/fonts/inter/OFL.txt)。

| 动作 | 首先看哪里 | 继续追踪 |
| --- | --- | --- |
| 运行、选工具 | [main.rs](upstream/apps/gpui/src/main.rs) 的 main | [commands.rs](upstream/apps/gpui/src/commands.rs) 的 tool.pen |
| 改格距、开启吸附 | [precision.rs](upstream/crates/editor_core/src/precision.rs) 的 GridSettings | [snap.rs](upstream/crates/editor_core/src/snap.rs) 的 find_snap_with_bypass |
| 点击并拖动 | [editor.rs](upstream/crates/editor_core/src/editor.rs) 的 pen_pointer_down、pen_pointer_move | [path.rs](upstream/crates/editor_core/src/path.rs) 的 PathAnchor 和 segment_controls |
| 结束绘制、撤销 | editor.rs 的 commit_pen_session | [history.rs](upstream/crates/editor_core/src/history.rs) 的 undo_entry |
| 保存、导出 | [document_io.rs](upstream/apps/gpui/src/document_io.rs) 的 normalize_document_path | [render_svg](upstream/crates/render_svg/src/lib.rs) 的 path_to_d |

## 运行方式

- 零基础练习在上一级「练习」目录，同名「示例」和「参考」分别是教学例子和完整答案。砺石内可直接运行。终端需 Rust 编译器，例如在「参考」目录执行 `rustc --edition=2021 06.rs -o lesson`，再运行 `./lesson 103`，Windows 用 `.\lesson.exe 103`。正确结果是 100。原码摘录有上下文依赖，课堂练习可以独立编译。
- [源码实验](workshop/main.rs) 在独立 Cargo 工程中直接引用原库。只需 Rust 和 Cargo，首次下载依赖需要联网。在 workshop 目录运行 `cargo test --locked`，可验证网格设置、容差边界、矩形和钢笔的落点差异、手柄及三份真实文档。运行 `cargo run --locked --quiet` 会在终端输出「潮汐」SVG。传入自己保存的 .strek.json 路径即可读取新作品。
- 如果想从头编译完整原版，进入 upstream 目录，按其 README 安装系统依赖，然后运行 `cargo test --locked --workspace --lib --bins` 和 `cargo run --locked -p strek`。图形界面需要 GPUI 和平台开发工具。安装砺石随附的官方程序可以跳过源码构建。

## 为什么选择这个项目

[IconYard](https://github.com/Masashi-desu/IconYard) 的[在线原版](https://masashi-desu.github.io/IconYard/)可以逐个点选网格交点，再通过第三点调整圆弧。它的深色方格界面最接近这条线索。[Dotgrid](https://github.com/hundredrabbits/Dotgrid) 也利用格点作图，并支持贝塞尔曲线、镜像与图层。仅靠描述无法唯一确定当时看到的是哪个项目。

作为 Rust 教程，Strek 的优势在于它本身使用 Rust，钢笔、文档、图层和 SVG 导出都有可逐行追踪的代码。需要更广的图形工具时可以继续看 [Graphite](https://github.com/GraphiteEditor/Graphite)。想了解 Figma 式组件设计、布局和原型协作，可比较 [OpenPencil](https://github.com/open-pencil/open-pencil) 和 [Penpot](https://github.com/penpot/penpot)。

课程、图解和「潮汐」文件是独立教学材料，原作者的应用与源码保持原样。
