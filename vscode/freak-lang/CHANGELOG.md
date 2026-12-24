# Changelog

## [Unreleased]

- Highlight FreakScript `.fks` files, scripts that start with an `fks` shebang,
  and `freakscript` or `fks` code fences in Markdown.
- Stop a literal `{` in a string (`"{"`, JSON text) or a lifetime (`'a`) from
  colouring the rest of the file as a string.
- Highlight bitwise operators, `=>`, number suffixes, `dyn`, `move`, `as`, the
  anime operators, FFI types and every part of a `std::fs::read` path.
- Leave `power`, `mood`, `step`, `test` and `expect` alone where they are
  ordinary names, and any name after a dot.

## [0.15.4] - 2026-12-23

- Run Hangar commands through `hangar` instead of `freak hangar`, which FREAK
  releases after 0.16.1 no longer have.
- Highlight `---` and `--!` documentation comments.

## [0.15.3] - 2026-12-05

- Discover the compiler's bundled language server and check its version before
  starting it. Keep standalone native servers and the Python fallback.
- Choose shipping V3.5 or Maverick preview completions in VS Code when the
  native server supports language modes.
- Search the Hangar registry and show the dependency tree from the Command
  Palette. Test Project selects the active workspace folder or its enclosing
  Hangar project.
- Align snippets and Python completions with shipping FREAK syntax.
- Highlight native extern blocks, Kamishibai `.koma` files and FREAK code
  fences in Markdown.

## [0.15.2] - 2026-11-20

### Added
- Vim and Neovim support (`freak-vim-<version>.zip`): highlighting, indentation
  and comments; in Neovim, tree-sitter highlights and folds through
  nvim-treesitter and automatic `freak-lsp` startup
- `freak.lsp.server` (`auto`, `freak-lsp`, `python`): `auto` starts the native
  `freak-lsp` server when it is on PATH or next to the compiler, and keeps the
  bundled Python server otherwise
- `freak.diagnostics.maverick` for live Maverick (V4) diagnostics from `freak-lsp`
- Zed launches `freak-lsp` for `.fk` files when it is on PATH

### Fixed
- Method calls such as `a.b(1)` highlight as calls in Zed and Neovim
  (tree-sitter-freak now parses them as method calls)

## [0.15.1] - 2026-10-18

### Added
- Hangar commands for FREAK 0.15.1: install, update, add, outdated, audit,
  registry log in / account / log out, and publish (dry run, or confirmed)
- `freak.build.optimization` and `freak.build.lto` settings for the new
  `--O0`..`--O3`, `--tlto` and `--flto` flags on Run and Build
- `freak.diagnosticCast` setting for `--diagnostic-cast` on Run, Build and Check
- `freak.lsp.command` to launch a different stdio language server in place of
  the bundled Python one

### Fixed
- `pilot mut x = ...` bindings now show up in completion and go to definition
- Files whose names contain `%` escapes are checked as the right file
- Compiler diagnostics appear for files with CRLF line endings
- Rapid saves stop the superseded `freak check` instead of stacking processes

## [0.15.0] - 2026-10-13

### Added
- FREAK 0.15.0 syntax: `while`, `repeat while`, `repeat N times with i`, ranges
  (`..`, `..=`, `step`), C-style `for`, `grounded pilot`, `;` separators,
  capitalised truth literals, and the `\{`, `\}` and `\xHH` escapes
- Compiler diagnostics from `freak check` on open and save
- Run, Check, Build and Test commands with a Problems-panel matcher
- Status bar item showing the installed compiler version
- Go to definition within a file
- Eight snippets for the new loops, `grounded pilot` and `fs::read_checked`

### Changed
- Any `@annotation` is highlighted, not only a fixed list
- Declared task, shape and pilot names receive their own scopes
- `freak.lsp.pythonPath` is auto-detected when empty

### Fixed
- The `when` snippet used `=>`; arms use `->`
- `repeat until` was highlighted only as `repeat`

## [0.1.0] - 2026-03-26

### Added
- TextMate grammar for full FREAK syntax highlighting
- 25+ code snippets for common patterns
- Language configuration (brackets, comments, folding)
- String interpolation highlighting
- Annotation highlighting (@protagonist, @nakige, etc.)
- Namespace/module syntax highlighting (std::fs::read)
