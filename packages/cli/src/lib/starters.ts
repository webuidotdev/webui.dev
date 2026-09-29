import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { basename, dirname, join, posix } from 'node:path'
import { fileURLToPath } from 'node:url'
import { pinCdnVersion } from './cdn'
import { pageHashes, updateCspHashes } from './csp'
import { decodeFile, listFiles } from './files'
import { itemKind, type Registry } from './registry'

export const templates = ['blank', 'site', 'app'] as const
export const flavors = ['html', 'vite', 'nuxt'] as const
export type Template = (typeof templates)[number]
export type Flavor = (typeof flavors)[number]

export const templateHints: Record<Template, string> = {
  blank: 'the HTML boilerplate and the CSS',
  site: 'a content site: landmarks, prose, view transitions',
  app: 'an installable app shell: sidebar, drawer, tab bar',
}

export const flavorHints: Record<Flavor, string> = {
  html: 'static files, no build step',
  vite: 'Vite multi-page app',
  nuxt: 'Nuxt with the module',
}

export interface StarterFile {
  target: string
  content: Buffer
}

/** Registry id of a starter, for example `site-vite`. */
export function starterId(template: Template, flavor: Flavor) {
  return `${template}-${flavor}`
}

export async function starterFromRegistry(registry: Registry, template: Template, flavor: Flavor) {
  const item = await registry.item(starterId(template, flavor))
  if (itemKind(item) !== 'template') throw new Error(`"${item.name}" in ${registry.source} is not a starter.`)
  return (item.files ?? []).map(file => ({ target: file.target ?? file.path, content: decodeFile(file) }))
}

/**
 * The starters that ship next to this CLI (in the monorepo, or inside the published package).
 * Lets `new` work offline and always match the CLI version.
 */
export function findBundledStarter(template: Template, flavor: Flavor, from = dirname(fileURLToPath(import.meta.url))) {
  let dir = from
  while (true) {
    const candidate = join(dir, 'starters', template, flavor)
    if (existsSync(join(candidate, 'README.md'))) return candidate
    const parent = dirname(dir)
    if (parent === dir) return undefined
    dir = parent
  }
}

export async function starterFromDirectory(dir: string): Promise<StarterFile[]> {
  const files = await listFiles(dir)
  return Promise.all(files.map(async target => ({ target, content: await readFile(join(dir, target)) })))
}

const textExtensions = new Set(['.html', '.css', '.js', '.mjs', '.ts', '.mts', '.vue', '.json', '.webmanifest', '.md', '.txt', '.xml', '.svg', '.yaml', '.yml'])
const textNames = new Set(['_headers', '_redirects', '_gitignore', '.gitignore', '.npmrc'])

export function isTextFile(target: string) {
  const name = basename(target)
  return textNames.has(name) || textExtensions.has(posix.extname(name).toLowerCase())
}

export interface PrepareOptions {
  /** Project name for package.json. */
  name: string
  /** Exact package version to pin CDN URLs and the dependency to. */
  version?: string
  now?: Date
}

/** Adapts starter files to the new project: names, versions, dates and CSP hashes. */
export function prepareStarter(files: StarterFile[], { name, version, now = new Date() }: PrepareOptions): StarterFile[] {
  const prepared = files.map((file) => {
    // npm drops .gitignore files from packages, so starters store it as _gitignore
    const target = file.target.replace(/(^|\/)_gitignore$/, '$1.gitignore')
    if (!isTextFile(target)) return { target, content: file.content }

    let text = file.content.toString('utf8')
    if (version) text = pinCdnVersion(text, version)
    if (basename(target) === 'package.json' && !target.includes('/')) text = preparePackageJson(text, name, version)
    if (target.endsWith('.well-known/security.txt')) text = refreshExpires(text, now)
    return { target, content: Buffer.from(text, 'utf8') }
  })
  return refreshCsp(prepared)
}

function preparePackageJson(text: string, name: string, version?: string) {
  const pkg = JSON.parse(text) as { name?: string, dependencies?: Record<string, string> }
  pkg.name = packageName(name)
  if (version && pkg.dependencies?.['webui.dev']) pkg.dependencies['webui.dev'] = `^${version}`
  return `${JSON.stringify(pkg, null, 2)}\n`
}

/** A valid npm package name from a folder name. */
export function packageName(folder: string) {
  const name = basename(folder).toLowerCase().replace(/[^a-z0-9._~-]+/g, '-').replace(/^[-._]+|[-._]+$/g, '')
  return name || 'my-project'
}

/** security.txt must expire within a year (RFC 9116). */
function refreshExpires(text: string, now: Date) {
  const expires = new Date(now.getTime() + 364 * 24 * 60 * 60 * 1000)
  expires.setUTCHours(0, 0, 0, 0)
  return text.replace(/^Expires:.*$/m, `Expires: ${expires.toISOString()}`)
}

/** Keeps the script hashes in `_headers` in sync with the inline scripts of the pages. */
export function refreshCsp(files: StarterFile[]) {
  const pages = files.filter(file => file.target.endsWith('.html')).map(file => file.content.toString('utf8'))
  if (pages.length === 0) return files
  const hashes = pageHashes(pages)
  return files.map((file) => {
    if (basename(file.target) !== '_headers') return file
    return { ...file, content: Buffer.from(updateCspHashes(file.content.toString('utf8'), hashes), 'utf8') }
  })
}
