import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { findTsconfig, resolvePathAlias } from './paths'
import { DEFAULT_REGISTRY } from './registry'

export const frameworks = ['html', 'vite', 'nuxt'] as const
export type Framework = (typeof frameworks)[number]

export const CONFIG_FILE = 'ui.json'
export const CONFIG_SCHEMA = 'https://webui.dev/r/schema/ui.json'
export const themes = ['default', 'flat', 'depth', 'mono'] as const

export interface UiConfig {
  $schema?: string
  framework?: Framework
  /** Registry URL or directory for `add`, `eject` and `diff`. */
  registry?: string
  theme?: string
  /** Where recipes go. Values are project-relative paths or tsconfig aliases such as `@/ui`. */
  paths?: {
    ui?: string
    skins?: string
    themes?: string
  }
  /**
   * What `add` installed: each item's version and the hash of every file as written, keyed by its
   * project-relative path. `update` compares against it to tell your edits from the registry's.
   */
  items?: Record<string, InstalledItem>
}

export interface InstalledItem {
  version: string
  files: Record<string, string>
}

export interface PackageJson {
  name?: string
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
  [key: string]: unknown
}

export function readPackageJson(root: string): PackageJson | undefined {
  const file = join(root, 'package.json')
  if (!existsSync(file)) return undefined
  return JSON.parse(readFileSync(file, 'utf8')) as PackageJson
}

export function hasDependency(pkg: PackageJson | undefined, name: string) {
  return Boolean(pkg?.dependencies?.[name] ?? pkg?.devDependencies?.[name])
}

const configNames = (base: string) => ['ts', 'mts', 'js', 'mjs', 'cjs', 'cts'].map(ext => `${base}.config.${ext}`)

export function findConfigFile(root: string, base: 'nuxt' | 'vite') {
  return configNames(base).map(name => join(root, name)).find(file => existsSync(file))
}

/** Nuxt and Vite are recognized by their config file or dependency; anything else is plain HTML. */
export function detectFramework(root: string): Framework {
  const pkg = readPackageJson(root)
  if (findConfigFile(root, 'nuxt') || hasDependency(pkg, 'nuxt')) return 'nuxt'
  if (findConfigFile(root, 'vite') || hasDependency(pkg, 'vite')) return 'vite'
  return 'html'
}

export function htmlFiles(root: string, depth = 2): string[] {
  const skip = new Set(['node_modules', 'dist', '.git', 'vendor', '.output', '.nuxt'])
  const found: string[] = []
  const walk = (dir: string, level: number) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory() && level < depth && !skip.has(entry.name) && !entry.name.startsWith('.')) {
        walk(join(dir, entry.name), level + 1)
      } else if (entry.isFile() && entry.name.endsWith('.html')) {
        found.push(join(dir, entry.name))
      }
    }
  }
  walk(root, 0)
  return found.toSorted()
}

export async function readConfig(root: string): Promise<UiConfig | undefined> {
  const file = join(root, CONFIG_FILE)
  if (!existsSync(file)) return undefined
  try {
    return JSON.parse(await readFile(file, 'utf8')) as UiConfig
  } catch {
    throw new Error(`${CONFIG_FILE} is not valid JSON.`)
  }
}

export async function writeConfig(root: string, config: UiConfig) {
  const ordered: UiConfig = { $schema: CONFIG_SCHEMA, ...config }
  await writeFile(join(root, CONFIG_FILE), `${JSON.stringify(ordered, null, 2)}\n`)
}

export function defaultConfig(framework: Framework): UiConfig {
  return {
    $schema: CONFIG_SCHEMA,
    framework,
    registry: DEFAULT_REGISTRY,
    theme: 'default',
    paths: { ui: 'ui/' },
  }
}

/** Absolute directories for each kind of item. Skins and themes default to folders inside the ui path. */
export function resolveTargetDirs(root: string, config: UiConfig | undefined) {
  const ui = config?.paths?.ui ?? 'ui/'
  return {
    ui: resolveProjectPath(root, ui),
    skins: resolveProjectPath(root, config?.paths?.skins ?? joinPosix(ui, 'skins')),
    themes: resolveProjectPath(root, config?.paths?.themes ?? joinPosix(ui, 'themes')),
  }
}

/** Resolves a ui.json path: a tsconfig alias (`@/ui`, `~/ui`) or a path relative to the project root. */
export function resolveProjectPath(root: string, value: string) {
  const explicit = value.startsWith('./') || value.startsWith('../') || value.startsWith('/')
  if (!explicit) {
    const tsconfig = findTsconfig(root)
    if (tsconfig) {
      const resolved = resolvePathAlias(value.replace(/\/+$/, ''), tsconfig)
      if (resolved !== value.replace(/\/+$/, '')) return resolved
    }
    if (/^[@~#]/.test(value)) {
      throw new Error(
        `"${value}" looks like an import alias, but no tsconfig.json path matches it. `
        + 'Generate the framework types first (for example `nuxt prepare`) or use a relative path.',
      )
    }
  }
  return resolve(root, value)
}

function joinPosix(base: string, child: string) {
  return `${base.replace(/\/+$/, '')}/${child}/`
}
