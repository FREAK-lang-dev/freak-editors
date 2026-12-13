#!/usr/bin/env python3
"""Exercise Zed's actual checked-in parser and queries using Tree-sitter."""
from pathlib import Path
import argparse
import os
import re
import shutil
import subprocess
import tempfile
import tomllib

ROOT = Path(__file__).resolve().parents[1]
GRAMMAR = ROOT / "zed/freak-lang/grammars/freak"
LANGUAGE = ROOT / "zed/freak-lang/languages/freak"
SAMPLE = ROOT / "tests/sample.fk"
KOMA_SAMPLE = ROOT / "tests/koma/sample.koma"
EXTERN = ROOT / "tests/extern.fk"
CLI = ROOT / "node_modules/tree-sitter-cli" / (
    "tree-sitter.exe" if os.name == "nt" else "tree-sitter"
)


def run(*args: str, grammar: Path | None = None) -> str:
    result = subprocess.run([str(CLI), *args], cwd=grammar or GRAMMAR, text=True,
                            capture_output=True, check=True)
    return result.stdout


def main() -> None:
    parsed = run("parse", str(SAMPLE))
    assert "ERROR" not in parsed and "MISSING" not in parsed, parsed
    native_ffi = run("parse", str(EXTERN))
    assert "ERROR" not in native_ffi and "MISSING" not in native_ffi, native_ffi
    assert all(node in native_ffi for node in ("extern_block", "extern_member", "extern_attribute")), native_ffi
    indent = run("query", str(LANGUAGE / "indents.scm"), str(EXTERN))
    assert re.search(r"capture: (?:\d+ - )?indent, start: \(2, \d+\), end: \(5, \d+\)", indent), indent
    expected = {
        "highlights": [("keyword", "pilot"), ("function", "greet"),
                       ("type.builtin", "word"), ("number", "42"),
                       ("string", "Hello, "), ("keyword.control", "break"),
                       ("keyword.control", "continue"),
                       ("keyword.control", "while"), ("keyword.control", "with"),
                       ("keyword.control", "step"), ("keyword", "grounded"),
                       ("operator", "..="), ("punctuation.delimiter", ";"),
                       ("constant.builtin", "TRUE"), ("string.escape", "\\{"),
                       ("comment.doc", "--! Module docs for the sample."),
                       ("comment.doc", "--- Documents the shape below."),
                       ("comment", "---- banner stays a plain comment")],
        "outline": [("name", "greet"), ("name", "Point"), ("name", "loops")],
        "brackets": [("open", "{"), ("close", "}")],
        "indents": [("start", "{"), ("end", "}")],
    }
    for name, captures in expected.items():
        result = run("query", str(LANGUAGE / f"{name}.scm"), str(SAMPLE))
        for capture, text in captures:
            # A comment capture may end with the line break (Windows CRLF
            # checkouts), which pushes the closing backtick to the next line.
            closer = "" if capture.startswith("comment") else "`"
            assert any(f" - {capture}," in line and f"text: `{text}{closer}" in line
                       for line in result.splitlines()), (name, capture, text, result)
        if name == "indents":
            # Zed discards single-line @indent captures. The captured range
            # must span the body, not just the opening brace.
            ranges = re.findall(r"capture: (?:\d+ - )?indent, start: \((\d+), \d+\), end: \((\d+), \d+\)", result)
            assert len(ranges) >= 4, result
            assert all(int(end) > int(start) for start, end in ranges), result
    doc_lines = run("query", str(LANGUAGE / "highlights.scm"), str(SAMPLE)).splitlines()
    assert not any(" - comment.doc," in line and "text: `----" in line for line in doc_lines), doc_lines
    assert not any(" - comment," in line and "text: `--- " in line for line in doc_lines), doc_lines
    highlights = run("query", str(LANGUAGE / "highlights.scm"), str(EXTERN))
    for capture, token in (("type.builtin", "C"), ("property", "target_arch"),
                           ("attribute", "link_name"), ("function", "root")):
        assert any(f" - {capture}," in line and f"text: `{token}`" in line
                   for line in highlights.splitlines()), (capture, token, highlights)
    print("Zed: sample parses without errors; all four queries compile and capture expected syntax")


def check_koma(grammar: Path) -> None:
    parsed = run("parse", str(KOMA_SAMPLE), grammar=grammar)
    assert "ERROR" not in parsed and "MISSING" not in parsed, parsed
    languages = LANGUAGE.parent / "koma"
    for query, captures in {
        "highlights": [("keyword", "stir"), ("keyword", "@click"), ("tag", "koma:card")],
        "outline": [("name", "counter"), ("name", "bump")],
        "injections": [("injection.content", "count > 9")],
    }.items():
        result = run("query", str(languages / f"{query}.scm"), str(KOMA_SAMPLE), grammar=grammar)
        for capture, token in captures:
            assert any(f" - {capture}," in line and f"text: `{token}`" in line
                       for line in result.splitlines()), (query, capture, token, result)
    print("Zed: pinned Koma parser, highlights, outline and FREAK injections passed")


def fetch_grammar(entry: dict, directory: Path) -> Path:
    assert re.fullmatch(r"[0-9a-f]{40}", entry["rev"])
    for command in (["git", "init", "--quiet"],
                    ["git", "fetch", "--depth=1", entry["repository"], entry["rev"]],
                    ["git", "checkout", "--quiet", "--detach", "FETCH_HEAD"]):
        subprocess.run(command, cwd=directory, check=True, timeout=120)
    return directory / entry.get("path", "")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--remote", action="store_true", help="Test the exact grammar Zed downloads")
    if parser.parse_args().remote:
        manifest = tomllib.loads((ROOT / "zed/freak-lang/extension.toml").read_text())
        with tempfile.TemporaryDirectory(prefix="freak-grammar-") as temporary:
            GRAMMAR = fetch_grammar(manifest["grammars"]["freak"], Path(temporary))
            main()
        with tempfile.TemporaryDirectory(prefix="koma-grammar-") as temporary:
            check_koma(fetch_grammar(manifest["grammars"]["koma"], Path(temporary)))
    else:
        # Tree-sitter can write native build outputs beside the grammar.
        # Keep even the local smoke out of the source checkout.
        with tempfile.TemporaryDirectory(prefix="freak-grammar-local-") as temporary:
            source = GRAMMAR
            GRAMMAR = Path(temporary)
            shutil.copytree(source / "src", GRAMMAR / "src")
            for name in ("grammar.js", "tree-sitter.json", "package.json"):
                shutil.copyfile(source / name, GRAMMAR / name)
            main()
