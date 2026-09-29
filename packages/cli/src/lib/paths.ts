import { existsSync, readFileSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, isAbsolute, join, resolve } from 'node:path'
import { parseJsonc } from './jsonc'

interface RawTsconfig {
  extends?: string | string[]
  compilerOptions?: {
    baseUrl?: string
    paths?: Record<string, string[]>
  }
  references?: { path: string }[]
}

interface Tsconfig {
  /** Absolute `baseUrl`, when any config in the `extends` chain sets it. */
  baseUrl?: string
  paths?: Record<string, string[]>
  /** Directory of the config that defined `paths` (used when there is no `baseUrl`). */
  pathsDir?: string
  /** Absolute paths of referenced configs. References are not inherited through `extends`. */
  references: string[]
}

/**
 * Resolves an import alias (for example `@/components/ui` or `~/ui`) to an absolute
 * directory, using the `paths` of a tsconfig.json, its `extends` chain and its
 * project `references`. Returns the alias unchanged when nothing matches.
 *
 * Follows TypeScript's rules without the compiler API: comments and trailing commas
 * are allowed, `paths` resolve against `baseUrl` or else against the config that
 * declares them, the longest matching pattern wins, and `@ui` also matches `@ui/*`.
 */
export function resolvePathAlias(alias: string, tsconfigFile: string, seen = new Set<string>()): string {
  const file = resolve(tsconfigFile)
  if (seen.has(file) || !existsSync(file)) return alias
  seen.add(file)

  const config = loadTsconfig(file)
  const match = matchPaths(alias, config)
  if (match !== undefined) return match

  for (const reference of config.references) {
    try {
      const resolved = resolvePathAlias(alias, reference, seen)
      if (resolved !== alias) return resolved
    } catch {
      // an unreadable referenced config is skipped, like an unmatched one
    }
  }
  return alias
}

/** Finds `tsconfig.json` (or `jsconfig.json`) in a project root. */
export function findTsconfig(root: string) {
  for (const name of ['tsconfig.json', 'jsconfig.json']) {
    const file = join(root, name)
    if (existsSync(file)) return file
  }
  return undefined
}

function loadTsconfig(file: string, chain = new Set<string>()): Tsconfig {
  if (chain.has(file)) throw new Error(`Circular "extends" in ${file}`)
  chain.add(file)

  const raw = parseJsonc<RawTsconfig>(readFileSync(file, 'utf8'))
  const dir = dirname(file)
  const config: Tsconfig = { references: [] }

  const parents = raw.extends === undefined ? [] : [raw.extends].flat()
  for (const parent of parents) {
    const parentFile = resolveExtends(parent, dir)
    if (!parentFile) continue
    const inherited = loadTsconfig(parentFile, new Set(chain))
    if (inherited.baseUrl !== undefined) config.baseUrl = inherited.baseUrl
    if (inherited.paths !== undefined) {
      config.paths = inherited.paths
      config.pathsDir = inherited.pathsDir
    }
  }

  const options = raw.compilerOptions ?? {}
  if (options.baseUrl !== undefined) config.baseUrl = resolve(dir, options.baseUrl)
  if (options.paths !== undefined) {
    config.paths = options.paths
    config.pathsDir = dir
  }

  for (const reference of raw.references ?? []) {
    if (typeof reference?.path !== 'string') continue
    const target = resolve(dir, reference.path)
    config.references.push(isDirectory(target) || !target.endsWith('.json') ? join(target, 'tsconfig.json') : target)
  }
  return config
}

function matchPaths(alias: string, config: Tsconfig) {
  if (!config.paths) return undefined
  const base = config.baseUrl ?? config.pathsDir
  if (!base) return undefined

  let best: { length: number, replacement: string } | undefined
  for (const [pattern, targets] of Object.entries(config.paths)) {
    const target = targets[0]
    if (typeof target !== 'string') continue
    const star = pattern.indexOf('*')

    if (star === -1) {
      if (alias === pattern) return resolve(base, target || '.')
      continue
    }

    const prefix = pattern.slice(0, star)
    const suffix = pattern.slice(star + 1)
    let captured: string | undefined
    if (alias.length >= prefix.length + suffix.length && alias.startsWith(prefix) && alias.endsWith(suffix)) {
      captured = alias.slice(prefix.length, alias.length - suffix.length)
    } else if (suffix === '' && prefix.endsWith('/') && alias === prefix.slice(0, -1)) {
      // `@ui` names the directory behind `@ui/*`
      captured = ''
    }
    if (captured === undefined) continue
    if (!best || prefix.length > best.length) {
      best = { length: prefix.length, replacement: target.replace('*', captured) }
    }
  }
  return best ? resolve(base, best.replacement || '.') : undefined
}

function resolveExtends(specifier: string, fromDir: string) {
  if (specifier.startsWith('.') || isAbsolute(specifier)) {
    const file = resolve(fromDir, specifier)
    if (existsSync(file) && !isDirectory(file)) return file
    if (existsSync(`${file}.json`)) return `${file}.json`
    if (isDirectory(file) && existsSync(join(file, 'tsconfig.json'))) return join(file, 'tsconfig.json')
    return undefined
  }
  // a package, for example "@vue/tsconfig/tsconfig.dom.json" or "@tsconfig/node24"
  const require = createRequire(join(fromDir, 'tsconfig.json'))
  for (const candidate of [specifier, `${specifier}.json`, `${specifier}/tsconfig.json`]) {
    try {
      return require.resolve(candidate)
    } catch {
      // try the next candidate
    }
  }
  return undefined
}

function isDirectory(path: string) {
  try {
    return statSync(path).isDirectory()
  } catch {
    return false
  }
}
