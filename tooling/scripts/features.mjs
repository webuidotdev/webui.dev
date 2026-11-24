#!/usr/bin/env node
// Writes tooling/generated/features.json from web-features: one entry per feature id with
// its name, Baseline status and dates, per-browser support, MDN links and our tier.
// The docs render tier badges from it (::tiers), next to each element's `platform` ids.
//
//   status  'high' | 'low' | false        (Baseline widely / newly / limited)
//   tier    'widely' | 'newly' | 'polyfill' | 'limited'
//           `polyfill`: limited, and webui.dev/polyfills backfills it.
//   editorial, note
//           the editorial call from tooling/platform/notes.ts: whether a limited feature is
//           'soon', an 'enhancement' or 'avoid', and what happens where it is missing.
//
// Since web-features 3.42 a browser-compat-data key can belong to several features; keys the
// referenced features share with others are reported, so an MDN link isn't credited to the wrong one.
//
// Moved feature ids resolve to their new entry. Unknown ids in element schemas are reported
// (reading tooling/generated/custom-elements.json when it exists); --strict fails on them.
//
// `overrides` corrects known disagreements between web-features and MDN's browser-compat-data;
// --strict also fails when web-features changes under an override, so it gets reviewed.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { isDeepStrictEqual, parseArgs } from 'node:util'
import { features } from 'web-features'
import { generatedDir, root } from './lib/elements.mjs'
import { platformNotes } from '../platform/notes.ts'

const { values: options } = parseArgs({
  options: {
    out: { type: 'string', default: generatedDir },
    strict: { type: 'boolean', default: false },
  },
})

/** Limited features that webui.dev/polyfills backfills (docs/contracts/element-api.md §5). */
const polyfills = {
  'invoker-commands': 'invokers-polyfill',
  'interest-invokers': 'interestfor',
  'dialog-closedby': 'dialog-closedby-polyfill',
  closewatcher: 'keydown shim',
  focusgroup: 'our focusgroup polyfill',
}

/**
 * Known disagreements between web-features and MDN's browser-compat-data (BCD) that make a
 * feature look less available than it is. An override replaces the computed status and is
 * written to the entry (`override`) with its reason. `upstream` is what web-features reported
 * when the override was written: once an update changes it, the run warns (--strict fails) so
 * the override is checked again, then updated or removed.
 *
 * Check a feature against BCD with the get-compat tool of MDN's MCP server, a plain JSON-RPC POST:
 *   curl -s https://mcp.mdn.mozilla.net/ -H 'content-type: application/json' \
 *     -H 'accept: application/json, text/event-stream' \
 *     -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"get-compat","arguments":{"key":"css.properties.anchor-name"}}}'
 */
const overrides = {
  'anchor-positioning': {
    upstream: { baseline: false, support: { safari: '27', safari_ios: '27' } },
    status: {
      baseline: 'low',
      baseline_low_date: '2026-01-13',
      support: { chrome: '125', chrome_android: '125', edge: '125', firefox: '147', firefox_android: '147', safari: '26', safari_ios: '26' },
    },
    reason:
      'web-features 3.40.0 counts position-visibility: anchor-valid | anchor-visible (Safari 27 only) as part of the feature, so its support is Safari 27 alone. In MDN BCD, anchor-name, anchor() and @position-try ship in Chrome 125, Firefox 147 and Safari 26, and MDN shows Baseline 2026, newly available. Tested in Chromium 153, Firefox 155 and WebKit 26.6.',
    note: 'position-try-fallbacks needs Chrome 128, position-area Chrome 129 and position-visibility Safari 26.2. The initial value `normal` of position-anchor arrives in Chrome 151, Firefox 151 and Safari 27 (earlier versions use `auto`), and position-visibility: anchor-valid | anchor-visible is Safari 27 only.',
    checked: '2026-09-29',
    sources: [
      'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/anchor-name#browser_compatibility',
      'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/position-anchor#browser_compatibility',
    ],
  },
  'overscroll-behavior': {
    upstream: { baseline: false, support: { chrome: '144', chrome_android: '144', edge: '144', firefox: '150', firefox_android: '150' } },
    status: {
      baseline: 'high',
      baseline_low_date: '2022-09-12',
      baseline_high_date: '2025-03-12',
      support: { chrome: '63', chrome_android: '63', edge: '79', firefox: '59', firefox_android: '59', safari: '16', safari_ios: '16' },
    },
    reason:
      'web-features 3.40.0 counts the fix for scroll containers without scrollable overflow (Chrome 144, Firefox 150, not yet in Safari) as the start of support, so Safari shows "No". In MDN BCD, the auto, contain and none values ship in Chrome 63, Firefox 59, Edge 79 and Safari 16; the partial-support note only covers scrollers with nothing to scroll. Every scroller webui.dev contains overflows (rows, sheets, lists), so it relies on the long-supported behavior.',
    note: 'Before Chrome 144 and Firefox 150, and in Safari, the property has no effect on a scroll container without scrollable overflow. The chain value needs Chrome 150 or Firefox 157.',
    checked: '2026-09-30',
    sources: [
      'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/overscroll-behavior#browser_compatibility',
    ],
  },
}

