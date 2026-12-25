import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { gzipSync } from 'node:zlib'
import { minifySync } from 'vite-plus'

// What the package weighs and what it is made of, measured from dist. Run after a build, it also
// fails when the package outgrows its budget.
const budget = { js: 12_000, css: 9_000 }

const read = (file: string) => (existsSync(file) ? readFileSync(file, 'utf8') : '')
/** Bytes a browser downloads. */
const gzip = (source: string) => (source ? gzipSync(source, { level: 9 }).length : 0)

export interface Part {
  name: string
  js: number
  css: number
  /** Other modules its script imports, directly or not. */
  needs: string[]
}

const imports = (name: string, found = new Set<string>()) => {
  for (const [, other] of read(`dist/${name}.js`).matchAll(/(?:from|import) "\.\/([\w-]+)\.js"/g)) {
    if (found.has(other!)) continue
    found.add(other!)
    imports(other!, found)
  }
  return [...found]
}

const modules = readdirSync('src', { withFileTypes: true }).filter((entry) => entry.isDirectory())

export const parts: Part[] = modules.map(({ name }) => ({
  name,
  js: gzip(minifySync(`${name}.js`, read(`dist/${name}.js`)).code),
  css: gzip(read(`dist/${name}.css`)),
  needs: imports(name),
}))

export const polyfills = readdirSync('dist/polyfills')
  .filter((file) => file.endsWith('.min.js'))
  .map((file) => ({ name: file.slice(0, -7), js: gzip(read(`dist/polyfills/${file}`)) }))

export const total = { js: gzip(read('dist/webui.min.js')), css: gzip(read('dist/webui.css')) }

export const kB = (bytes: number) => `${(bytes / 1000).toFixed(1)} kB`

if (import.meta.main) {
  const heaviest = parts.toSorted((a, b) => b.js + b.css - a.js - a.css)
  for (const { name, js, css } of heaviest) console.log(name.padEnd(16), kB(js).padStart(8), kB(css).padStart(8))
  console.log('everything'.padEnd(16), kB(total.js).padStart(8), kB(total.css).padStart(8))

  // Importing it on a server must not need a browser.
  await import(pathToFileURL('dist/webui.js').href)
  if (total.js > budget.js || total.css > budget.css) {
    throw new Error(`Over budget: ${kB(budget.js)} of script and ${kB(budget.css)} of styles`)
  }
}
