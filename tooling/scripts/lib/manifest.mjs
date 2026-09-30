// Schema → Custom Elements Manifest 2.1 mapping. The schema object passed to defineElement()
// is the only input (docs/contracts/element-api.md §3); prop semantics mirror @ui/core:
// attribute = kebab-case unless `attribute: false | 'name'`, Object/Array props are
// property-only, Boolean props reflect by default, value props follow input semantics.
import ts from 'typescript'
import { kebab } from './elements.mjs'

export const schemaVersion = '2.1.0'

const typeNames = new Map([
  [String, 'string'],
  [Number, 'number'],
  [Boolean, 'boolean'],
  [Object, 'Record<string, unknown>'],
  [Array, 'unknown[]'],
])

// Native event names keep their native classes (see @ui/core events.ts).
const nativeEvents = new Map([
  ['toggle', 'ToggleEvent'],
  ['beforetoggle', 'ToggleEvent'],
  ['input', 'Event'],
  ['beforeinput', 'InputEvent'],
  ['change', 'Event'],
  ['cancel', 'Event'],
  ['close', 'Event'],
  ['command', 'CommandEvent'],
  ['interest', 'InterestEvent'],
  ['loseinterest', 'InterestEvent'],
  ['invalid', 'Event'],
  ['submit', 'SubmitEvent'],
  ['reset', 'Event'],
  ['scroll', 'Event'],
  ['scrollend', 'Event'],
  ['beforematch', 'Event'],
])

const clean = (object) => Object.fromEntries(Object.entries(object).filter(([, value]) => value !== undefined && value !== ''))

/**
 * `slots`, `parts`, `states`, `commands`, `timelines` and `cssVars`: plain names, `{ name, description }`
 * entries, or a `{ name: description }` record (the schema's NamedList form).
 */
const named = (entries) => {
  if (!entries) return []
  if (!Array.isArray(entries)) return Object.entries(entries).map(([name, description]) => clean({ name, description }))
  return entries.map((entry) => (typeof entry === 'string' ? { name: entry } : clean({ name: entry.name, description: entry.description })))
}

/**
 * `side: { type: String as PropType<'top' | 'bottom'> }` is a cast, invisible at runtime:
 * recover the narrowed type text from the schema source for the docs and types.
 */
export function propTypesFromSource(source) {
  const types = new Map()
  const pattern = /(\w+)\s*:\s*\{[^{}]*?\btype\s*:\s*\w+\s+as\s+PropType<([^\n]+?)>\s*[,}]/g
  for (const [, key, text] of source.matchAll(pattern)) types.set(key, text.trim())
  return types
}

function literal(value) {
  if (value === undefined) return undefined
  if (typeof value === 'function') {
    try {
      return literal(value())
    } catch {
      return undefined
    }
  }
  return JSON.stringify(value)
}

/** A prop with the attribute mapping and texts the manifest and the types need. */
export function normalizeProp(key, definition, sourceTypes = new Map()) {
  const complex = definition.type === Object || definition.type === Array
  const attribute = complex || definition.attribute === false ? null : (definition.attribute ?? kebab(key))
  const reflect = attribute !== null && (definition.reflect ?? definition.type === Boolean)
  const base = typeNames.get(definition.type) ?? 'unknown'
  const fallback =
    definition.default !== undefined
      ? definition.default
      : definition.type === Boolean
        ? false
        : definition.type === Number
          ? 0
          : definition.type === String
            ? ''
            : null
  return {
    key,
    attribute,
    reflect,
    complex,
    type: sourceTypes.get(key) ?? (complex && definition.default === undefined ? `${base} | null` : base),
    default: literal(fallback),
    description: definition.description,
  }
}

function eventEntry(name, definition = {}) {
  const native = nativeEvents.get(name)
  const type = native ?? (definition.detail ? `CustomEvent<${definition.detail}>` : 'CustomEvent')
  const flags = [
    definition.cancelable ? 'Cancelable.' : '',
    native ? '' : definition.bubbles === false ? 'Does not bubble.' : 'Bubbles and is composed.',
  ].filter(Boolean)
  return clean({
    name,
    type: { text: type },
    description: [definition.description, ...flags].filter(Boolean).join(' '),
    cancelable: definition.cancelable ? true : undefined,
  })
}

/** Splits `a: A, b?: { c: C, d: D }` at the commas that separate parameters. */
function splitParams(text) {
  const parts = []
  let depth = 0
  let start = 0
  for (let index = 0; index < text.length; index++) {
    const char = text[index]
    if ('([{<'.includes(char)) depth++
    else if (')]}'.includes(char) || (char === '>' && text[index - 1] !== '=')) depth--
    else if (char === ',' && depth === 0) {
      parts.push(text.slice(start, index))
      start = index + 1
    }
  }
  parts.push(text.slice(start))
  return parts.map((part) => part.trim()).filter(Boolean)
}

/** The schema's `params: '(id: string, options?: Options)'` as CEM parameters. */
function parameters(text) {
  const parts = splitParams(text.trim().replace(/^\(|\)$/g, ''))
  const parsed = parts.map((part) => part.match(/^(\.\.\.)?([A-Za-z_$][\w$]*)(\?)?\s*:\s*([\s\S]+)$/))
  if (parsed.some((match) => !match)) return [{ name: 'args', type: { text: text.replace(/^\(|\)$/g, '') }, description: 'Parameters, as declared by the schema.' }]
  return parsed.map(([, rest, name, optional, type]) => clean({ name, type: { text: type.trim() }, optional: optional ? true : undefined, rest: rest ? true : undefined }))
}

