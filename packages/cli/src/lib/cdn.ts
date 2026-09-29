import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const PACKAGE_NAME = 'webui.dev'
export const CDN_ORIGIN = 'https://cdn.jsdelivr.net'

/**
 * Files of the published package that plain HTML pages load from the CDN.
 * The starters (`starters/*\/html`) use the same paths; a test keeps them in sync.
 */
export const cdnFiles = {
  css: 'dist/css/index.css',
  theme: (name: string) => `dist/css/themes/${name}.css`,
  autoloader: 'dist/cdn/autoloader.js',
  polyfills: 'dist/cdn/polyfills.js',
}

/** The version range the starters use until a release pins an exact version. */
export const DEFAULT_RANGE = '0'

export function cdnBase(version = DEFAULT_RANGE) {
  return `${CDN_ORIGIN}/npm/${PACKAGE_NAME}@${version}/`
}

export function cdnUrl(file: string, version = DEFAULT_RANGE) {
  return `${cdnBase(version)}${file}`
}

const cdnPattern = new RegExp(`(${escape(CDN_ORIGIN)}/npm/${escape(PACKAGE_NAME)})@[^/"'\\s]+/`, 'g')

/** Rewrites every CDN URL (and CSP source) of the package to one version. */
export function pinCdnVersion(text: string, version: string) {
  return text.replace(cdnPattern, `$1@${version}/`)
}

/** Rewrites CDN URLs of the package to a local base path such as `/vendor/webui.dev@1.2.3/`. */
export function replaceCdnBase(text: string, base: string) {
  return text.replace(new RegExp(`${cdnPattern.source}`, 'g'), base)
}

export function findCdnFiles(text: string) {
  const files = new Set<string>()
  const pattern = new RegExp(`${cdnPattern.source}(\\w[^"'\\s);,]*)`, 'g')
  for (const match of text.matchAll(pattern)) files.add(match[2]!)
  return [...files]
}

/**
 * The published package that contains this CLI, when it runs from npm.
 * In the monorepo the CLI lives in `@ui/cli`, which is not published, so nothing is pinned.
 */
export function ownPackage(from = fileURLToPath(import.meta.url)) {
  let dir = dirname(from)
  while (true) {
    const file = join(dir, 'package.json')
    if (existsSync(file)) {
      try {
        const pkg = JSON.parse(readFileSync(file, 'utf8')) as { name?: string, version?: string }
        if (pkg.name === PACKAGE_NAME && pkg.version) return { root: dir, version: pkg.version }
        if (pkg.name) return undefined
      } catch {
        return undefined
      }
    }
    const parent = dirname(dir)
    if (parent === dir) return undefined
    dir = parent
  }
}

function escape(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')
}
