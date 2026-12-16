# Third-party software and notices

[MIT](LICENSE) covers the original Knox work. The following projects retain their own licenses, copyrights and notices. Knox IDE is an independent project.

| Component | Distribution and credits |
| --- | --- |
| [VSCodium 1.143.17232](https://github.com/VSCodium/vscodium/releases/tag/1.143.17232) and [Code - OSS](https://github.com/microsoft/vscode) | MIT. Copyright Microsoft Corporation and VSCodium contributors. The desktop packages include the upstream license, third-party notices and Chromium notices. Knox customizes published binaries. |
| [Simplified Chinese language pack](https://github.com/microsoft/vscode-loc) | MIT. Copyright Microsoft Corporation. The build uses translations from MS-CEINTL.vscode-language-pack-zh-hans 1.148.0. [Build details](build/NOTICE.txt) |
| [Three.js r180](https://github.com/mrdoob/three.js/tree/r180) | [MIT and copyright notice](extension/learn/bay/three.LICENSE.txt). [Pinned input sources](build/bay-sources.txt) |
| [Strek v0.2.4](https://github.com/HelgeSverre/strek/releases/tag/v0.2.4) | [MIT](extension/learn/studio/strek/upstream/LICENSE). Strek contributors. The Rust lessons use the unmodified [upstream source](extension/learn/studio/strek/upstream) and the desktop bundles include an independent upstream executable. The bundled Inter fonts carry the [SIL Open Font License](extension/learn/studio/strek/upstream/apps/gpui/assets/fonts/inter/OFL.txt). |
| jsdiff, htmlparser2, jsonrepair and dependencies | Vendored JavaScript with [diff notices](extension/vendor/diff.LICENSE) and [HTML and JSON notices](extension/vendor/html.LICENSE). |
| NSIS | [License and notices](build/NSIS-COPYING.txt) for the Windows installer toolchain. |
| [Strata](https://github.com/Niko1221/Strata) and optional models | Separate downloads. Review the [engine license](build/Strata-LICENSE.txt), the [Apache 2.0 text](build/Apache-2.0.txt) and the respective model terms before downloading or distributing model weights. |

[Build sources and SHA-256 pins](build/lock.json) · [Optional local components](build/local-lock.json)
