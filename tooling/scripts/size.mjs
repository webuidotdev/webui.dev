#!/usr/bin/env node
// Per-element size budgets on the CDN build (gzip), from the module graph that
// packages/ui/scripts/build.mjs writes to tooling/generated/cdn-graph.json. The shared framework
// chunks (reactivity, runtime, motion, dnd) and the modules have fixed budgets in .size-limit.json; this
// script covers what depends on the element (docs/plan.md §8, docs/contracts/element-api.md §11).
//
// What an element loads, in the order a page loads it:
//
//   eager path          before any interaction, as soon as the tag is on the page: the autoloader,
//                       the element's entry and define modules, its class chunk and their static
//                       imports (the runtime and Vue).
//   first interaction   when the behavior activates (`activate` in the schema): the behavior chunk
//                       (the lazy SFC), everything it imports statically (controllers, motion,
//                       webui.dev/transitions) and the lazy chunks it loads in the course of its
//                       work (a swipe module, a drag module), minus what the eager path loaded.
//   on demand           lazy chunks that load only when the page asks for a feature (listed in
//                       `onDemand` with the feature): capped on their own, and left out of the
//                       numbers above.
//
// Left out of every number, like the polyfills (webui.dev/polyfills): engine-conditional chunks,
// which an element loads only where the engine lacks a platform feature. They are element modules
// named `fallback.ts` or `<name>-fallback.ts`, or listed in `engineConditional` with the feature.
// They are listed under the table, with a cap of their own. Language packs
// (packages/core/src/strings/packs) are left out too: a page loads at most the one for its
// language, so each pack is capped on its own (≤ 2 kB).
//
// Budgets (a first interaction waits for its chunks: at 200 kB/s, a slow mobile link, 20 kB is
// about 100 ms):
//
//   element code        the code in the element's folder, as the element's own chunks: class,
//                       define, behavior, its lazy chunks, and any @ui/core code only it uses (the
//                       bundler puts that inside the element's chunks). ≤ 5 kB, or ≤ 12 kB for the
//                       elements in `complex`.
//   eager path          ≤ 18 kB: @vue/reactivity (≈ 6.3 kB; the renderer left the elements,
//                       docs/decisions/engine.md), the runtime (≤ 8 kB in .size-limit.json), the
//                       autoloader and the entry stubs (≈ 0.9 kB), and ≈ 2.4 kB for the class chunk.
//   first interaction   ≤ 12 kB, or ≤ 20 kB for complex elements, framework and shared chunks
//                       included. sortable-list adds its drag and drop chunk (≤ 40 kB).
//   on demand           ≤ 3 kB per element, the shared chunks only those chunks load included.
//   engine-conditional  ≤ 6 kB per element: those engines already take the slower path, and a
//                       fallback stays proportionate to what it replaces.
//
// Shared @ui/core chunks (anchor, layers, live-region, webui.dev/transitions, …: chunks of
// @ui/core code only, which the bundler splits out because several elements use them) count in
// full in the eager path or the first interaction of every element that loads them, since the
// budgets describe the first element on a page, where nothing is cached. They stay out of
// element code, which measures what the element's own folder adds, so a controller is budgeted
// once per element and never escapes: it is always part of what a first interaction downloads.
// The `@ui/core` column shows how much that is.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { generatedDir } from './lib/elements.mjs'

const kB = 1000
// Complex elements get the larger element-code and first-interaction budgets (docs/plan.md §5.1, §6).
// The last four were added in the size pass: 6.7 to 7.7 kB of their own code, with descriptions
// stripped, for behavior that a 5 kB budget can't hold (see DESIGN.md, size budgets).
const complex = new Set([
  'sheet-view', 'select-picker', 'combo-box', 'sortable-list', 'toast-region', 'scroll-carousel',
  'dropdown-menu', 'context-menu', 'swipe-actions', 'scroll-scene', 'tab-group',
  'hint-popover', 'pop-over', 'view-stack', 'mini-player',
])
const budgets = {
  code: (tag) => (complex.has(tag) ? 12 : 5) * kB,
  // context-menu must cancel the native `contextmenu` event while it fires, so its trigger code
  // (class, long press, modality) can't wait for a lazy chunk: +3 kB eager (DESIGN.md, size budgets).
  eager: (tag) => (tag === 'context-menu' ? 21 : 18) * kB,
  // sheet-view: detents, physics, the keyboard inset and the shared strings chunk (0.8 kB) come with
  // the first open: +1 kB until the v1 bundle pass moves reactivity off the eager path.
  interaction: (tag) => ((complex.has(tag) ? 20 : 12) + (tag === 'sortable-list' ? 40 : 0) + (tag === 'sheet-view' ? 1 : 0)) * kB,
  // pop-over's sheet presentation is the whole sheet gesture engine (snap engine, pointer drag,
  // springs, motion); it loads only when `adaptive` matches, so it is on demand, with its own cap.
  onDemand: (tag) => (tag === 'pop-over' ? 12 : 3) * kB,
  conditional: () => 6 * kB,
}

