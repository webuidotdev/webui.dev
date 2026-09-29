// Files the build produces elsewhere in the monorepo, mounted as Nitro server assets
// (nuxt.config.ts): read live in development, bundled into production builds.
export type AssetBase = 'generated' | 'registry' | 'tokens'

const decoder = new TextDecoder()

/** A JSON asset, parsed; undefined when the file doesn't exist (yet). */
export async function readJsonAsset<T>(base: AssetBase, path: string): Promise<T | undefined> {
  const value: unknown = await useStorage(`assets:${base}`)
    .getItem(path.replaceAll('/', ':'))
    .catch(() => null)
  if (value === null || value === undefined) return undefined
  if (typeof value === 'string') {
    try {
      return JSON.parse(value) as T
    } catch {
      return undefined
    }
  }
  if (value instanceof Uint8Array) return JSON.parse(decoder.decode(value)) as T
  return value as T
}

const cache = new Map<string, Promise<unknown>>()

/** Like readJsonAsset, but parsed once per server in production (large files). */
export function readCachedJsonAsset<T>(base: AssetBase, path: string): Promise<T | undefined> {
  if (import.meta.dev) return readJsonAsset<T>(base, path)
  const key = `${base}:${path}`
  if (!cache.has(key)) cache.set(key, readJsonAsset<T>(base, path))
  return cache.get(key) as Promise<T | undefined>
}
