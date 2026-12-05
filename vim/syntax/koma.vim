" Kamishibai templates use FREAK expressions among HTML-like tags.
if exists('b:current_syntax')
  finish
endif

let s:cpo_save = &cpo
set cpo&vim
syn include @komaFreak syntax/freak.vim
unlet! b:current_syntax
syn sync minlines=100

syn match komaComment /^\s*@--.*/
syn region komaMarkupComment start=/<!--/ end=/-->/
syn match komaEscape /\\[{}]/
syn region komaHole matchgroup=komaDelimiter start=/{!\?/ end=/}/ contains=@komaFreak,komaBrace
syn region komaBrace contained matchgroup=komaDelimiter start=/{/ end=/}/ contains=@komaFreak,komaBrace,komaMutation
syn match komaMutation /\<stir\>/ contained

syn region komaTag matchgroup=komaDelimiter start=+</\?\ze[A-Za-z]+ end=+/\?>+ contains=komaTagName,komaAttribute,komaBinding,komaValue
syn match komaAttribute /[A-Za-z_][A-Za-z0-9:_-]*/ contained
syn match komaBinding /[@?][A-Za-z_][A-Za-z0-9:_-]*/ contained
syn match komaTagName +\%(</\?\)\@<=[A-Za-z][A-Za-z0-9:_-]*+ contained
syn region komaValue contained start=/"/ end=/"/ contains=komaHole,komaEscape
syn region komaValue contained start=/'/ end=/'/ contains=komaHole,komaEscape

syn region komaDirectiveLine start=/^\s*\%(}\s*\)\?\ze@\%(koma\|use\|gift\|hold\|cue\|code\|title\|if\|else\|each\)\>/ end=/$/
      \ contains=@komaFreak,komaDirective,komaName,komaWords,komaCodeBlock,komaMutation
syn match komaDirective /@\%(koma\|use\|gift\|hold\|cue\|code\|title\|if\|else\|each\)\>/ contained
syn match komaName /\%(^\s*@\%(koma\|cue\)\s\+\)\@<=[A-Za-z_][A-Za-z0-9_]*/ contained
syn match komaWords /\%(^\s*@hold\s\+\)\@<=words\>/ contained
syn region komaCodeBlock contained matchgroup=komaDelimiter
      \ start=/\%(^\s*@\%(cue\s\+[A-Za-z_][A-Za-z0-9_]*\|code\)\s*\)\@<={/
      \ end=/}/ contains=@komaFreak,komaBrace,komaMutation

hi def link komaComment Comment
hi def link komaMarkupComment Comment
hi def link komaEscape SpecialChar
hi def link komaDelimiter Delimiter
hi def link komaMutation Keyword
hi def link komaTagName Function
hi def link komaAttribute Type
hi def link komaBinding Keyword
hi def link komaValue String
hi def link komaDirective Keyword
hi def link komaName Function
hi def link komaWords Type

let b:current_syntax = 'koma'
let &cpo = s:cpo_save
unlet s:cpo_save
