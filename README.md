# FREAK editors

Editor integrations and release packaging for the [FREAK language](https://github.com/FREAK-lang-dev/Freak-lang).
This repository owns the VS Code, Zed, Lite XL and Vim/Neovim plugins, their snippets and
queries, the lightweight Python LSP, and the tooling that produces release
downloads. Editor release 0.15.4 supports the FREAK 0.16.1 and 0.16.2 toolchains and keeps
the Python language server available for earlier installations.

| Download | Install | Included support |
|---|---|---|
| `freak-vscode-<version>.vsix` | VS Code: **Extensions: Install from VSIX...** | Highlighting, snippets, brackets, file icon, Run/Check/Build/Test and Hangar commands, bundled Python LSP client/server |
| `freak-zed-<version>.zip` | Extract, then Zed: **Install Dev Extension** on `freak-zed` | FREAK and Koma highlighting and outline, FREAK snippets, brackets and indentation |
| `freak-litexl-<version>.zip` | Extract into Lite XL's `plugins` directory | FREAK and Koma highlighting, Markdown fences, comments, bundled Python LSP server for the `lsp` plugin |
| `freak-vim-<version>.zip` | Extract into a Vim or Neovim `pack/*/start` directory | FREAK and Koma highlighting, Markdown fences and comments, FREAK indentation, Neovim Tree-sitter and LSP integration |

See the [VS Code](vscode/freak-lang/README.md), [Zed](zed/freak-lang/README.md),
[Lite XL](litexl/README.md) and [Vim/Neovim](vim/README.md) installation guides. Packages include licenses
and ship with `SHA256SUMS`. VS Code-compatible editors that support VSIX
installation may use that asset; no marketplace publications are added here.

The Python LSP provides lightweight text-based completion, hover, go to
definition within a file, and basic diagnostics. When a `freak` 0.15.0 or later
compiler is installed it also runs `freak check` on open and save and reports
the compiler's errors until the next edit; without one those diagnostics are
simply absent. It adds
no type or borrow analysis of its own.

`freak-lsp` is the native language server, written in FREAK on the Maverick
(V4) compiler in Freak-lang (`python src/compiler/v4/tools/build_lsp.py`). It answers
hover, go to definition, document symbols and completion from the compiler's
own queries, runs `freak check` on open and save, and can add live Maverick
diagnostics on edits. VS Code tries `freak lsp` from the selected compiler
first, then a standalone `freak-lsp`, with version checks for builds that
report a release version. It falls back to the bundled Python server. Zed
and Neovim start `freak-lsp` when it is on PATH. The other editors can also
use the bundled server through their command override. Grammar coverage does not
imply that every highlighted form is implemented in the shipping compiler.

## Build and verify

Use Node.js 22+, Python 3.11+, Git, and a C compiler for Tree-sitter checks.
From this repository's root:

```sh
npm ci
python -m pip install -r lsp/requirements.txt
npm test
python -u tests/editor_grammars.py --remote
python -u tests/vim_highlighting.py --treesitter   # needs vim, nvim and a C compiler
python -u tools/package_editors.py --output dist/editors
python -u tests/editor_packages.py --artifacts dist/editors
python -u tests/lsp_stdio.py dist/editors/freak-vscode-0.15.4.vsix
```

Prefer a Python virtual environment. The packager installs locked VS Code runtime
dependencies in a temporary staging directory; it does not use the checked-in
`node_modules`. The canonical bundled server is `lsp/freak_lsp.py`. The compatibility
copies under `vscode/freak-lang` remain for direct extension development.

## Release ownership

`VERSION` controls standalone editor releases. When a push to `main` carries a
`VERSION` that has no `v<version>` tag yet, the release workflow builds, tests,
checksums, and publishes all four downloads and creates the tag at that commit;
merging a pull request that bumps `VERSION` is therefore what releases. Pushing
a matching `v<version>` tag by hand does the same for the tagged commit. A
version that already has a release is never rebuilt. No tag or release is
created by building locally.

FREAK language releases call `.github/workflows/editor-packages.yml` at a pinned
commit, supplying `version` (the compiler release version) and `revision` (the same
immutable freak-editors commit). The reusable workflow explicitly checks out this
repository, even when called from the language repository. It uploads the
`editor-packages` artifact to the caller's run; the caller attaches it to its own
release and incorporates the files in its checksums.

`tools/package_editors.py --version <major.minor.patch>` stamps only staged
manifests. The Lite XL archive has no manifest and takes the version in its name. Development versions stay unchanged. Zed retains the separately
pinned grammar from `FREAK-lang-dev/tree-sitter-freak`; CI fetches and tests that
exact revision. Updating the integration requires updating both the reusable
workflow ref and `revision` in the language repository after the editor change
has passed review.
