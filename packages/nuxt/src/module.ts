// `webui.dev/nuxt`: the Nuxt module.
//
//   export default defineNuxtConfig({
//     modules: ['webui.dev/nuxt'],
//     elements: { themes: ['glass'] },
//   })
//
// - Vue compiles exactly the package's tags as custom elements (never "every tag with a dash",
//   which would swallow kebab-case Vue components), plus any `tags` you add.
// - Adds the design system CSS and the theme stylesheets you pick.
// - A client plugin loads the conditional polyfills, starts hotkeys and tools when asked, and
//   imports the autoloader after hydration, so elements never change server-rendered markup
//   mid-hydration.
// - Generates `GlobalComponents` declarations from the Custom Elements Manifest.
//
// The same source runs in two places: published inside `webui.dev` (dist/nuxt/module.mjs, next to
// dist/tags.json) and inside this monorepo (packages/nuxt/src), where it reads the generated
// metadata and the local builds instead.
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { addPluginTemplate, addTypeTemplate, defineNuxtModule, useLogger } from '@nuxt/kit'
import { elementDeclarations, renderGlobalComponents, type Manifest } from './manifest'

export type ThemeName = 'default' | 'glass' | 'mono'

export interface ModuleOptions {
  /**
   * The design system stylesheet. `true` adds `webui.dev/css` (reset, tokens, base, layouts,
   * components, skins and utilities); `false` adds nothing, for headless elements styled by your own
   * CSS; a specifier or a list adds exactly those files, e.g. `['webui.dev/css/reset.css']`.
   * @default true
   */
  css: boolean | string | string[]
  /**
   * Theme stylesheets added after the CSS. One theme styles the whole page. Several themes let
   * the page switch with `data-theme` on `<html>` or any element; `default` always loads last, so a
   * page without `data-theme` gets it.
   * @default []
   */
  themes: ThemeName[]
  /**
   * Define elements lazily as their tags appear (`webui.dev/autoloader`). It starts after
   * hydration, so elements never touch server-rendered markup before Vue has claimed it.
   * @default true
   */
  autoloader: boolean
  /**
   * Load `webui.dev/polyfills`: invoker commands, interest invokers, `<dialog closedby>` and
   * CloseWatcher, each only where the browser lacks it.
   * @default true
   */
  polyfills: boolean
  /**
   * Activate any element with `aria-keyshortcuts` when its shortcut is pressed
   * (`webui.dev/hotkeys`).
   * @default false
   */
  hotkeys: boolean
  /**
   * Offer any control with `data-tool-name` and `data-tool-description` to AI agents as a tool
   * (`webui.dev/tools`), in browsers that have `document.modelContext`.
   * @default false
   */
  tools: boolean
  /**
   * More tags for Vue to compile as custom elements, on top of the package's own: elements you
   * defined under another name, or your own.
   * @default []
   */
  tags: string[]
  /**
   * Generate `GlobalComponents` declarations, so templates autocomplete and type-check element
   * attributes, properties and events.
   * @default true
   */
  types: boolean
}

/** Native elements Vue's compiler doesn't know yet; without this it resolves them as components. */
const newNativeTags = ['search', 'selectedcontent']

const themeNames: readonly ThemeName[] = ['default', 'glass', 'mono']

interface Sources {
  /** Where the files come from: the installed package, or this monorepo's builds. */
  origin: 'package' | 'workspace'
  tagsFile?: string
  manifestFile?: string
  css?: string
  theme: (name: ThemeName) => string | undefined
  polyfills?: string
  autoloader?: string
  hotkeys?: string
  tools?: string
  /** A hint for when a workspace build is missing. */
  build?: string
}

