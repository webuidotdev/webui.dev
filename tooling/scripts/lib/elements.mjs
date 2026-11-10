// Element discovery shared by the manifest generator, the package build, the playground and
// the size check. An element is a folder packages/elements/<tag>/ with a schema.ts; folders
// starting with `_` (the template) or `.` are skipped. There is no list to maintain.
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const root = fileURLToPath(new URL('../../..', import.meta.url))
export const elementsDir = join(root, 'packages/elements')
export const generatedDir = join(root, 'tooling/generated')

/** `sheet-view` → `SheetView` */
export const pascal = (tag) => tag.replace(/(?:^|-)([a-z\d])/g, (_, char) => char.toUpperCase())

/** `detentChange` → `detent-change` */
export const kebab = (name) => name.replace(/[A-Z]/g, (char) => `-${char.toLowerCase()}`)

const validTag = /^[a-z][a-z\d]*(-[a-z\d]+)+$/

/**
 * Every element folder, sorted by tag.
 * @returns {{ tag: string, name: string, dir: string, schema: string, index: string, define: string, component: string | undefined, playground: string | undefined, readme: string | undefined }[]}
 */
export function discoverElements() {
  if (!existsSync(elementsDir)) return []
  return readdirSync(elementsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !/^[_.]/.test(entry.name) && entry.name !== 'node_modules')
    .filter((entry) => existsSync(join(elementsDir, entry.name, 'schema.ts')))
    .map((entry) => {
      const tag = entry.name
      if (!validTag.test(tag)) throw new Error(`packages/elements/${tag}: the folder name must be a valid custom element name.`)
      const dir = join(elementsDir, tag)
      const name = pascal(tag)
      const optional = (file) => (existsSync(join(dir, file)) ? join(dir, file) : undefined)
      return {
        tag,
        name,
        dir,
        schema: join(dir, 'schema.ts'),
        index: join(dir, 'index.ts'),
        define: join(dir, 'define.ts'),
        // The behavior: `behavior.ts` (the v1 engine), or a renderless `<Name>.ce.vue` not yet migrated.
        component: optional('behavior.ts') ?? optional(`${name}.ce.vue`),
        playground: optional('playground.html'),
        readme: optional('README.md'),
      }
    })
    .toSorted((a, b) => a.tag.localeCompare(b.tag))
}

/** Elements that have everything the package build needs (index.ts and define.ts). */
export function buildableElements(log = console) {
  return discoverElements().filter((element) => {
    const missing = ['index', 'define'].filter((key) => !existsSync(element[key]))
    if (missing.length) log.warn(`[elements] skipping ${element.tag}: missing ${missing.map((key) => `${key}.ts`).join(', ')}`)
    return missing.length === 0
  })
}
