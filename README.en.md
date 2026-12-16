<p align="center"><img src="build/Knox.svg" width="66" alt="Knox"></p>
<h1 align="center">Knox IDE</h1>
<p align="center"><strong>Turn a topic into a coding course you can edit, run and take offline.</strong></p>
<p align="center"><a href="README.md">简体中文</a> · <a href="https://github.com/huhuluwa/knox-ide/releases/latest">Download</a> · <a href="examples/topic/python/course.pdf">Read a sample</a> · <a href="LICENSE">MIT</a></p>

Knox is a Chinese-language desktop editor based on VSCodium. Type a topic such as **Rust ownership and borrowing**. Knox looks up references, drafts lessons and gives you a project to build. In the sample below, you move a string in the first lesson and borrow word slices to build a frequency table in the last.

[![A four-chapter Rust course in Knox, with references and export controls](docs/images/rust-course.png)](examples/topic/rust/course.pdf)

## Try a project without an account

These Chinese lessons include reviewed, runnable examples. You can read the PDFs on GitHub. The ZIPs contain offline HTML, a PDF, source files and an editable course in JSON. Reading the lessons requires no AI service.

| Project | Try it | Take it offline |
| --- | --- | --- |
| Python ledger | [Read](examples/topic/python/course.pdf) · [Source](examples/topic/python/ch04_solution.py) · Save expenses as integer cents and reload them from CSV. | [Python course](https://github.com/huhuluwa/knox-ide/releases/download/v1.0.3/Knox-1.0.3-python-course.zip) |
| Rust word counter | [Read](examples/topic/rust/course.pdf) · [Source](examples/topic/rust/ch04_solution.rs) · Sort by frequency, then alphabetically for ties. | [Rust course](https://github.com/huhuluwa/knox-ide/releases/download/v1.0.3/Knox-1.0.3-rust-course.zip) |

From a clone, with Rust installed, run the example using only the standard library.

```sh
rustc --edition=2021 examples/topic/rust/ch04_solution.rs -o words
./words
```

You should get 11 words. Try replacing the input with `red blue red`. Recompile and check that `red` appears twice.

## Get 1.0.3

- **[macOS Apple Silicon](https://github.com/huhuluwa/knox-ide/releases/download/v1.0.3/Knox-1.0.3-mac-arm64.dmg)**. Drag Knox IDE into Applications. Tested on macOS, ad hoc signed and not notarized.
- **[Windows x64](https://github.com/huhuluwa/knox-ide/releases/download/v1.0.3/Knox-1.0.3-win-x64-Setup.exe)**. Unsigned per-user installer. The NSIS checksum and file payloads were checked. Native Windows testing is pending.
- **[Linux x64 preview](https://github.com/huhuluwa/knox-ide/releases/download/v1.0.3/Knox-1.0.3-linux-x64.tar.gz)**. Extract and run `./Knox-1.0.3/knox` as a regular user. Smoke tested in a Debian 13 x86-64 VM with Xvfb.

**[All 143 lessons offline](https://github.com/huhuluwa/knox-ide/releases/download/v1.0.3/Knox-1.0.3-offline-lessons.zip)** · About 32 MB. Extract and open `课程工坊/index.html` or read the 153-page PDF.

<details>
<summary>Watch the 18-second offline demo · From a star chart to an event pass</summary>

Open HTML chapter 3 in the Chinese course library. Replace the exercise with these four lines.

```html
<figure>
  <img src="stars.svg" alt="三颗亮星连成三角形">
  <figcaption>夏季大三角</figcaption>
</figure>
```

Run the checks. All three should pass. Remove the `alt` attribute and check again. Restore the description, then open the final example and enter a nickname and date for a printable stargazing pass.

![A learner adds alternative text, runs three checks, previews the pass and exports the source offline](docs/images/observing-night.webp)

</details>

[Release notes and checksums](https://github.com/huhuluwa/knox-ide/releases/tag/v1.0.3) · [Build instructions](docs/build.md)

## Make your own course

Open **课程工坊** (Course workshop), select **＋ 主题制课** (New course) and enter a topic. Choose a provider, review the search setting, then select **生成并保存课程** (Generate and save). You can start with just a topic or provide notes and a public URL. Check the citations and code before running a generated exercise.

The eight built-in tracks contain 143 chapters on C, Python, Rust, HTML, JavaScript, Three.js, Rust performance and the Strek vector editor. The app and courses are in Chinese. Language toolchains and model weights are separate downloads.

Knox supports a local model service, Codex CLI and API connections. Model and reasoning options vary by provider. Online research is on by default for new courses. It can contact public documentation sites and model providers. Cloud calls may incur charges. Keep confirmations on when trying unfamiliar projects.

## Develop

Run `node --test test/*.test.js` using Node.js 24. The suite runs without a model key. Start with the [extension](extension), the [course catalog](extension/learn/studio/catalog.js) or the [build scripts](build).

[Contributing](CONTRIBUTING.md) · [Issues](https://github.com/huhuluwa/knox-ide/issues/new/choose) · [MIT license](LICENSE) · [Third-party notices](THIRD_PARTY.md)