// Framework chunks: shared by every element, budgeted on their own in .size-limit.json.
const framework = /^chunks\/(reactivity|motion|dnd|runtime)-/
// Polyfills load only in engines that lack the feature (webui.dev/polyfills), never on current engines.
const polyfill = /^chunks\/(interestfor|dialog-closedby|invokers|polyfill|focusgroup|morph-fallback)/
// Engine-conditional element modules besides the `*fallback.ts` convention: module → the missing feature.
const engineConditional = new Map([
  ['packages/elements/swipe-actions/timeline.ts', 'scroll-driven animations (named scroll timelines, animation-range)'],
  ['packages/elements/scroll-carousel/effects.ts', 'scroll-driven animations (view timelines)'],
])
const fallbackModule = /^packages\/elements\/[^/]+\/(?:[\w-]+-)?fallback\.ts$/
// Lazy element modules that load only when the page asks for a feature: module → the feature.
const onDemand = new Map([
  ['packages/elements/hint-popover/shortcut.ts', 'a trigger with aria-keyshortcuts'],
  ['packages/elements/mini-player/window.ts', 'picture-in-picture, when the user asks for it'],
  ['packages/elements/pop-over/sheet.ts', 'the sheet presentation, when `adaptive` matches'],
])

const file = join(generatedDir, 'cdn-graph.json')
if (!existsSync(file)) {
  console.error('size: tooling/generated/cdn-graph.json is missing. Run `pnpm build:ui` first.')
  process.exit(1)
}
const { elements, chunks } = JSON.parse(readFileSync(file, 'utf8'))
if (!Object.values(chunks).some((chunk) => 'facade' in chunk)) {
  console.error('size: tooling/generated/cdn-graph.json predates chunk sources. Run `pnpm build:ui` again.')
  process.exit(1)
}
// A listed module that no chunk starts from any more (renamed, merged, deleted) classifies nothing.
const facades = new Set(Object.values(chunks).map((chunk) => chunk.facade))
for (const module of [...engineConditional.keys(), ...onDemand.keys()]) {
  if (!facades.has(module)) console.warn(`size: ${module} is listed but no lazy chunk starts from it; update the list.`)
}

const isConditional = (name) =>
  polyfill.test(name) || fallbackModule.test(chunks[name]?.facade ?? '') || engineConditional.has(chunks[name]?.facade)
const isOnDemand = (name) => onDemand.has(chunks[name]?.facade)
const languagePack = /^packages\/core\/src\/strings\/packs\/[\w-]+\.ts$/
const isLanguagePack = (name) => languagePack.test(chunks[name]?.facade ?? '')

/** Static imports of `starts`, not crossing `stop`. */
function statics(starts, stop = new Set()) {
  const seen = new Set()
  const visit = (name) => {
    if (seen.has(name) || stop.has(name) || !chunks[name] || isConditional(name) || isLanguagePack(name)) return
    seen.add(name)
    for (const next of chunks[name].imports) visit(next)
  }
  for (const start of starts) visit(start)
  return seen
}

/**
 * Lazily loaded chunks of `starts` and all they import, not crossing `stop`. Dynamic imports are
 * followed from the element's own chunks only, never from framework chunks. On-demand chunks are
 * collected in `deferred` instead.
 */
function lazy(starts, stop, deferred = new Set()) {
  const seen = new Set()
  const visitDynamic = (name) => {
    if (framework.test(name)) return
    for (const next of chunks[name]?.dynamicImports ?? []) {
      if (isConditional(next) || isLanguagePack(next)) continue
      if (isOnDemand(next)) deferred.add(next)
      else visit(next)
    }
  }
  const visit = (name) => {
    if (seen.has(name) || stop.has(name) || !chunks[name] || isConditional(name)) return
    seen.add(name)
    for (const next of chunks[name].imports) visit(next)
    visitDynamic(name)
  }
  for (const start of starts) visitDynamic(start)
  return seen
}

