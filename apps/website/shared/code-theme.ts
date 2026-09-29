// Syntax colors are design tokens. Shiki writes each token's color as a CSS variable
// (`var(--code-keyword)` …), and the site maps those to system text tokens in
// app/assets/css/code.css. Code follows the color scheme, the theme and the contrast
// preference like everything else, and every color already passes 4.5:1 on its surface.
export const codeTheme = {
  name: 'ui-code',
  type: 'light' as const,
  colors: {
    'editor.foreground': 'var(--code-text)',
    'editor.background': 'var(--code-background)',
  },
  settings: [
    { settings: { foreground: 'var(--code-text)' } },
    {
      scope: ['comment', 'punctuation.definition.comment', 'string.comment'],
      settings: { foreground: 'var(--code-comment)', fontStyle: 'italic' },
    },
    {
      scope: ['punctuation', 'meta.brace', 'keyword.operator', 'meta.tag.sgml.doctype', 'punctuation.definition.tag'],
      settings: { foreground: 'var(--code-punctuation)' },
    },
    {
      scope: [
        'keyword',
        'storage',
        'storage.type',
        'storage.modifier',
        'keyword.control',
        'keyword.operator.new',
        'keyword.operator.expression',
        'keyword.operator.logical',
        'keyword.other.important',
        'keyword.control.at-rule',
        'punctuation.definition.keyword',
        'variable.language',
      ],
      settings: { foreground: 'var(--code-keyword)' },
    },
    {
      scope: ['entity.name.tag', 'support.class.component'],
      settings: { foreground: 'var(--code-tag)' },
    },
    {
      scope: ['entity.other.attribute-name', 'meta.attribute-with-value entity.other.attribute-name'],
      settings: { foreground: 'var(--code-attribute)' },
    },
    {
      scope: [
        'string',
        'string.quoted',
        'string.template',
        'string.unquoted.attribute-value',
        'punctuation.definition.string',
        'meta.attribute-with-value string',
      ],
      settings: { foreground: 'var(--code-string)' },
    },
    {
      scope: [
        'constant.numeric',
        'constant.language',
        'constant.character',
        'constant.other',
        'keyword.other.unit',
        'support.constant',
        'support.constant.property-value',
        'constant.other.color',
      ],
      settings: { foreground: 'var(--code-constant)' },
    },
    {
      scope: ['entity.name.function', 'support.function', 'variable.function', 'meta.function-call entity.name.function'],
      settings: { foreground: 'var(--code-function)' },
    },
    {
      scope: ['support.type.property-name', 'meta.property-name', 'variable.css', 'variable.argument.css', 'support.type.vendored.property-name', 'meta.object-literal.key'],
      settings: { foreground: 'var(--code-property)' },
    },
    {
      scope: [
        'entity.name.tag.css',
        'entity.other.attribute-name.class.css',
        'entity.other.attribute-name.id.css',
        'entity.other.attribute-name.pseudo-class.css',
        'entity.other.attribute-name.pseudo-element.css',
        'entity.other.attribute-name.attribute.css',
        'meta.selector',
      ],
      settings: { foreground: 'var(--code-selector)' },
    },
    {
      scope: ['entity.name.type', 'support.type', 'support.class', 'entity.name.class', 'entity.other.inherited-class'],
      settings: { foreground: 'var(--code-type)' },
    },
    { scope: ['markup.inserted', 'punctuation.definition.inserted'], settings: { foreground: 'var(--code-inserted)' } },
    { scope: ['markup.deleted', 'punctuation.definition.deleted'], settings: { foreground: 'var(--code-deleted)' } },
    { scope: ['markup.heading', 'markup.bold'], settings: { fontStyle: 'bold' } },
    { scope: ['markup.italic'], settings: { fontStyle: 'italic' } },
  ],
}
