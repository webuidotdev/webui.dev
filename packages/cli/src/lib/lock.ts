// The installed-items record in ui.json: each item's version and a hash of every file as `add`
// or `update` wrote it, so `update` tells your edits from the registry's.
import { createHash } from 'node:crypto'
import type { InstalledItem, UiConfig } from './project'

export function hashOf(content: Uint8Array | string) {
  return createHash('sha256').update(content).digest('hex').slice(0, 16)
}

/** Records an item in the config (a new object; the caller writes it). */
export function recordItem(config: UiConfig, name: string, version: string, files: Record<string, string>): UiConfig {
  const items = { ...config.items, [name]: { version, files } satisfies InstalledItem }
  return { ...config, items: Object.fromEntries(Object.entries(items).toSorted(([a], [b]) => a.localeCompare(b))) }
}

/** Compares two semver versions: negative when a is older. Pre-releases sort before releases. */
export function compareVersions(a: string, b: string) {
  const parse = (version: string) => {
    const [core = '', pre] = version.split('-', 2)
    return { parts: core.split('.').map(Number), pre }
  }
  const left = parse(a)
  const right = parse(b)
  for (let i = 0; i < 3; i++) {
    const difference = (left.parts[i] ?? 0) - (right.parts[i] ?? 0)
    if (difference) return difference
  }
  if (left.pre === right.pre) return 0
  if (!left.pre) return 1
  if (!right.pre) return -1
  return left.pre.localeCompare(right.pre, 'en', { numeric: true })
}
