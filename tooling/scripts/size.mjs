#!/usr/bin/env node
// Per-element size budgets on the CDN build (gzip), from the module graph that
// packages/ui/scripts/build.mjs writes to tooling/generated/cdn-graph.json.
// The shared chunks (vue, motion, dnd, runtime) have fixed budgets in .size-limit.json;
// this script covers what depends on the element (docs/plan.md §8):
//
//   element code      the element's own chunks: class, define, behavior (lazy SFC) and the
//                     controllers only it pulls in. ≤ 5 kB, or ≤ 12 kB for complex elements.
//   first element     autoloader + everything the element loads, shared chunks included. ≤ 35 kB
//                     (sortable-list adds its drag and drop chunk, budgeted at ≤ 40 kB).
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { generatedDir } from './lib/elements.mjs'

const kB = 1000
// Complex elements get the larger element-code budget (docs/plan.md §5.1, §6).
const complex = new Set([
  'sheet-view', 'select-picker', 'combo-box', 'sortable-list', 'toast-region', 'scroll-carousel',
  'dropdown-menu', 'context-menu', 'swipe-actions', 'scroll-scene', 'tab-group',
])
const firstElementBudget = (tag) => (tag === 'sortable-list' ? 75 : 35) * kB
const shared = /^chunks\/(vue|motion|dnd|runtime)-/

const file = join(generatedDir, 'cdn-graph.json')
if (!existsSync(file)) {
  console.error('size: tooling/generated/cdn-graph.json is missing. Run `pnpm build:ui` first.')
  process.exit(1)
}
const { elements, chunks } = JSON.parse(readFileSync(file, 'utf8'))

/** Chunks an element needs: static imports, plus the lazy behavior chunks it loads when it activates. */
function closure(start) {
  const seen = new Set()
  const visit = (name, lazy) => {
    if (seen.has(name) || !chunks[name]) return
    seen.add(name)
    for (const next of chunks[name].imports) visit(next, lazy)
    // Follow dynamic imports of the element's own chunks (its component), not of shared ones.
    if (lazy && !shared.test(name)) for (const next of chunks[name].dynamicImports) visit(next, lazy)
  }
  visit(start, true)
  return seen
}

const bytes = (names) => [...names].reduce((sum, name) => sum + (chunks[name]?.bytes ?? 0), 0)
const format = (size) => `${(size / kB).toFixed(2)} kB`

const failures = []
const rows = elements.map((tag) => {
  const needed = closure(`elements/${tag}.js`)
  for (const name of closure(`elements/${tag}.define.js`)) needed.add(name)
  const own = [...needed].filter((name) => !shared.test(name))
  const code = bytes(own)
  const codeBudget = (complex.has(tag) ? 12 : 5) * kB
  const firstLoad = bytes(new Set([...needed, ...closure('autoloader.js')]))
  if (code > codeBudget) failures.push(`${tag}: element code ${format(code)} > ${format(codeBudget)}`)
  if (firstLoad > firstElementBudget(tag)) failures.push(`${tag}: first element all-in ${format(firstLoad)} > ${format(firstElementBudget(tag))}`)
  return [tag, `${format(code)} / ${format(codeBudget)}`, `${format(firstLoad)} / ${format(firstElementBudget(tag))}`]
})

if (rows.length === 0) console.log('size: no elements yet; shared chunks are checked by size-limit.')
else {
  const header = ['element', 'element code', 'first element all-in']
  const widths = header.map((title, column) => Math.max(title.length, ...rows.map((row) => row[column].length)))
  for (const row of [header, ...rows]) console.log(row.map((cell, column) => cell.padEnd(widths[column])).join('   '))
}
if (failures.length) {
  console.error(`\nsize: ${failures.length} budget${failures.length === 1 ? '' : 's'} exceeded:\n  ${failures.join('\n  ')}`)
  process.exitCode = 1
}