const bytes = (names) => [...names].reduce((sum, name) => sum + (chunks[name]?.bytes ?? 0), 0)
const format = (size) => `${(size / kB).toFixed(2)} kB`
/** A shared chunk of @ui/core code only (controllers, webui.dev/transitions). */
const isSharedCore = (name) => {
  const modules = chunks[name]?.modules ?? []
  return modules.length > 0 && modules.every((module) => module.startsWith('packages/core/src/'))
}

const failures = []
const notes = []
/** Raw numbers per element, for the website's bundle map (tooling/generated/size.json). */
const summary = []
const rows = elements.map((tag) => {
  const eager = statics(['autoloader.js', `elements/${tag}.js`, `elements/${tag}.define.js`])
  const deferred = new Set()
  // The autoloader's dynamic imports are the other elements.
  const interaction = lazy([...eager].filter((name) => name !== 'autoloader.js'), eager, deferred)
  const reached = new Set([...eager, ...interaction])
  const extra = new Set()
  for (const name of deferred) {
    for (const next of statics([name], reached)) extra.add(next)
    for (const next of lazy([name], reached)) extra.add(next)
  }
  const own = [...reached].filter((name) => !framework.test(name) && !isSharedCore(name) && name !== 'autoloader.js')
  const shared = [...reached].filter((name) => isSharedCore(name) && !framework.test(name))
  const measured = {
    code: bytes(own),
    eager: bytes(eager),
    interaction: bytes(interaction),
    onDemand: bytes(extra),
  }
  const labels = { code: 'element code', eager: 'eager path', interaction: 'first interaction', onDemand: 'on demand' }
  for (const [key, size] of Object.entries(measured)) {
    const budget = budgets[key](tag)
    if (size > budget) failures.push(`${tag}: ${labels[key]} ${format(size)} > ${format(budget)}`)
  }
  const conditional = Object.keys(chunks).filter(
    (name) => !polyfill.test(name) && isConditional(name) && [...reached].some((from) => chunks[from].dynamicImports.includes(name)),
  )
  if (conditional.length) {
    const size = bytes(new Set([...conditional, ...statics(conditional, reached)]))
    notes.push(`${tag}: ${format(size)} (${conditional.map((name) => chunks[name].facade.split('/').pop()).join(', ')})`)
    if (size > budgets.conditional(tag)) failures.push(`${tag}: engine-conditional ${format(size)} > ${format(budgets.conditional(tag))}`)
  }
  summary.push({
    tag,
    ...measured,
    core: bytes(shared),
    budgets: { code: budgets.code(tag), eager: budgets.eager(tag), interaction: budgets.interaction(tag), onDemand: budgets.onDemand(tag) },
  })
  return [
    tag,
    `${format(measured.code)} / ${format(budgets.code(tag))}`,
    format(bytes(shared)),
    `${format(measured.eager)} / ${format(budgets.eager(tag))}`,
    `${format(measured.interaction)} / ${format(budgets.interaction(tag))}`,
    format(measured.eager + measured.interaction),
    measured.onDemand ? `${format(measured.onDemand)} / ${format(budgets.onDemand(tag))}` : '',
  ]
})

if (rows.length === 0) console.log('size: no elements yet; shared chunks are checked by size-limit.')
else {
  const header = ['element', 'element code', '@ui/core', 'eager path', 'first interaction', 'all-in', 'on demand']
  const widths = header.map((title, column) => Math.max(title.length, ...rows.map((row) => row[column].length)))
  for (const row of [header, ...rows]) console.log(row.map((cell, column) => cell.padEnd(widths[column])).join('   ').trimEnd())
  if (notes.length) console.log(`\nEngine-conditional chunks, left out above (≤ ${format(budgets.conditional())} each element):\n  ${notes.join('\n  ')}`)
}
const packs = Object.keys(chunks).filter(isLanguagePack)
if (packs.length) {
  const largest = Math.max(...packs.map((name) => chunks[name].bytes))
  console.log(`\nLanguage packs, left out above (≤ ${format(2 * kB)} each): ${packs.length}, the largest ${format(largest)}`)
  for (const name of packs) if (chunks[name].bytes > 2 * kB) failures.push(`${chunks[name].facade}: ${format(chunks[name].bytes)} > ${format(2 * kB)}`)
}
writeFileSync(join(generatedDir, 'size.json'), `${JSON.stringify({ unit: 'bytes, gzip', elements: summary }, null, 2)}\n`)
if (failures.length) {
  console.error(`\nsize: ${failures.length} budget${failures.length === 1 ? '' : 's'} exceeded:\n  ${failures.join('\n  ')}`)
  process.exitCode = 1
}