/**
 * Exported type aliases and interfaces of a schema source, with their doc comments. The types
 * and the manifest carry them, so members such as `corner: MiniPlayerCorner` resolve.
 */
export function exportedTypes(source) {
  const file = ts.createSourceFile('schema.ts', source, ts.ScriptTarget.Latest, true)
  return file.statements
    .filter((statement) => (ts.isTypeAliasDeclaration(statement) || ts.isInterfaceDeclaration(statement)) && statement.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword))
    .map((statement) => {
      const comments = ts.getLeadingCommentRanges(source, statement.getFullStart()) ?? []
      const docComment = comments.findLast((range) => source.startsWith('/**', range.pos))
      return { name: statement.name.text, text: source.slice(docComment ? docComment.pos : statement.getStart(), statement.end).trim() }
    })
}

function methodEntry(name, definition = {}) {
  return clean({
    kind: 'method',
    name,
    description: definition.description,
    parameters: definition.params ? parameters(definition.params) : undefined,
    return: definition.returns ? { type: { text: definition.returns } } : undefined,
  })
}

const formMembers = [
  ['form', 'HTMLFormElement | null', 'The associated form.'],
  ['labels', 'NodeList', 'The associated labels.'],
  ['validity', 'ValidityState', 'Validity state, as for native controls.'],
  ['validationMessage', 'string', 'The validation message.'],
  ['willValidate', 'boolean', 'Whether the element takes part in constraint validation.'],
].map(([name, type, description]) => ({ kind: 'field', name, type: { text: type }, readonly: true, description }))

/** The CEM class declaration of one element. */
export function declaration(schema, { name, source = '' }) {
  const sourceTypes = propTypesFromSource(source)
  const types = exportedTypes(source)
  const props = Object.entries(schema.props ?? {}).map(([key, definition]) => normalizeProp(key, definition, sourceTypes))
  const value = props.find((prop) => prop.key === 'value' && prop.attribute && !prop.reflect)

  const members = [
    ...props.map((prop) =>
      clean({
        kind: 'field',
        name: prop.key,
        type: { text: prop.type },
        default: prop.default,
        description: prop.description,
        attribute: prop.attribute ?? undefined,
        reflects: prop.reflect || undefined,
      }),
    ),
    ...(value && !props.some((prop) => prop.key === 'defaultValue')
      ? [{ kind: 'field', name: 'defaultValue', type: { text: value.type }, attribute: 'value', description: 'The default value: the `value` attribute. The `value` property is the current value.' }]
      : []),
    ...(schema.formAssociated
      ? [
          ...formMembers,
          ...(props.some((prop) => prop.key === 'name') ? [] : [{ kind: 'field', name: 'name', type: { text: 'string' }, attribute: 'name', description: 'The form field name.' }]),
          { kind: 'method', name: 'checkValidity', return: { type: { text: 'boolean' } } },
          { kind: 'method', name: 'reportValidity', return: { type: { text: 'boolean' } } },
        ]
      : []),
    ...Object.entries(schema.methods ?? {}).map(([method, definition]) => methodEntry(method, definition)),
    // The static `tag` and `define(tag?, registry?)` are the same on every class and documented once.
  ]

  return clean({
    kind: 'class',
    name,
    tagName: schema.tag,
    customElement: true,
    description: schema.description,
    superclass: { name: 'HTMLElement' },
    attributes: props
      .filter((prop) => prop.attribute)
      .map((prop) => clean({ name: prop.attribute, fieldName: prop.key, type: { text: prop.type }, default: prop.default, description: prop.description })),
    members,
    events: Object.entries(schema.events ?? {}).map(([event, definition]) => eventEntry(event, definition)),
    slots: [{ name: '', description: 'Author content. It stays in light DOM.' }, ...named(schema.slots)],
    cssParts: named(schema.parts),
    cssStates: named(schema.states),
    cssProperties: named(schema.cssVars),
    // Fields beyond the CEM schema, read by the docs site and the tooling.
    commands: named(schema.commands),
    timelines: named(schema.timelines),
    platform: [...(schema.platform ?? [])],
    anatomy: (schema.anatomy ?? []).map((part) => clean({ ...part })),
    status: schema.status ?? 'experimental',
    activate: schema.activate ?? 'connect',
    role: schema.role,
    formAssociated: schema.formAssociated || undefined,
    // Exported type aliases and interfaces of the schema, emitted into the element's types.
    types: types.length ? types : undefined,
  })
}

/** Paths inside the published package: the class module and the side-effect define module. */
export const modulePaths = (tag) => ({ module: `dist/elements/${tag}.js`, define: `dist/elements/${tag}.define.js` })

/** The whole manifest from `[{ tag, name, schema, source }]`. */
export function manifest(entries) {
  return {
    schemaVersion,
    readme: 'README.md',
    modules: entries.flatMap(({ tag, name, schema, source }) => {
      const paths = modulePaths(tag)
      const reference = { name, module: paths.module }
      const element = declaration(schema, { name, source })
      return [
        {
          kind: 'javascript-module',
          path: paths.module,
          declarations: [element],
          exports: [
            { kind: 'js', name, declaration: reference },
            { kind: 'js', name: 'default', declaration: reference },
            ...(element.types ?? []).map((type) => ({ kind: 'js', name: type.name, declaration: { name: type.name, module: paths.module } })),
          ],
        },
        {
          kind: 'javascript-module',
          path: paths.define,
          declarations: [],
          exports: [{ kind: 'custom-element-definition', name: tag, declaration: reference }],
        },
      ]
    }),
  }
}
