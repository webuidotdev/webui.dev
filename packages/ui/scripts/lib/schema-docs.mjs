// Build transform for the production bundles (npm and CDN): drops the documentation that
// `defineElement` schemas carry for the manifest and the docs, so it doesn't ship to browsers.
//
//   - every `description` inside the object literal passed to `defineElement(…)`: the element's,
//     its props', events', methods' and anatomy parts' (also inside consts the literal refers to);
//   - the descriptions of `states`, `commands` and `timelines` written as `{ name: description }`
//     records: the record becomes the plain list of names, the other form a `NamedList` takes;
//   - comments and extra white space in `mechanics` and `documentMechanics` strings written in
//     the schema (`?inline` CSS imports are minified by the CSS pipeline instead).
//
// The runtime never reads a description (docs/contracts/element-api.md §3). The manifest
// generator (tooling/scripts/manifest.mjs) reads the schema.ts sources, not the bundles, so the
// Custom Elements Manifest, the types and the docs keep every description. The development build
// (`development` condition) keeps them too.
import { parseSync } from 'vite'

const SCHEMA = /[\\/]packages[\\/]elements[\\/][^\\/]+[\\/]schema\.ts$/
const CSS_KEYS = new Set(['mechanics', 'documentMechanics'])
/** Name lists that may be written as `{ name: description }` records (`NamedList`). */
const NAMED_LISTS = new Set(['states', 'commands', 'timelines'])

const keyName = (property) =>
  property.computed ? undefined : property.key.type === 'Identifier' ? property.key.name : property.key.type === 'Literal' ? String(property.key.value) : undefined

/** Plain text values: strings, templates and concatenations of them. Anything else could have side effects. */
function isText(node) {
  if (node.type === 'Literal') return typeof node.value === 'string'
  if (node.type === 'TemplateLiteral') return node.expressions.every((expression) => expression.type === 'Identifier' || isText(expression))
  if (node.type === 'BinaryExpression') return node.operator === '+' && isText(node.left) && isText(node.right)
  return false
}

/** Splits CSS into code and string segments; `null` when a string or comment never ends. */
function segments(css) {
  const parts = []
  let code = ''
  let index = 0
  while (index < css.length) {
    const char = css[index]
    if (char === '/' && css[index + 1] === '*') {
      const end = css.indexOf('*/', index + 2)
      if (end === -1) return null
      code += ' '
      index = end + 2
    } else if (char === '"' || char === "'") {
      let end = index + 1
      while (end < css.length && css[end] !== char) end += css[end] === '\\' ? 2 : 1
      if (end >= css.length) return null
      parts.push({ code }, { string: css.slice(index, end + 1) })
      code = ''
      index = end + 1
    } else {
      code += char
      index += 1
    }
  }
  parts.push({ code })
  return parts
}

/**
 * Removes comments and collapses white space outside strings. Only rewrites that keep every
 * selector and value the same: no space is removed where CSS gives it meaning (descendant
 * combinators, `a :hover`, values).
 */
export function minifyCss(css, { trimStart = true, trimEnd = true } = {}) {
  const parts = segments(css)
  if (!parts) return css
  let text = parts
    .map((part) =>
      part.string ??
      part.code
        .replace(/\s+/g, ' ')
        .replace(/ ?([{};]) ?/g, '$1')
        .replace(/, /g, ','),
    )
    .join('')
    .replace(/;}/g, '}')
  if (trimStart) text = text.trimStart()
  if (trimEnd) text = text.trimEnd()
  return text
}

/** Top-level `const name = …` initializers, for values the schema literal refers to by name. */
function declarations(program) {
  const found = new Map()
  for (const statement of program.body) {
    const declaration = statement.type === 'ExportNamedDeclaration' ? statement.declaration : statement
    if (declaration?.type !== 'VariableDeclaration') continue
    for (const declarator of declaration.declarations) {
      if (declarator.id.type === 'Identifier' && declarator.init) found.set(declarator.id.name, declarator.init)
    }
  }
  return found
}

/** Every `defineElement(…)` call, anywhere in the module (also `class X extends defineElement(…)`). */
function* defineCalls(node) {
  if (!node || typeof node !== 'object') return
  if (Array.isArray(node)) {
    for (const child of node) yield* defineCalls(child)
    return
  }
  if (node.type === 'CallExpression' && node.callee.type === 'Identifier' && node.callee.name === 'defineElement') yield node
  for (const key in node) {
    if (key !== 'type' && key !== 'start' && key !== 'end') yield* defineCalls(node[key])
  }
}

