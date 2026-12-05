[(template_comment) (markup_comment)] @comment

["@koma" "@cue" "@code" "@use" "@hold" "@gift" "@title" "@if" "@each" "@else" "if"] @keyword
(mutation) @keyword
(declaration name: (identifier) @function)
(cue name: (identifier) @function)
(tag_name) @tag
(attribute_name) @attribute
(binding_name) @keyword
[(double_value) (single_value) (unquoted_value)] @string
(escape) @string.escape
(hole ["{" "{!" "}"] @punctuation.special)
(tag ["<" "</" ">" "/>"] @punctuation.bracket)
