const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { Registry, parseRawGrammar } = require('vscode-textmate');
const oniguruma = require('vscode-oniguruma');

(async () => {
  await oniguruma.loadWASM(fs.readFileSync(require.resolve('vscode-oniguruma/release/onig.wasm')).buffer);
  const dir = path.join(__dirname, '../vscode/freak-lang/syntaxes');
  const files = {
    'source.freak': 'freak.tmLanguage.json',
    'source.freakscript': 'freakscript.tmLanguage.json',
    'text.html.koma': 'koma.tmLanguage.json',
    'markdown.freak.codeblock': 'markdown-freak.tmLanguage.json',
  };
  const registry = new Registry({
    onigLib: Promise.resolve({
      createOnigScanner: patterns => new oniguruma.OnigScanner(patterns),
      createOnigString: text => new oniguruma.OnigString(text),
    }),
    loadGrammar: async scope => {
      const file = scope === 'text.html.markdown' ? process.env.FREAK_TEST_MARKDOWN_GRAMMAR
        : files[scope] && path.join(dir, files[scope]);
      if (file) return parseRawGrammar(fs.readFileSync(file, 'utf8'), file);
      return scope === 'text.html.markdown' ? {
        scopeName: scope,
        patterns: [{ begin: '^(`{3,}|~{3,}).*$', end: '^\\1$' }],
      } : null;
    },
    getInjections: scope => scope === 'text.html.markdown' ? ['markdown.freak.codeblock'] : [],
  });
  const grammar = await registry.loadGrammar('source.freak');
  const cases = [
    ['pilot answer: int = 42', 'pilot', 'keyword.declaration.freak'],
    ['pilot answer: int = 42', 'int', 'storage.type.primitive.freak'],
    ['pilot answer: int = 42', '42', 'constant.numeric.integer.freak'],
    ['task greet(name: word) -> void {', 'greet', 'entity.name.function.freak'],
    ['-- pilot answer = 42', 'pilot', 'comment.line.double-dash.freak'],
    ['--- Documents the task below.', 'Documents', 'comment.line.documentation.freak'],
    ['---', '---', 'comment.line.documentation.freak'],
    ['--! Module docs.', 'Module', 'comment.line.documentation.freak'],
    ['---- banner', 'banner', 'comment.line.double-dash.freak'],
    ['say "Hello, {name}!"', 'Hello', 'string.quoted.double.freak'],
    ['say "Hello, {name}!"', 'name', 'meta.interpolation.freak'],
    ['pilot ready = hai', 'hai', 'constant.language.boolean.freak'],
    ['give back answer', 'give back', 'keyword.control.freak'],
    ['while n < 3 { n += 1 }', 'while', 'keyword.control.freak'],
    ['repeat while n < 6 { n += 1 }', 'repeat while', 'keyword.control.freak'],
    ['repeat until n > 6 { n += 1 }', 'repeat until', 'keyword.control.freak'],
    ['repeat 10 times with i { }', 'times with', 'keyword.control.freak'],
    ['for each i in 0..=10 step 2 { }', '..=', 'keyword.operator.range.freak'],
    ['for each i in 0..=10 step 2 { }', 'step', 'keyword.control.freak'],
    ['for each i in 0..=10 step 2 { }', '10', 'constant.numeric.integer.freak'],
    ['for (pilot i = 0; i < 10; i += 1) { }', ';', 'punctuation.terminator.statement.freak'],
    ['for (pilot i = 0; i < 10; i += 1) { }', 'for', 'keyword.control.freak'],
    ['grounded pilot x = 1', 'grounded pilot', 'keyword.declaration.freak'],
    ['pilot ready = TRUE', 'TRUE', 'constant.language.boolean.freak'],
    ['say "\\{literal\\}"', '\\{', 'constant.character.escape.freak'],
    ['say "\\q"', '\\q', 'invalid.illegal.unknown-escape.freak'],
    ['pilot step = 2', 'step', 'variable.other.freak'],
    ['@side_character', 'side_character', 'storage.type.annotation.freak'],
    ['extern [C, link="math", if target_arch = "x86_64"] {', 'C', 'storage.type.abi.freak'],
    ['extern [C, link="math", if target_arch = "x86_64"] {', 'target_arch', 'entity.other.attribute-name.freak'],
    ['pilot link = 1', 'link', 'variable.other.freak'],
    // Interpolation holds code; other braces are text (bible 1.2).
    ['say "{fs::exists(\\"a.txt\\")}"', 'a.txt', 'meta.interpolation.freak'],
    ['say "{n * 100 / total}%"', '100', 'constant.numeric.integer.freak'],
    ['say "{fs::exists(\\"a:b\\")}"', 'exists', 'entity.name.function.call.freak'],
    ['pilot m:mood = .hype', 'mood', 'storage.type.special.freak'],
    ['for science, call()', 'for science', 'keyword.other.freak'],
    ['if ch == "{" { give back 1 }', 'give back', 'keyword.control.freak'],
    // Chars, lifetimes and number suffixes.
    ["pilot q: char = 'a'", "'a'", 'string.quoted.single.freak'],
    ["task longer<'a>(lend 'a x: word) -> word {", "'a", 'storage.modifier.lifetime.freak'],
    ["task longer<'a>(lend 'a x: word) -> word {", 'word', 'storage.type.primitive.freak'],
    ['pilot b = 200t', '200t', 'constant.numeric.integer.freak'],
    ['pilot r = 3.14f', '3.14f', 'constant.numeric.float.freak'],
    ['pilot o = 0o17', '0o17', 'invalid.illegal.octal.freak'],
    // Operators.
    ['pilot x = a & mask', '&', 'keyword.operator.bitwise.freak'],
    ['pilot x = 1 << 12', '<<', 'keyword.operator.bitwise.freak'],
    ['crc ^= byte', '^=', 'keyword.operator.assignment.freak'],
    ['task square(x: num) => x * x', '=>', 'keyword.operator.arrow.freak'],
    ['if a && b { }', '&&', 'invalid.illegal.operator.freak'],
    ['say base PLUS ULTRA emotion', 'PLUS ULTRA', 'keyword.operator.anime.freak'],
    // Keywords that were missing.
    ['fixed pilot d: dyn Speak = t', 'dyn', 'keyword.declaration.freak'],
    ['task f(p: *mut tiny) -> void', 'mut', 'keyword.declaration.freak'],
    ['use left::{value as left_value}', 'as', 'keyword.other.freak'],
    ['training arc until power >= 5 max 10 sessions {', 'until', 'keyword.control.freak'],
    ['training arc until power >= 5 max 10 sessions {', 'max', 'keyword.control.freak'],
    ['training arc until power >= 5 max 10 sessions {', 'sessions', 'keyword.control.freak'],
    ['only on TrueRoute from result {', 'from', 'keyword.control.freak'],
    ['sadly call()', 'sadly', 'keyword.other.freak'],
    // Declarations and paths.
    ['task first<T>(xs: List<T>) -> maybe<T> {', 'first', 'entity.name.function.freak'],
    ['variant Contact { Laser }', 'Contact', 'entity.name.type.freak'],
    ['impl Loud for Eishi {', 'for', 'keyword.declaration.freak'],
    ['impl Loud for Eishi {', 'Eishi', 'entity.name.type.freak'],
    ['pilot t = std::fs::read(p)', 'fs', 'entity.name.namespace.freak'],
    ['pilot t = std::fs::read(p)', 'read', 'entity.name.function.call.freak'],
    ['task f(v: std::ffi::c_int) -> void', 'c_int', 'support.type.ffi.freak'],
    ['pilot p: power<9000> = x', 'power', 'storage.type.special.freak'],
  ];
  // Words that are ordinary names here, whatever they mean elsewhere.
  const names = [
    ['self.power = 3', 'power'], ['task strike(power: int) -> void {', 'power'], ['if power > 5 { }', 'power'],
    ['pilot s = o.step - 1', 'step'], ['d.focused.bg = 1', 'focused'],
    ['if step and ready { }', 'step'], ['for each step in steps { }', 'step'],
    ['expect(app, "home", 200)', 'expect'], ['if not test { give back }', 'test'],
    ['say max(a, b)', 'max'], ['if alias == name { }', 'alias'],
  ];
  {
    const token = grammar.tokenizeLine('---- banner').tokens[0];
    assert(!token.scopes.includes('comment.line.documentation.freak'), `---- is not a doc comment: ${token.scopes}`);
  }
  for (const [line, text, scope] of cases) {
    const offset = line.indexOf(text);
    const token = grammar.tokenizeLine(line).tokens.find(t => t.startIndex <= offset && t.endIndex > offset);
    assert(token?.scopes.includes(scope), `${text}: expected ${scope}, got ${JSON.stringify(token)}`);
  }
  for (const [line, text] of names) {
    const offset = line.indexOf(text);
    const token = grammar.tokenizeLine(line).tokens.find(t => t.startIndex <= offset && t.endIndex > offset);
    assert(!/keyword|storage|constant/.test(token.scopes.join(' ')), `${line}: ${text} is a name, got ${token.scopes}`);
  }
  const checkLines = async (scopeName, rows) => {
    const grammar = await registry.loadGrammar(scopeName);
    let stack;
    for (const [line, ...expectations] of rows) {
      const result = grammar.tokenizeLine(line, stack);
      stack = result.ruleStack;
      for (const [text, scope, absent = false] of expectations) {
        const offset = line.indexOf(text);
        const token = result.tokens.find(t => t.startIndex <= offset && t.endIndex > offset);
        assert(token && token.scopes.includes(scope) !== absent,
          `${line}: ${text} ${absent ? 'unexpectedly has' : 'is missing'} ${scope}: ${token?.scopes}`);
      }
    }
  };
  // A literal brace or a lifetime must not colour the rest of the file.
  await checkLines('source.freak', [
    ['if ch == "{" or body == "{\\"id\\": 1" { say 1 }', ['or', 'keyword.operator.logical.freak'], ['say', 'keyword.other.freak']],
    ["task pick<'a>(lend 'a x: Point) -> Point {"],
    ['pilot after = 1', ['pilot', 'keyword.declaration.freak'], ['pilot', 'string.quoted.double.freak', true]],
    ['-- done', ['done', 'comment.line.double-dash.freak']],
    ['say "{foo \\"}"'],
    ['pilot last = 1', ['pilot', 'keyword.declaration.freak'], ['pilot', 'string.quoted.double.freak', true]],
  ]);
  // FreakScript differs from FREAK: every brace in a word interpolates, quotes
  // nest unescaped, octal and exponents exist, and a quote is not a char.
  await checkLines('source.freakscript', [
    ['#!/usr/bin/env fks', ['env', 'comment.line.shebang.freakscript']],
    ['say "got {names.join(", ")} and {len({"k": 1})} ok"',
      ['join', 'entity.name.function.call.freak'], ['", "', 'string.quoted.double.freakscript'],
      ['1', 'constant.numeric.integer.freakscript'], ['ok"', 'string.quoted.double.freakscript'],
      ['ok"', 'meta.interpolation.freakscript', true]],
    ['pilot fire: word = "\\u{1F525}"', ['word', 'storage.type.primitive.freakscript'],
      ['\\u{1F525}', 'constant.character.escape.freakscript']],
    ['pilot big = 0o17 + 2.5e-3', ['big', 'variable.other.freakscript'],
      ['0o17', 'constant.numeric.octal.freakscript'], ['2.5e-3', 'constant.numeric.float.freakscript']],
    ['say echo(int)', ['int', 'storage.type.primitive.freakscript', true]],
    ['task f(a:int, m: Map<word, int>) -> void {', ['int', 'storage.type.primitive.freakscript'],
      ['word', 'storage.type.primitive.freakscript'], ['void', 'storage.type.primitive.freakscript']],
    ['for science, say 1', ['science', 'keyword.other.freakscript']],
    ['say big', ['big', 'storage.type.primitive.freakscript', true]],
    ['curse "Kasumi saw everything"', ['curse', 'keyword.control.flow.freakscript']],
    ['prob[0.3] chance { say 1 }', ['prob', 'keyword.other.freakscript'], ['chance', 'keyword.other.freakscript']],
    ['task double(x) => x * 2', ['double', 'entity.name.function.freakscript']],
    ['for each i in 0..10 step 2 { }', ['step', 'keyword.control.freakscript']],
    ['pilot snap = copy || seen', ['copy', 'keyword.declaration.freakscript']],
    ['pilot ys = xs.copy()', ['copy', 'entity.name.function.call.freak']],
  ]);
  await checkLines('text.html.koma', [
    ['@-- @cue comment', ['@cue', 'comment.line.koma']],
    ['@koma counter', ['counter', 'entity.name.function.koma']],
    ['@hold words roster', ['words', 'storage.type.koma']],
    ['@cue bump {', ['bump', 'entity.name.function.koma']],
    ['  if count > 9 {', ['if', 'keyword.control.freak']],
    ['    stir count = count + 1', ['stir', 'keyword.control.koma']],
    ['  }'],
    ['  pilot label = "}"', ['pilot', 'keyword.declaration.freak']],
    ['}'],
    ['<koma:card @key="{ids[i]}" ?hidden="{count > 9}">',
      ['koma:card', 'entity.name.tag.html'], ['@key', 'keyword.other.attribute.koma'],
      ['?hidden', 'keyword.other.attribute.koma'], ['ids', 'meta.embedded.inline.freak']],
    ['\\{literal} {!word_from_int(count)}', ['\\{', 'constant.character.escape.koma'],
      ['word_from_int', 'meta.embedded.inline.freak']],
  ]);
  await checkLines('text.html.markdown', [
    ['~~~FK example'],
    ['pilot answer = 42', ['pilot', 'keyword.declaration.freak']],
    ['~~~~'],
    ['pilot outside', ['pilot', 'keyword.declaration.freak', true]],
    ['```koma'],
    ['@cue bump {'],
    ['  stir count = 2', ['stir', 'keyword.control.koma']],
    ['```'],
    ['```fks'],
    ['curse "no"', ['curse', 'keyword.control.flow.freakscript']],
    ['```'],
    ['stir outside', ['stir', 'keyword.control.koma', true]],
    ['```text'],
    ['@koma plain', ['@koma', 'keyword.control.koma', true]],
    ['```'],
  ]);
  registry.dispose();
  console.log(`VS Code: ${cases.length + names.length} FREAK token checks plus FreakScript, Kamishibai and Markdown scopes passed`);
})().catch(error => { console.error(error); process.exitCode = 1; });
