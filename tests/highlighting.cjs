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
    ['stir outside', ['stir', 'keyword.control.koma', true]],
    ['```text'],
    ['@koma plain', ['@koma', 'keyword.control.koma', true]],
    ['```'],
  ]);
  registry.dispose();
  console.log(`VS Code: ${cases.length} FREAK token checks plus Kamishibai and Markdown scopes passed`);
})().catch(error => { console.error(error); process.exitCode = 1; });
