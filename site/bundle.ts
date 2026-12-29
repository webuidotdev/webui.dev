import { existsSync, globSync, readFileSync } from 'node:fs'
import { posix } from 'node:path'
import { pathToFileURL } from 'node:url'
import { gzipSync } from 'node:zlib'
import { minifySync } from 'vite-plus'
import { addresses } from '../vite.config.ts'

// What the package weighs and what it is made of, measured from dist. Run after a build, it also
// fails when the package outgrows its budget.
export const budget = { js: 21_000, css: 13_000 }

const read = (file: string) => (existsSync(file) ? readFileSync(file, 'utf8') : '')
/** Bytes a browser downloads. */
const gzip = (source: string) => (source ? gzipSync(source, { level: 9 }).length : 0)
const script = (address: string) => gzip(minifySync(`${address}.js`, read(`dist/${address}.js`)).code)

export interface Part {
  address: string
  js: number
  css: number
  /** Addresses of the modules its script imports, directly or not. */
  needs: string[]
}

const imports = (address: string, found = new Set<string>()) => {
  for (const [, path] of read(`dist/${address}.js`).matchAll(/(?:from|import) "(\..+?)\.js"/g)) {
    const other = posix.join(posix.dirname(address), path!)
    if (found.has(other)) continue
    found.add(other)
    imports(other, found)
  }
  return [...found]
}

const all = [...new Set([...addresses('ts'), ...addresses('css')])].toSorted()

export const parts: Part[] = all
  .filter((address) => address.split('/').length === 2)
  .map((address) => ({
    address,
    // An address without a script of its own answers with an empty module.
    js: existsSync(`src/${address}.ts`) ? script(address) : 0,
    css: gzip(read(`dist/${address}.css`)),
    needs: imports(address),
  }))

/** What a browser downloads only when a page needs it. */
export const later = all
  .filter((address) => address.split('/').length === 3)
  .map((address) => ({ address, name: address.split('/')[2]!, js: script(address) }))
export const polyfills = later.filter(({ address }) => address.startsWith('build/polyfill/'))

export const total = { js: gzip(read('dist/webui.min.js')), css: gzip(read('dist/index.css')) }

export const kB = (bytes: number) => `${(bytes / 1000).toFixed(1)} kB`

if (import.meta.main) {
  const row = (name: string, js: number, css: number) =>
    console.log(name.padEnd(16), kB(js).padStart(8), kB(css).padStart(8))
  for (const { address, js, css } of parts.toSorted((a, b) => b.js + b.css - a.js - a.css)) row(address, js, css)
  row('everything', total.js, total.css)

  // Importing it on a server must not need a browser.
  await import(pathToFileURL('dist/index.js').href)
  // Whatever address it came by, no file asks for the library again.
  for (const file of globSync('dist/**/*.min.js')) {
    if (/(?:from|import)\s*["'`]\./.test(read(file))) throw new Error(`${file} imports another file`)
  }
  if (total.js > budget.js || total.css > budget.css) {
    throw new Error(`Over budget: ${kB(budget.js)} of script and ${kB(budget.css)} of styles`)
  }
}
