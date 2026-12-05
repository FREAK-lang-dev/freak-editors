" Vim's Markdown runtime loads syntax files for these aliases.
if exists('g:loaded_freak_markdown')
  finish
endif
let g:loaded_freak_markdown = 1

let g:markdown_fenced_languages = get(g:, 'markdown_fenced_languages', [])
for s:fence in ['freak', 'fk=freak', 'koma']
  let s:alias = split(s:fence, '=')[0]
  if index(map(copy(g:markdown_fenced_languages), 'matchstr(v:val, "^[^=]*")'), s:alias) == -1
    call add(g:markdown_fenced_languages, s:fence)
  endif
endfor
unlet s:fence s:alias
