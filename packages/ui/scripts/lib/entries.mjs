// Build entries of the published package, discovered from the workspace:
// every element folder (class module + define module), the @ui/core modules and the entry
// modules generated from them (barrel, loaders). Nothing here lists elements by hand.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { root } from '../../../../tooling/scripts/lib/elements.mjs'

export const packageDir = join(root, 'packages/ui')
const coreDir = join(root, 'packages/core')

/** `webui.dev/<name>` modules that come from @ui/core's exports map. */
export const moduleNames = ['transitions', 'hotkeys', 'tools', 'polyfills', 'feedback', 'clipboard', 'scheduling']

/** The @ui/core module files that exist, by public name. */
export function coreModules(log = console) {
  const exports = JSON.parse(readFileSync(join(coreDir, 'package.json'), 'utf8')).exports ?? {}
  const modules = {}
  for (const name of moduleNames) {
    const target = exports[`./${name}`]
    const file = typeof target === 'string' ? join(coreDir, target) : undefined
    if (file && existsSync(file)) modules[name] = file
    else log.warn(`@ui/core/${name} doesn't exist yet: webui.dev/${name} is left out of this build.`)
  }
  return modules
}

/** Entry name (output path without .js) → module id. */
export function libraryEntries(elements, modules) {
  return {
    index: 'virtual:ui/index',
    elements: 'virtual:ui/elements',
    all: join(packageDir, 'src/all.ts'),
    autoloader: join(packageDir, 'src/autoloader.ts'),
    ...modules,
    ...Object.fromEntries(
      elements.flatMap((element) => [
        [`elements/${element.tag}`, element.index],
        [`elements/${element.tag}.define`, `virtual:ui/define/${element.tag}`],
      ]),
    ),
  }
}

const quote = JSON.stringify

/** Generated entry modules: `virtual:ui/elements`, `virtual:ui/index`, `virtual:ui/loaders`, `virtual:ui/define/<tag>`. */
export function virtualModules(elements) {
  const barrel = [
    ...elements.map((element) => `import { ${element.name} } from ${quote(element.index)}`),
    `export { ${elements.map((element) => element.name).join(', ')} }`,
    // Pure, so an app that imports one class drops the others from its bundle.
    `export const elements = /* @__PURE__ */ Object.freeze({ ${elements.map((element) => `${quote(element.tag)}: ${element.name}`).join(', ')} })`,
    'export const tags = /* @__PURE__ */ Object.freeze(Object.keys(elements))',
    '',
    '/** Defines every element, or the given tags, in `registry` (skipping tags already defined there). */',
    'export function define(names = tags, registry = customElements) {',
    '  for (const tag of [names].flat()) {',
    '    const element = elements[tag]',
    '    if (!element) throw new Error(`webui.dev/elements: unknown element <${tag}>`)',
    '    element.define(tag, registry)',
    '  }',
    '}',
  ]
  const sources = new Map([
    ['virtual:ui/elements', barrel.join('\n')],
    ['virtual:ui/index', "export * from 'virtual:ui/elements'"],
    [
      'virtual:ui/loaders',
      `export const loaders = /* @__PURE__ */ Object.freeze({\n${elements.map((element) => `  ${quote(element.tag)}: () => import(${quote(element.index)}),`).join('\n')}\n})`,
    ],
    ...elements.map((element) => [
      `virtual:ui/define/${element.tag}`,
      [`import ${quote(element.define)}`, `export * from ${quote(element.index)}`, `export { default } from ${quote(element.index)}`].join('\n'),
    ]),
  ])
  // Library mode resolves entries against the root first: `<root>/virtual:ui/index`.
  const key = (source) => source.slice(source.indexOf('virtual:ui/'))
  return {
    name: 'ui:virtual-modules',
    enforce: 'pre',
    resolveId: (source) => (source.includes('virtual:ui/') && sources.has(key(source)) ? `\0${key(source)}` : null),
    load: (id) => (id.startsWith('\0') ? sources.get(id.slice(1)) : null),
  }
}

/** `@ui/*` imports in the Nuxt module map to the published subpaths. */
export function publishedSpecifier(source) {
  const [, pkg, rest = ''] = source.match(/^@ui\/([^/]+)(?:\/(.*))?$/) ?? []
  if (!pkg) return undefined
  const sub = rest.replace(/\.(ts|js|mjs)$/, '')
  if (pkg === 'css') return sub ? `webui.dev/css/${sub.replace(/^(dist|src)\//, '')}` : 'webui.dev/css'
  // Tokens ship inside the CSS: webui.dev/css/tokens.css, webui.dev/css/themes/*.css.
  if (pkg === 'tokens' && rest.endsWith('.css')) return `webui.dev/css/${rest.replace(/^(dist|src)\//, '')}`
  if (pkg === 'core' && moduleNames.includes(sub)) return `webui.dev/${sub}`
  if (pkg === 'elements' && !sub) return 'webui.dev/elements'
  if (pkg === 'elements') {
    const [tag, file] = sub.split('/')
    if (tag === 'autoloader') return 'webui.dev/autoloader'
    return file === 'define' ? `webui.dev/${tag}` : `webui.dev/elements/${tag}`
  }
  if (pkg === 'ui') return sub ? `webui.dev/${sub}` : 'webui.dev'
  return undefined
}