const mdn = 'https://developer.mozilla.org/en-US/docs/'
const pseudoElements = new Set([
  'after', 'backdrop', 'before', 'checkmark', 'column', 'cue', 'details-content', 'file-selector-button',
  'first-letter', 'first-line', 'grammar-error', 'highlight', 'marker', 'part', 'picker', 'picker-icon',
  'placeholder', 'scroll-button', 'scroll-marker', 'scroll-marker-group', 'selection', 'slotted',
  'spelling-error', 'target-text', 'view-transition', 'view-transition-group', 'view-transition-image-pair',
  'view-transition-new', 'view-transition-old',
])

/** Best-effort MDN page for a browser-compat-data key; undefined when there is no stable mapping. */
function mdnUrl(key) {
  const [area, kind, name, member, ...rest] = key.split('.')
  if (area === 'api' && kind && !member) return `${mdn}Web/API/${kind}${name ? `/${name}` : ''}`
  if (area === 'css' && name && !member) {
    if (kind === 'properties' || kind === 'types') return `${mdn}Web/CSS/${name}`
    if (kind === 'at-rules') return `${mdn}Web/CSS/@${name}`
    if (kind === 'selectors') return `${mdn}Web/CSS/${pseudoElements.has(name) ? '::' : ':'}${name}`
  }
  if (area === 'html' && kind === 'elements' && name && rest.length === 0) {
    return `${mdn}Web/HTML/Reference/Elements/${name}${member ? `#${member}` : ''}`
  }
  if (area === 'html' && kind === 'global_attributes' && name && !member) return `${mdn}Web/HTML/Reference/Global_attributes/${name}`
  return undefined
}

/** The most relevant pages first: keys named after the feature, keys mentioning it, shallower keys. */
function mdnUrls(id, compat = []) {
  const words = id.split('-').filter((word) => word.length > 2)
  const exact = (key) => (key.split('.').at(-1).toLowerCase() === id ? 0 : 1)
  const miss = (key) => words.filter((word) => !key.toLowerCase().includes(word)).length
  const depth = (key) => key.split('.').length
  const ranked = compat.toSorted((a, b) => exact(a) - exact(b) || miss(a) - miss(b) || depth(a) - depth(b))
  return [...new Set(ranked.map(mdnUrl).filter(Boolean))].slice(0, 5)
}

function tierOf(id, status) {
  if (status === 'high') return 'widely'
  if (status === 'low') return 'newly'
  return polyfills[id] ? 'polyfill' : 'limited'
}

function entry(id, data) {
  const override = overrides[id]
  const status = override?.status ?? data.status
  return {
    id,
    name: data.name,
    description: data.description,
    status: status.baseline,
    tier: tierOf(id, status.baseline),
    since: { newly: status.baseline_low_date ?? null, widely: status.baseline_high_date ?? null },
    support: status.support ?? {},
    polyfill: polyfills[id] ?? null,
    editorial: status.baseline === false ? (platformNotes[id]?.tier ?? (polyfills[id] ? null : 'soon')) : platformNotes[id]?.tier === 'avoid' ? 'avoid' : null,
    note: platformNotes[id]?.note ?? null,
    spec: [data.spec].flat().filter(Boolean),
    group: [data.group ?? []].flat(),
    caniuse: [data.caniuse ?? []].flat(),
    mdn: mdnUrls(id, data.compat_features),
    links: {
      webstatus: `https://webstatus.dev/features/${id}`,
      explorer: `https://web-platform-dx.github.io/web-features-explorer/features/${id}/`,
    },
    ...(data.discouraged ? { discouraged: { reason: data.discouraged.reason, alternatives: data.discouraged.alternatives ?? [] } } : {}),
    ...(override ? { override: { reason: override.reason, note: override.note, checked: override.checked, sources: override.sources } } : {}),
  }
}

