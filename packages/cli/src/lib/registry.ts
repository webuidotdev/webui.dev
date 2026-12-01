import { readFile } from 'node:fs/promises'
import { isAbsolute, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const DEFAULT_REGISTRY = 'https://webui.dev/r'

export interface RegistryFile {
  /** Path inside the registry sources. */
  path: string
  type: string
  /** Where the file goes, relative to the directory configured for its kind in ui.json. */
  target?: string
  content?: string
  /** Binary files (icons in starters) are base64-encoded. */
  encoding?: 'utf-8' | 'base64'
}

export type ItemKind = 'pattern' | 'skin' | 'theme' | 'template'

export interface RegistryItem {
  $schema?: string
  name: string
  type: string
  title?: string
  description?: string
  dependencies?: string[]
  registryDependencies?: string[]
  files?: RegistryFile[]
  categories?: string[]
  docs?: string
  meta?: {
    /** Our own item type: registry:pattern | registry:skin | registry:theme | registry:template. */
    type?: string
    /** Custom element tags the item uses. */
    elements?: string[]
    template?: string
    flavor?: string
    /** The item's own semver version. */
    version?: string
    /** The webui.dev range it works with. */
    requires?: string
    [key: string]: unknown
  }
}

export interface RegistryIndex {
  name?: string
  homepage?: string
  items: Omit<RegistryItem, 'files'>[]
}

export class RegistryError extends Error {}

const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const kindByShadcnType: Record<string, ItemKind> = {
  'registry:block': 'pattern',
  'registry:style': 'skin',
  'registry:theme': 'theme',
  'registry:item': 'template',
}

export function itemKind(item: RegistryItem): ItemKind {
  const own = item.meta?.type ?? item.type
  const kind = own.replace(/^registry:/, '')
  if (kind === 'pattern' || kind === 'skin' || kind === 'theme' || kind === 'template') return kind
  return kindByShadcnType[item.type] ?? 'pattern'
}

export function itemElements(item: RegistryItem) {
  return item.meta?.elements ?? []
}

export function assertItemId(id: string) {
  if (!ID.test(id)) throw new RegistryError(`"${id}" is not a valid item name. Names use lowercase letters, digits and dashes.`)
}

export interface Registry {
  /** The registry as the user wrote it (a URL or a directory). */
  source: string
  local: boolean
  /** The latest version of an item, or the given one (`<id>@<version>.json`). */
  item(id: string, version?: string): Promise<RegistryItem>
  index(): Promise<RegistryIndex>
}

/** Opens a registry by URL (`https://…/r`) or by local directory (`./registry/dist/r`). */
export function openRegistry(source: string, { cwd, fetch }: { cwd: string, fetch: typeof globalThis.fetch }): Registry {
  const remote = /^https?:\/\//i.test(source)
  const base = remote ? source.replace(/\/+$/, '') : undefined
  const dir = remote
    ? undefined
    : source.startsWith('file:') ? fileURLToPath(source) : isAbsolute(source) ? source : resolve(cwd, source)

  async function load<T>(name: string): Promise<T> {
    if (dir) {
      const file = join(dir, name)
      let text: string
      try {
        text = await readFile(file, 'utf8')
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') throw new RegistryError(`${name} was not found in ${dir}.`)
        throw error
      }
      return parseJson<T>(text, file)
    }
    const url = `${base}/${name}`
    let response: Response
    try {
      response = await fetch(url, { signal: AbortSignal.timeout(20_000), headers: { accept: 'application/json' } })
    } catch (error) {
      throw new RegistryError(`Could not reach ${url} (${(error as Error).message}). Check your connection or pass --registry.`)
    }
    if (response.status === 404) throw new RegistryError(`${name} was not found in ${base}.`)
    if (!response.ok) throw new RegistryError(`${url} answered ${response.status} ${response.statusText}.`)
    return parseJson<T>(await response.text(), url)
  }

  return {
    source,
    local: Boolean(dir),
    async item(id, version) {
      assertItemId(id)
      if (version !== undefined && !/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(version)) throw new RegistryError(`"${version}" is not a version.`)
      const item = await load<RegistryItem>(version ? `${id}@${version}.json` : `${id}.json`)
      validateItem(item, id)
      return item
    },
    async index() {
      const index = await load<RegistryIndex>('index.json')
      if (!Array.isArray(index.items)) throw new RegistryError(`index.json in ${source} has no "items" list.`)
      return index
    },
  }
}

/**
 * Loads items with their registry dependencies (dependencies first, each item once).
 * A dependency is an item name, or the URL of an item in this registry.
 */
export async function resolveItems(registry: Registry, ids: string[]) {
  const ordered: RegistryItem[] = []
  const done = new Set<string>()
  const visiting = new Set<string>()

  async function visit(id: string, requestedBy?: string) {
    if (done.has(id) || visiting.has(id)) return
    visiting.add(id)
    let item: RegistryItem
    try {
      item = await registry.item(id)
    } catch (error) {
      if (requestedBy && error instanceof RegistryError) {
        throw new RegistryError(`${error.message} It is required by "${requestedBy}".`)
      }
      throw error
    }
    for (const dependency of item.registryDependencies ?? []) {
      await visit(dependencyId(dependency), item.name)
    }
    visiting.delete(id)
    done.add(id)
    ordered.push(item)
  }

  for (const id of ids) await visit(id)
  return ordered
}

/** `alert-dialog`, `https://webui.dev/r/alert-dialog.json` and `./alert-dialog.json` all name `alert-dialog`. */
export function dependencyId(dependency: string) {
  const name = dependency.split(/[\\/]/).pop()!.replace(/\.json$/, '')
  assertItemId(name)
  return name
}

function validateItem(item: RegistryItem, id: string): asserts item is RegistryItem {
  if (typeof item !== 'object' || item === null) throw new RegistryError(`${id}.json is not a registry item.`)
  if (item.name !== id) throw new RegistryError(`${id}.json describes "${item.name}" instead of "${id}".`)
  if (typeof item.type !== 'string') throw new RegistryError(`${id}.json has no "type".`)
  for (const file of item.files ?? []) {
    if (typeof file.path !== 'string' || typeof file.content !== 'string') {
      throw new RegistryError(`${id}.json lists a file without inline content (${file.path ?? 'unnamed'}).`)
    }
  }
}

function parseJson<T>(text: string, from: string): T {
  try {
    return JSON.parse(text) as T
  } catch {
    throw new RegistryError(`${from} is not valid JSON.`)
  }
}
