-- mod-version:3 priority:110
-- FREAK language support for Lite XL: syntax highlighting, and the bundled
-- language server when the lite-xl-lsp plugin is installed.
-- Load after the stock Markdown syntax so fences are registered before drawing.
local core = require "core"
local common = require "core.common"
local config = require "core.config"
local syntax = require "core.syntax"

config.plugins.language_freak = common.merge({
  -- Register the bundled Python language server with the lsp plugin.
  lsp = true,
  -- Interpreter with pygls installed (see requirements.txt).
  python = PLATFORM == "Windows" and "python" or "python3",
  -- Compiler used for `freak check` diagnostics on open and save.
  compiler = "freak",
  compiler_diagnostics = true,
  -- Command that starts a different FREAK language server over stdio, such as
  -- { "freak-lsp" }. When set it replaces the bundled Python server.
  server_command = nil,
}, config.plugins.language_freak)

local symbols = {}

local function add(kind, words)
  for word in words:gmatch("%S+") do
    symbols[word] = kind
  end
end

add("keyword", [[
  pilot fixed grounded mut task shape doctrine impl variant alias route launch
  extern use as dyn lend copy move
  if else when while repeat times with until for each in training arc
  give back break continue check got
  say done eventually foreshadow payoff deus_ex_machina isekai bringing trust
  test expect and or not
]])

add("keyword2", [[
  int uint num tiny bool word char void never float float32 big
  maybe result List Map Set Lineup Shared Weak mood prob power
]])

add("literal", [[
  true false yes no hai iie True False Yes No Hai Iie TRUE FALSE YES NO HAI IIE
  nobody some ok err self
]])

local freak = {
  name = "FREAK",
  files = { "%.fk$" },
  comment = "--",
  patterns = {
    { pattern = "%-%-.*",                    type = "comment"  },
    { pattern = { '"', '"', '\\' },          type = "string"   },
    { pattern = { "'", "'", '\\' },          type = "string"   },
    { pattern = "0x[%x_]+",                  type = "number"   },
    { pattern = "0b[01_]+",                  type = "number"   },
    { pattern = "0o[0-7_]+",                 type = "number"   },
    { pattern = "%d[%d_]*%.%d[%d_]*",        type = "number"   },
    { pattern = "%d[%d_]*",                  type = "number"   },
    { pattern = "@[%a_][%w_]*",              type = "keyword2" },
    { pattern = "%.%.=?",                    type = "operator" },
    { pattern = "|>",                        type = "operator" },
    { pattern = "[%+%-%*/%%=<>!?|]+",        type = "operator" },
    -- Mood literals: .chill, .hype, ...
    { pattern = "%.()mono_no_aware%f[^%w_]", type = { "normal", "literal" } },
    { pattern = "%.()muv_luv%f[^%w_]",       type = { "normal", "literal" } },
    { pattern = "%.()chill%f[^%w_]",         type = { "normal", "literal" } },
    { pattern = "%.()focused%f[^%w_]",       type = { "normal", "literal" } },
    { pattern = "%.()hype%f[^%w_]",          type = { "normal", "literal" } },
    -- Words that are keywords only in position, and ordinary names elsewhere.
    { pattern = "%f[%w_]step%f[%s]%s+%f[%w_(%-]",   type = "keyword" },
    { pattern = "%f[%w_]max%f[%s]%s+%f[%w_(]",      type = "keyword" },
    { pattern = "%f[%w_]sessions%f[%s]%s*%f[{]",    type = "keyword" },
    { pattern = "%f[%w_]to%s+be%f[^%w_]",           type = "keyword" },
    { pattern = "[%a_][%w_]*%f[(]",          type = "function" },
    { pattern = "%u[%w_]*",                  type = "keyword2" },
    { pattern = "[%a_][%w_]*",               type = "symbol"   },
  },
  symbols = symbols,
}
syntax.add(freak)

