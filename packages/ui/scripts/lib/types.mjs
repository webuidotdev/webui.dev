// Declaration files for the element entries, generated from the Custom Elements Manifest
// (itself generated from each schema). Element sources lazily import .vue files, so their
// compiler-emitted declarations would leak SFC types; the manifest has everything users need.

const doc = (lines) => {
  const text = lines.filter(Boolean)
  return text.length ? [`/**`, ...text.map((line) => ` * ${line}`), ` */`] : []
}

const quote = JSON.stringify

/** Custom element classes in the manifest, with their tag and module path. */
export function manifestElements(manifest) {
  return (manifest.modules ?? []).flatMap((module) =>
    (module.declarations ?? []).filter((declaration) => declaration.customElement && declaration.tagName).map((declaration) => ({ declaration, path: module.path })),
  )
}

function member(field) {
  const notes = [
    field.attribute ? `Attribute: \`${field.attribute}\`${field.reflects ? ' (reflected)' : ''}.` : 'Property only.',
    field.default !== undefined ? `Default: \`${field.default}\`.` : '',
  ].join(' ')
  return [...doc([field.description, notes]), `${field.readonly ? 'readonly ' : ''}${field.name}: ${field.type?.text ?? 'unknown'};`]
}

function method(entry) {
  const params = (entry.parameters ?? []).map((param) => (param.name === 'args' ? param.type?.text : `${param.rest ? '...' : ''}${param.name}${param.optional ? '?' : ''}: ${param.type?.text ?? 'unknown'}`))
  return [...doc([entry.description]), `${entry.name}(${params.join(', ')}): ${entry.return?.type?.text ?? 'unknown'};`]
}

/** `dist/elements/<tag>.d.ts` */
export function elementDeclaration({ declaration: element }) {
  const { name, tagName: tag } = element
  const events = element.events ?? []
  const indent = (lines) => lines.map((line) => `  ${line}`)
  const fields = (element.members ?? []).filter((entry) => entry.kind === 'field' && !entry.static)
  const methods = (element.members ?? []).filter((entry) => entry.kind === 'method' && !entry.static)
  const listener = (verb, options) => [
    `${verb}<K extends keyof ${name}EventMap>(type: K, listener: (this: ${name}, event: ${name}EventMap[K]) => unknown, options?: ${options}): void;`,
    `${verb}(type: string, listener: EventListenerOrEventListenerObject, options?: ${options}): void;`,
  ]
  // The schema's exported types, which members and events refer to by name.
  const types = (element.types ?? []).flatMap((type) => [type.text, ''])
  return [
    ...types,
    // The element's own events replace the base entries of the same name (an `input` that is a plain Event).
    `export interface ${name}EventMap extends ${events.length ? `Omit<HTMLElementEventMap, ${events.map((event) => quote(event.name)).join(' | ')}>` : 'HTMLElementEventMap'} {`,
    ...indent(events.flatMap((event) => [...doc([event.description]), `${quote(event.name)}: ${event.type?.text ?? 'Event'};`])),
    '}',
    '',
    ...doc([element.description, `\`<${tag}>\` · ${element.status ?? 'experimental'} · https://webui.dev/elements/${tag}`]),
    `export declare class ${name} extends HTMLElement {`,
    ...indent([
      '/** The default tag name. */',
      `static readonly tag: ${quote(tag)};`,
      '/** The schema the class was created from. */',
      `static readonly schema: { readonly tag: ${quote(tag)}; readonly [key: string]: unknown };`,
      'static readonly observedAttributes: readonly string[];',
      `static readonly formAssociated: boolean;`,
      `/** Defines the element once, skipped when \`registry\` already has \`tag\`. */`,
      'static define(tag?: string, registry?: CustomElementRegistry): void;',
      ...fields.flatMap(member),
      ...methods.flatMap(method),
      ...listener('addEventListener', 'boolean | AddEventListenerOptions'),
      ...listener('removeEventListener', 'boolean | EventListenerOptions'),
    ]),
    '}',
    '',
    `export default ${name};`,
    '',
    'declare global {',
    '  interface HTMLElementTagNameMap {',
    `    ${quote(tag)}: ${name};`,
    '  }',
    '}',
    '',
  ].join('\n')
}

/** Every declaration file derived from the manifest, by path relative to dist/. */
export function manifestDeclarations(manifest) {
  const elements = manifestElements(manifest)
  const files = new Map()
  for (const entry of elements) {
    const tag = entry.declaration.tagName
    files.set(`elements/${tag}.d.ts`, elementDeclaration(entry))
    files.set(`elements/${tag}.define.d.ts`, `export * from './${tag}.js';\nexport { default } from './${tag}.js';\n`)
  }
  const names = elements.map((entry) => entry.declaration.name)
  const tags = elements.map((entry) => quote(entry.declaration.tagName))
  files.set(
    'elements.d.ts',
    [
      ...elements.map(({ declaration }) => `import { ${declaration.name}, type ${declaration.name}EventMap } from './elements/${declaration.tagName}.js';`),
      names.length ? `export { ${names.join(', ')} };` : '',
      names.length ? `export type { ${names.map((name) => `${name}EventMap`).join(', ')} };` : '',
      '',
      '/** Every element tag in the package. */',
      `export type ElementTag = ${tags.length ? tags.join(' | ') : 'never'};`,
      '',
      '/** Tag → element class. */',
      `export declare const elements: Readonly<{ ${elements.map(({ declaration }) => `${quote(declaration.tagName)}: typeof ${declaration.name}`).join('; ')} }>;`,
      '',
      "/** Every tag, e.g. for Vue's `compilerOptions.isCustomElement`. */",
      'export declare const tags: readonly ElementTag[];',
      '',
      '/** Defines every element, or the given tags, in `registry` (tags already defined there are skipped). */',
      'export declare function define(tags?: ElementTag | readonly ElementTag[], registry?: CustomElementRegistry): void;',
      '',
    ]
      .filter((line, index, lines) => line !== '' || lines[index - 1] !== '')
      .join('\n'),
  )
  files.set('index.d.ts', "export * from './elements.js';\n")
  return files
}