// An override whose upstream data changed needs a new check against BCD.
const staleOverrides = Object.entries(overrides).flatMap(([id, override]) => {
  const data = features[id]
  if (data?.kind !== 'feature') return [`${id}: no longer a feature in web-features`]
  const upstream = { baseline: data.status.baseline, support: data.status.support ?? {} }
  return isDeepStrictEqual(upstream, override.upstream)
    ? []
    : [`${id}: web-features now reports ${JSON.stringify(upstream)} (was ${JSON.stringify(override.upstream)})`]
})

const output = {}
for (const [id, data] of Object.entries(features)) {
  if (data.kind === 'feature') output[id] = entry(id, data)
}
// Moved ids point at the entry they moved to; split ids are left out (no single target).
for (const [id, data] of Object.entries(features)) {
  if (data.kind === 'moved' && output[data.redirect_target]) output[id] = output[data.redirect_target]
}

// Cross-check the ids element schemas reference.
const manifestFile = join(generatedDir, 'custom-elements.json')
const unknown = []
const referenced = new Set()
if (existsSync(manifestFile)) {
  const manifest = JSON.parse(readFileSync(manifestFile, 'utf8'))
  for (const module of manifest.modules ?? []) {
    for (const declaration of module.declarations ?? []) {
      for (const id of declaration.platform ?? []) {
        referenced.add(id)
        if (!output[id]) unknown.push(`${declaration.tagName}: ${id}`)
        else if (features[id]?.kind === 'moved') console.warn(`features: ${declaration.tagName} uses the moved id "${id}"; use "${features[id].redirect_target}".`)
      }
    }
  }
}

// Compat keys a referenced feature shares with another feature.
const owners = new Map()
for (const [id, data] of Object.entries(features)) {
  for (const key of data.compat_features ?? []) owners.set(key, [...(owners.get(key) ?? []), id])
}
const shared = [...referenced].flatMap((id) =>
  (features[id]?.compat_features ?? []).filter((key) => owners.get(key).length > 1).map((key) => `${id}: ${key} (also ${owners.get(key).filter((other) => other !== id).join(', ')})`),
)
const notedButUnknown = Object.keys(platformNotes).filter((id) => !output[id])

mkdirSync(options.out, { recursive: true })
const file = join(options.out, 'features.json')
writeFileSync(file, JSON.stringify(output))
const counts = Object.groupBy(Object.values(output), (feature) => feature.tier)
console.log(
  `features: ${Object.keys(output).length} ids (${Object.entries(counts).map(([tier, list]) => `${list.length} ${tier}`).join(', ')}) → ${relative(root, file)}`,
)
const applied = Object.keys(overrides).filter((id) => output[id])
if (applied.length) console.log(`features: overrides for ${applied.join(', ')} (web-features vs MDN BCD)`)
if (staleOverrides.length) {
  console.warn(`features: web-features changed under an override; check it against MDN BCD, then update or remove it:\n  ${staleOverrides.join('\n  ')}`)
  if (options.strict) process.exitCode = 1
}
if (shared.length) console.log(`features: ${shared.length} compat key${shared.length === 1 ? '' : 's'} of referenced features also belong to others:\n  ${shared.join('\n  ')}`)
if (notedButUnknown.length) {
  console.warn(`features: tooling/platform/notes.ts has notes for ids web-features doesn't know: ${notedButUnknown.join(', ')}`)
  if (options.strict) process.exitCode = 1
}
if (unknown.length) {
  console.warn(`features: unknown web-features ids in element schemas:\n  ${unknown.join('\n  ')}`)
  if (options.strict) process.exitCode = 1
}