/** The edits that strip one schema module, as `[start, end, replacement]`. */
export function schemaEdits(code) {
  const { program, errors } = parseSync('schema.ts', code, { lang: 'ts' })
  if (errors.length) throw new Error(errors[0].message)
  const consts = declarations(program)
  const edits = []
  const visited = new Set()
  const stats = { descriptions: 0, css: 0 }

  const resolve = (node) => {
    if (node?.type !== 'Identifier' || visited.has(node.name)) return undefined
    visited.add(node.name)
    return consts.get(node.name)
  }

  const minifyValue = (node) => {
    const value = node?.type === 'Identifier' ? resolve(node) : node
    if (value?.type === 'Literal' && typeof value.value === 'string') {
      edits.push([value.start, value.end, JSON.stringify(minifyCss(value.value))])
      stats.css += 1
    } else if (value?.type === 'TemplateLiteral') {
      const last = value.quasis.length - 1
      value.quasis.forEach((quasi, index) => {
        // `raw` keeps escapes as written; the minifier never touches backslashes or `${`.
        const next = minifyCss(quasi.value.raw, { trimStart: index === 0, trimEnd: index === last })
        // A quasi's span includes its delimiters: the opening ` or }, the closing ${ or `.
        if (next !== quasi.value.raw) edits.push([quasi.start + 1, quasi.end - (index === last ? 1 : 2), next])
      })
      stats.css += 1
    }
  }

  const visit = (node) => {
    if (!node) return
    if (node.type === 'Identifier') return visit(resolve(node))
    // A local helper that returns a definition: `const message = (flag) => ({ type: String, description })`.
    if (node.type === 'CallExpression') {
      const helper = resolve(node.callee)
      if (helper?.type === 'ArrowFunctionExpression' && helper.expression) visit(helper.body)
      return
    }
    if (node.type === 'ParenthesizedExpression') return visit(node.expression)
    if (node.type === 'TSAsExpression' || node.type === 'TSSatisfiesExpression') return visit(node.expression)
    if (node.type === 'ArrayExpression') {
      for (const element of node.elements) visit(element?.type === 'SpreadElement' ? element.argument : element)
      return
    }
    if (node.type !== 'ObjectExpression') return
    const properties = node.properties
    properties.forEach((property, index) => {
      if (property.type === 'SpreadElement') return visit(property.argument)
      const name = keyName(property)
      if (name === 'description' && (isText(property.value) || (property.shorthand && consts.has(property.value.name)))) {
        // With the comma that separates it from its neighbor.
        const next = properties[index + 1]
        const previous = properties[index - 1]
        if (next) edits.push([property.start, next.start, ''])
        else if (previous) edits.push([previous.end, property.end, ''])
        else {
          let end = property.end
          while (/\s/.test(code[end] ?? '')) end += 1
          edits.push([property.start, code[end] === ',' ? end + 1 : property.end, ''])
        }
        stats.descriptions += 1
      } else if (CSS_KEYS.has(name)) {
        minifyValue(property.value)
      } else if (NAMED_LISTS.has(name) && property.value.type === 'ObjectExpression') {
        const entries = property.value.properties
        const plain = entries.every((entry) => entry.type === 'Property' && keyName(entry) !== undefined && isText(entry.value))
        if (!plain) return
        edits.push([property.value.start, property.value.end, JSON.stringify(entries.map(keyName))])
        stats.descriptions += entries.length
      } else {
        visit(property.value)
      }
    })
  }

  for (const call of defineCalls(program)) visit(call.arguments[0])
  return { edits, stats }
}

export function applyEdits(code, edits) {
  let result = code
  for (const [start, end, text] of edits.toSorted((a, b) => b[0] - a[0])) result = result.slice(0, start) + text + result.slice(end)
  return result
}

/** The Vite plugin. `report` receives, per schema module, how many descriptions and CSS strings it stripped. */
export function stripSchemaDocs(report = () => {}) {
  return {
    name: 'ui:strip-schema-docs',
    // Before TypeScript is stripped, so the edits apply to the source as written.
    enforce: 'pre',
    transform(code, id) {
      if (!SCHEMA.test(id.split('?')[0])) return null
      const { edits, stats } = schemaEdits(code)
      report(id, stats)
      return edits.length ? { code: applyEdits(code, edits), map: null } : null
    },
  }
}
