# 先完成一个小作品

每门课的 `ch01_example` 是第一段代码，`ch04_solution` 是结课参考解。读完一道题，先写自己的版本，再看参考解。示例来自本地模型生成的四章草稿，经过校订和运行检查。

## Python 记账本

[翻阅四章课](python/course.pdf) · [第一段示例](python/ch01_example.py) · [结课程序](python/ch04_solution.py)

在仓库根目录打开终端，运行下面的命令。只依赖 Python 3 标准库。程序在当前目录创建或追加 `账本.csv`，请用空的练习目录，输入模拟数据。

```sh
mkdir knox-ledger-demo
cd knox-ledger-demo
python3 ../examples/topic/python/ch04_solution.py
```

1. 输入 `餐饮`，按回车，再输入 `800`。金额按分录入，合计应为 8.00 元。
2. 再运行最后一行，依次输入 `餐饮` 和 `2500`，合计应为 33.00 元。
3. 第三次运行时直接按回车，检查刚才的记录还在不在。试着输入负数，观察合计会不会改变。

Windows 如已安装 Python Launcher，可把 `python3` 换为 `py -3`。

## Rust 词频表

[翻阅四章课](rust/course.pdf) · [第一段示例](rust/ch01_example.rs) · [结课程序](rust/ch04_solution.rs)

回到仓库根目录，使用已安装的 Rust 编译器运行下面两行。

```sh
rustc --edition=2021 examples/topic/rust/ch04_solution.rs -o words
./words
```

第一行是 `total words: 11`，接下来是出现三次的 `the`。把字符串换成 `red blue red` 后重新编译，预期结果是 3 个词，其中 `red` 两次，`blue` 一次。想一想，为什么这里的词频表可以借用原文，而不必为每个词复制一个字符串？

## 导入课程

在 Knox 的「课程工坊」中点「导入」，选 [Python](python/course.json) 或 [Rust](rust/course.json) 的 `course.json`。可以修改章节和练习，再导出自己的版本。离线包里的「教程.html」可直接用浏览器打开。

[返回首页](../../README.md)
