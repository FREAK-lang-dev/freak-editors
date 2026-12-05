(((cue (code_block (freak_code) @injection.content)))
 (#set! injection.language "freak")
 (#set! injection.include-children))

(((code (code_block (freak_code) @injection.content)))
 (#set! injection.language "freak")
 (#set! injection.include-children))

(((hole (freak_code) @injection.content))
 (#set! injection.language "freak")
 (#set! injection.include-children))

([(line_code) (condition)] @injection.content
 (#set! injection.language "freak"))