-- Koma uses FREAK inside {holes} and cue/code blocks. A nested brace pushes
-- another copy of the same syntax, so an inner block closes independently.
local expression = { symbols = common.merge({}, symbols), patterns = {} }
expression.symbols.stir = "keyword"
expression.symbols.words = "keyword2"
expression.patterns[1] = { pattern = { "{", "}", "\\" }, type = "operator", syntax = expression }
for _, pattern in ipairs(freak.patterns) do table.insert(expression.patterns, pattern) end

local escape = { pattern = "\\[{}]", type = "literal" }
local hole = { pattern = { "{!?", "}", "\\" }, type = "operator", syntax = expression }
local tag = { symbols = {}, patterns = {
  { pattern = "[@?][%a_][%w_:-]*", type = "keyword" },
  { pattern = "[%a_][%w_:-]*", type = "keyword2" },
} }
for _, quote in ipairs { '"', "'" } do
  table.insert(tag.patterns, {
    pattern = { quote, quote, "\\" }, type = "string",
    syntax = { symbols = {}, patterns = { escape, hole, { pattern = '[^' .. quote .. '{\\]+', type = "string" } } },
  })
end

local koma = {
  name = "Koma",
  files = { "%.koma$" },
  comment = "@--",
  symbols = {},
  patterns = {
    { pattern = "^%s*@%-%-.*", type = "comment" },
    { pattern = { "<!%-%-", "%-%->" }, type = "comment" },
    { pattern = { "^%s*@cue%s+[%a_][%w_]*%s*{", "}" }, type = "keyword", syntax = expression },
    { pattern = { "^%s*@code%s*{", "}" }, type = "keyword", syntax = expression },
    { pattern = { "^%s*@code%s+", "\n" }, type = "keyword", syntax = expression },
    { pattern = "^%s*@koma%s+()[%a_][%w_]*", type = { "keyword", "function" } },
    { pattern = "^%s*@[%a_][%w_]*", type = "keyword" },
    { pattern = { "</?[%a][%w_:-]*", "/?>" }, type = "function", syntax = tag },
    escape, hole,
  },
}
syntax.add(koma)

-- The stock Markdown plugin keeps an ordered table of fence patterns.
-- Add our aliases ahead of its generic fence without loading a disabled plugin.
local function add_markdown_fences()
  local markdown = syntax.get("README.md")
  if markdown.name ~= "Markdown" or not markdown.patterns then return end
  for _, marker in ipairs { "`", "~" } do
    local fence = marker:rep(3)
    for _, language in ipairs { { "freak|fk", freak }, { "koma", koma } } do
      table.insert(markdown.patterns, 1, {
        regex = { [[^\h*]] .. fence .. [[+\h*(?i:]] .. language[1] .. [[)(?=\s|$)]],
                  [[^\h*]] .. fence .. [[+\h*(?:\r?\n)?$]] },
        type = "string", syntax = language[2],
      })
    end
  end
end
add_markdown_fences()

-- The server sits beside this file in the installed plugin directory.
local function find_server()
  for _, root in ipairs { USERDIR, DATADIR } do
    local path = table.concat({ root, "plugins", "language_freak", "freak_lsp.py" }, PATHSEP)
    if system.get_file_info(path) then
      return path
    end
  end
end

-- Wait until every plugin has loaded, so a missing or disabled lsp plugin is
-- simply skipped rather than loaded behind the user's back.
core.add_thread(function()
  local options = config.plugins.language_freak
  local lsp = package.loaded["plugins.lsp"]
  if not options.lsp or type(lsp) ~= "table" or not lsp.add_server then
    return
  end
  local command = options.server_command
  if type(command) == "string" then command = { command } end
  if type(command) ~= "table" or #command == 0 then
    local server = find_server()
    if not server then
      core.warn("FREAK: freak_lsp.py not found in plugins/language_freak")
      return
    end
    command = { options.python, server, "--stdio" }
  end
  lsp.add_server {
    name = "freak-lsp",
    language = "freak",
    file_patterns = { "%.fk$" },
    command = command,
    init_options = {
      compilerPath = options.compiler,
      compilerDiagnostics = options.compiler_diagnostics,
    },
    verbose = false,
  }
end)
