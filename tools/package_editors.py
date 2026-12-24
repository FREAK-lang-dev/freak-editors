#!/usr/bin/env python3
"""Build release editor assets without modifying their source manifests.

Requires Node.js and `npm ci`. Standalone versions come from VERSION; callers may supply a compiler release version.
Zed and Neovim retain their independently pinned tree-sitter-freak revision. Lite XL
and Vim plugins carry no version manifest; the version appears only in the archive name.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import tempfile
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


VIM_FILES = [
    "README.md", "ftdetect/freak.vim", "ftplugin/freak.vim", "indent/freak.vim",
    "syntax/freak.vim", "plugin/freak.lua", "lua/freak/init.lua",
    "queries/freak/highlights.scm", "queries/freak/folds.scm",
    "ftplugin/koma.vim", "syntax/koma.vim", "plugin/freak_markdown.vim",
]


def read_version() -> str:
    return (ROOT / "VERSION").read_text(encoding="utf-8").strip()


def copy_files(source: Path, destination: Path, names: list[str]) -> None:
    for name in names:
        target = destination / name
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source / name, target)


def write_zip(archive_path: Path, stage: Path, root: Path) -> None:
    with zipfile.ZipFile(archive_path, "w", zipfile.ZIP_DEFLATED) as archive:
        for path in sorted(root.rglob("*")):
            if path.is_file():
                archive.write(path, path.relative_to(stage).as_posix())


def package(output: Path, version: str) -> list[Path]:
    if not re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+", version):
        raise SystemExit("Version must be major.minor.patch")
    vsce = ROOT / "node_modules/@vscode/vsce/vsce"
    if not vsce.is_file():
        raise SystemExit("Run npm ci before packaging")
    output = output.resolve()
    output.mkdir(parents=True, exist_ok=True)
    assets = [output / f"freak-vscode-{version}.vsix",
              output / f"freak-zed-{version}.zip",
              output / f"freak-litexl-{version}.zip",
              output / f"freak-vim-{version}.zip"]
    with tempfile.TemporaryDirectory(prefix="freak-editors-") as temporary:
        stage = Path(temporary)
        vscode = stage / "vscode"
        copy_files(ROOT / "vscode/freak-lang", vscode, [
            "package.json", "package-lock.json", ".vscodeignore", "README.md",
            "extension.js", "toolchain.js", "language-configuration.json",
            "syntaxes/freak.tmLanguage.json", "syntaxes/koma.tmLanguage.json",
            "syntaxes/markdown-freak.tmLanguage.json", "koma-language-configuration.json",
            "syntaxes/freakscript.tmLanguage.json", "freakscript-language-configuration.json",
            "icons/freak-file.svg",
            "snippets/freak.json",
        ])
        shutil.copyfile(ROOT / "LICENSE", vscode / "LICENSE")
        shutil.copyfile(ROOT / "lsp/freak_lsp.py", vscode / "freak_lsp.py")
        shutil.copyfile(ROOT / "lsp/requirements.txt", vscode / "requirements.txt")
        manifest = json.loads((vscode / "package.json").read_text(encoding="utf-8"))
        manifest["version"] = version
        (vscode / "package.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
        lock_path = vscode / "package-lock.json"
        lock = json.loads(lock_path.read_text(encoding="utf-8"))
        lock["version"] = version
        lock["packages"][""]["version"] = version
        lock_path.write_text(json.dumps(lock, indent=2) + "\n", encoding="utf-8")
        npm = shutil.which("npm.cmd" if os.name == "nt" else "npm")
        if npm is None:
            raise SystemExit("npm is required to install the VS Code runtime dependencies")
        subprocess.run([npm, "ci", "--omit=dev", "--ignore-scripts"], cwd=vscode, check=True)
        subprocess.run([
            "node", str(vsce), "package",
            "--out", str(assets[0]),
        ], cwd=vscode, check=True)

        zed = stage / "freak-zed"
        copy_files(ROOT / "zed/freak-lang", zed, [
            "extension.toml", "README.md", "snippets/freak.json",
            "languages/freak/config.toml", "languages/freak/highlights.scm",
            "languages/freak/brackets.scm", "languages/freak/indents.scm",
            "languages/freak/outline.scm",
            "languages/koma/config.toml", "languages/koma/highlights.scm",
            "languages/koma/injections.scm", "languages/koma/outline.scm",
            "Cargo.toml", "src/lib.rs",
        ])
        shutil.copyfile(ROOT / "LICENSE", zed / "LICENSE")
        manifest_path = zed / "extension.toml"
        manifest_text = manifest_path.read_text(encoding="utf-8")
        manifest_text = re.sub(r'^version = ".*"$', f'version = "{version}"', manifest_text, flags=re.M)
        manifest_path.write_text(manifest_text, encoding="utf-8", newline="\n")
        write_zip(assets[1], stage, zed)

        # Lite XL loads plugins/language_freak/init.lua, so the archive root is
        # the plugin directory itself.
        litexl = stage / "language_freak"
        copy_files(ROOT / "litexl", litexl, ["README.md"])
        copy_files(ROOT / "litexl/language_freak", litexl, ["init.lua"])
        shutil.copyfile(ROOT / "LICENSE", litexl / "LICENSE")
        shutil.copyfile(ROOT / "lsp/freak_lsp.py", litexl / "freak_lsp.py")
        shutil.copyfile(ROOT / "lsp/requirements.txt", litexl / "requirements.txt")
        write_zip(assets[2], stage, litexl)

        # One runtime directory for Vim and Neovim: extract it into a pack/*/start
        # directory, or point a plugin manager at it.
        vim = stage / "freak-vim"
        copy_files(ROOT / "vim", vim, VIM_FILES)
        shutil.copyfile(ROOT / "LICENSE", vim / "LICENSE")
        (vim / "lsp").mkdir()
        shutil.copyfile(ROOT / "lsp/freak_lsp.py", vim / "lsp/freak_lsp.py")
        shutil.copyfile(ROOT / "lsp/requirements.txt", vim / "lsp/requirements.txt")
        write_zip(assets[3], stage, vim)
    checksums = "".join(f"{hashlib.sha256(asset.read_bytes()).hexdigest()}  {asset.name}\n" for asset in assets)
    (output / "SHA256SUMS").write_text(checksums, encoding="utf-8", newline="\n")
    return assets


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--version", default=read_version())
    args = parser.parse_args()
    for asset in package(args.output, args.version):
        print(asset)


if __name__ == "__main__":
    main()