const readJson = (file: string | undefined): unknown => {
  if (!file || !existsSync(file)) return undefined
  try {
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch {
    return undefined
  }
}

const packageName = (dir: string) => (readJson(join(dir, 'package.json')) as { name?: string } | undefined)?.name

const first = (...paths: string[]) => paths.find((path) => existsSync(path))

/** Files of the published package, whose dist/ holds the metadata next to this module. */
function packageSources(dist: string): Sources {
  return {
    origin: 'package',
    tagsFile: join(dist, 'tags.json'),
    manifestFile: join(dist, 'custom-elements.json'),
    css: 'webui.dev/css',
    theme: (name) => `webui.dev/css/themes/${name}.css`,
    polyfills: 'webui.dev/polyfills',
    autoloader: 'webui.dev/autoloader',
    hotkeys: 'webui.dev/hotkeys',
    tools: 'webui.dev/tools',
  }
}

/** Files of this monorepo: generated metadata, the local package build and the module sources. */
function workspaceSources(root: string, dev: boolean): Sources {
  const ui = join(root, 'packages/ui/dist')
  return {
    origin: 'workspace',
    tagsFile: join(root, 'tooling/generated/tags.json'),
    manifestFile: join(root, 'tooling/generated/custom-elements.json'),
    css: first(join(ui, 'css/index.css'), join(root, 'packages/css/dist/index.css')),
    theme: (name) => first(join(ui, `css/themes/${name}.css`), join(root, `packages/tokens/dist/themes/${name}.css`)),
    polyfills: first(join(root, 'packages/core/src/modules/polyfills.ts')),
    autoloader: first(join(ui, dev ? 'development/autoloader.js' : 'autoloader.js'), join(ui, 'autoloader.js')),
    hotkeys: first(join(root, 'packages/core/src/modules/hotkeys.ts')),
    tools: first(join(root, 'packages/core/src/modules/tools.ts')),
    build: 'pnpm build:ui',
  }
}

function locate(rootDir: string, dev: boolean): Sources {
  const here = dirname(fileURLToPath(import.meta.url))
  // Published: node_modules/webui.dev/dist/nuxt/module.mjs
  const packageDir = resolve(here, '../..')
  if (packageName(packageDir) === 'webui.dev') return packageSources(join(packageDir, 'dist'))
  // Monorepo: packages/nuxt/src/module.ts
  const root = resolve(here, '../../..')
  if (existsSync(join(root, 'pnpm-workspace.yaml')) && packageName(join(root, 'packages/ui')) === 'webui.dev') {
    return workspaceSources(root, dev)
  }
  // Anything else (a copied or re-bundled module): resolve the package from the app.
  try {
    const require = createRequire(join(rootDir, 'package.json'))
    return packageSources(dirname(require.resolve('webui.dev/tags.json')))
  } catch {
    return { ...packageSources(''), tagsFile: undefined, manifestFile: undefined }
  }
}

/** Themes in load order: `default` last, so it applies wherever no `data-theme` picks another. */
export function orderThemes(themes: readonly string[]) {
  const known = [...new Set(themes)].filter((name): name is ThemeName => themeNames.includes(name as ThemeName))
  return known.toSorted((a, b) => Number(a === 'default') - Number(b === 'default'))
}

/** The exact list of tags Vue should treat as custom elements. */
export function customElementTags(tagsFile: string | undefined, extra: readonly string[] = []) {
  const listed = readJson(tagsFile)
  const tags = Array.isArray(listed) ? listed.filter((tag): tag is string => typeof tag === 'string') : []
  return [...new Set([...tags, ...extra, ...newNativeTags])].toSorted()
}

function cssEntries(option: ModuleOptions['css'], sources: Sources) {
  if (option === false) return []
  if (option === true) return sources.css ? [sources.css] : []
  return [option].flat().filter(Boolean)
}

/** The client plugin: polyfills first, hotkeys and tools, then the autoloader once the app has mounted. */
function clientPlugin(imports: { polyfills?: string; hotkeys?: string; tools?: string; autoloader?: string }) {
  const lines = ["import { defineNuxtPlugin } from '#app/nuxt'"]
  if (imports.polyfills) lines.push(`import ${JSON.stringify(imports.polyfills)}`)
  if (imports.hotkeys) lines.push(`import { init as startHotkeys } from ${JSON.stringify(imports.hotkeys)}`)
  if (imports.tools) lines.push(`import { init as startTools } from ${JSON.stringify(imports.tools)}`)
  lines.push('', 'export default defineNuxtPlugin({', "  name: 'elements',", '  setup(nuxtApp) {')
  if (imports.hotkeys) lines.push('    startHotkeys()')
  if (imports.tools) lines.push('    startTools()')
  if (imports.autoloader) lines.push(`    nuxtApp.hook('app:mounted', () => import(${JSON.stringify(imports.autoloader)}))`)
  lines.push('  },', '})', '')
  return lines.join('\n')
}

/**
 * `NuxtModule<ModuleOptions>`, named through `@nuxt/kit`: the declaration build needs a type it can
 * write, and `@nuxt/schema`, where `NuxtModule` lives, isn't a dependency. Of the two signatures of
 * `defineNuxtModule`, the first returns the module (the second starts `.with()`).
 */
type ElementsModule = typeof defineNuxtModule<ModuleOptions> extends { (definition: never): infer Module; (): unknown } ? Module : never

const elements: ElementsModule = defineNuxtModule<ModuleOptions>({
  meta: {
    name: 'webui.dev',
    configKey: 'elements',
    compatibility: { nuxt: '>=3.16.0' },
  },
  defaults: {
    css: true,
    themes: [],
    autoloader: true,
    polyfills: true,
    hotkeys: false,
    tools: false,
    tags: [],
    types: true,
  },
  setup(options, nuxt) {
    const logger = useLogger('elements')
    const sources = locate(nuxt.options.rootDir, nuxt.options.dev)
    const missing = (what: string) =>
      logger.warn(`${what} is missing${sources.build ? `: run \`${sources.build}\` and restart` : ''}. It is left out for now.`)

    // Vue: an exact list, never `tag.includes('-')`.
    const tags = customElementTags(sources.tagsFile, options.tags)
    const known = new Set(tags)
    nuxt.options.vue.compilerOptions ||= {}
    const previous = nuxt.options.vue.compilerOptions.isCustomElement
    nuxt.options.vue.compilerOptions.isCustomElement = (tag) => known.has(tag) || Boolean(previous?.(tag))
    // Markdown rendered by @nuxtjs/mdc (Nuxt Content) resolves tags at runtime, not in the compiler.
    nuxt.hook('modules:done', () => {
      const mdc = (nuxt.options.runtimeConfig.public as { mdc?: { components?: { customElements?: string[] } } }).mdc
      if (mdc?.components) mdc.components.customElements = [...new Set([...(mdc.components.customElements ?? []), ...tags])]
    })
    if (sources.origin === 'workspace' && sources.tagsFile && nuxt.options.dev) {
      // A new element changes the list: restart so the compiler sees it.
      nuxt.options.watch.push(sources.tagsFile)
    }

    // CSS: the design system, then the themes.
    const css = cssEntries(options.css, sources)
    if (options.css === true && css.length === 0) missing('The design system CSS')
    const themes = orderThemes(options.themes)
    for (const name of themes) {
      const file = sources.theme(name)
      if (file) css.push(file)
      else missing(`The ${name} theme stylesheet`)
    }
    // First, so the cascade layers are declared before any layer of the app: later layers win.
    nuxt.options.css.unshift(...css.filter((entry) => !nuxt.options.css.includes(entry)))

    // Client behavior.
    if (options.autoloader && !sources.autoloader) missing('The element autoloader')
    const imports = {
      polyfills: options.polyfills ? sources.polyfills : undefined,
      hotkeys: options.hotkeys ? sources.hotkeys : undefined,
      tools: options.tools ? sources.tools : undefined,
      autoloader: options.autoloader ? sources.autoloader : undefined,
    }
    if (imports.polyfills || imports.hotkeys || imports.tools || imports.autoloader) {
      addPluginTemplate({ filename: 'elements.client.mjs', mode: 'client', getContents: () => clientPlugin(imports) })
    }

    nuxt.options.runtimeConfig.public.elements = { themes, tags: tags.filter((tag) => !newNativeTags.includes(tag)) }

    // Types: GlobalComponents from the manifest (regenerated with the other types on each start).
    if (options.types) {
      addTypeTemplate({
        filename: 'types/elements.d.ts',
        getContents: () => renderGlobalComponents(readJson(sources.manifestFile) as Manifest | undefined),
      })
    }

    const count = elementDeclarations(readJson(sources.manifestFile) as Manifest | undefined).length
    logger.debug(`${count} element${count === 1 ? '' : 's'} from the ${sources.origin}; themes: ${themes.join(', ') || 'none'}`)
  },
})

export default elements
