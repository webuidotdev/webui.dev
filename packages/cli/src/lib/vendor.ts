import { existsSync, readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { dirname, join, posix } from 'node:path'
import { fileURLToPath } from 'node:url'
import { CDN_ORIGIN, DEFAULT_RANGE, findCdnFiles, ownPackage, PACKAGE_NAME, replaceCdnBase } from './cdn'
import { listFiles } from './files'
import type { StarterFile } from './starters'

interface LocalPackage {
  root: string
  version: string
}

/** Finds an installed copy of the package: the one running this CLI, node_modules above `cwd`, or the monorepo build. */
export function findLocalPackage(cwd: string): LocalPackage | undefined {
  const own = ownPackage()
  if (own) return own

  const read = (root: string) => {
    const file = join(root, 'package.json')
    if (!existsSync(file)) return undefined
    const pkg = JSON.parse(readFileSync(file, 'utf8')) as { name?: string, version?: string }
    return pkg.name === PACKAGE_NAME && pkg.version ? { root, version: pkg.version } : undefined
  }

  for (let dir = cwd; ; dir = dirname(dir)) {
    const found = read(join(dir, 'node_modules', PACKAGE_NAME))
    if (found) return found
    if (dirname(dir) === dir) break
  }
  for (let dir = dirname(fileURLToPath(import.meta.url)); ; dir = dirname(dir)) {
    const found = read(join(dir, 'packages', 'ui'))
    if (found) return found
    if (dirname(dir) === dir) break
  }
  return undefined
}

export interface VendorResult {
  version: string
  /** Site-absolute base path, for example `/vendor/webui.dev@1.2.3/`. */
  base: string
  files: StarterFile[]
}

/**
 * Copies the package files that pages load from the CDN (and their sibling chunks)
 * into `vendor/`, from a local copy of the package or, failing that, from the CDN.
 */
export async function vendorPackage(pages: string[], { cwd, fetch }: { cwd: string, fetch: typeof globalThis.fetch }): Promise<VendorResult> {
  const needed = [...new Set(pages.flatMap(findCdnFiles))]
  if (needed.length === 0) throw new Error('The pages do not load anything from the CDN, so there is nothing to vendor.')
  const directories = [...new Set(needed.map(file => posix.dirname(file)))]
    .filter((dir, _, all) => !all.some(other => other !== dir && dir.startsWith(`${other}/`)))
  const inside = (file: string) => directories.some(dir => file.startsWith(`${dir}/`))

  const local = findLocalPackage(cwd)
  let version: string
  let files: { path: string, content: Buffer }[]

  if (local && needed.every(file => existsSync(join(local.root, file)))) {
    version = local.version
    files = []
    for (const dir of directories) {
      for (const file of await listFiles(join(local.root, dir))) {
        files.push({ path: `${dir}/${file}`, content: await readFile(join(local.root, dir, file)) })
      }
    }
  } else {
    const data = 'https://data.jsdelivr.com/v1/packages/npm'
    const resolved = await getJson<{ version?: string }>(fetch, `${data}/${PACKAGE_NAME}/resolved?specifier=${DEFAULT_RANGE}`)
    if (!resolved.version) throw new Error(`No published version of ${PACKAGE_NAME} matches ${DEFAULT_RANGE}.`)
    version = resolved.version
    const listing = await getJson<{ files: { name: string }[] }>(fetch, `${data}/${PACKAGE_NAME}@${version}?structure=flat`)
    const paths = listing.files.map(file => file.name.replace(/^\//, '')).filter(inside)
    files = await Promise.all(paths.map(async (path) => {
      const response = await fetch(`${CDN_ORIGIN}/npm/${PACKAGE_NAME}@${version}/${path}`)
      if (!response.ok) throw new Error(`Could not download ${path} (${response.status}).`)
      return { path, content: Buffer.from(await response.arrayBuffer()) }
    }))
  }

  const folder = `vendor/${PACKAGE_NAME}@${version}`
  return {
    version,
    base: `/${folder}/`,
    files: files.map(file => ({ target: `${folder}/${file.path}`, content: file.content })),
  }
}

/** Points pages at the vendored copy and drops the CDN from the CSP, which now only needs 'self'. */
export function useVendoredCopy(files: StarterFile[], base: string): StarterFile[] {
  return files.map((file) => {
    if (file.target.endsWith('.html')) {
      return { ...file, content: Buffer.from(replaceCdnBase(file.content.toString('utf8'), base), 'utf8') }
    }
    if (posix.basename(file.target) === '_headers') {
      let text = file.content.toString('utf8')
      text = text.replace(new RegExp(` ${CDN_ORIGIN.replace(/[.\\/]/g, '\\$&')}/npm/${PACKAGE_NAME.replace('.', '\\.')}@[^/\\s;]+/`, 'g'), '')
      if (!text.includes('/vendor/*')) {
        text = `${text.trimEnd()}\n\n# Vendored package files never change for a version\n/vendor/*\n  Cache-Control: public, max-age=31536000, immutable\n`
      }
      return { ...file, content: Buffer.from(text, 'utf8') }
    }
    return file
  })
}

async function getJson<T>(fetch: typeof globalThis.fetch, url: string) {
  const response = await fetch(url, { signal: AbortSignal.timeout(20_000) })
  if (!response.ok) throw new Error(`${url} answered ${response.status}.`)
  return await response.json() as T
}
