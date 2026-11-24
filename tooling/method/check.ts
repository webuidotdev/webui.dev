// Validates the decision data and the roadmap (docs/contracts/architecture.md §9). Run with
// `pnpm method:check`, after `pnpm method --check` has confirmed the generated ids are current.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { root } from '../scripts/lib/elements.mjs'
import { roadmap } from '../roadmap.ts'
import { discoverIds } from './build.ts'
import { pending } from './coverage.ts'
import { situation } from './dimensions.ts'
import { internal } from './entities.ts'
import { jobs } from './jobs/index.ts'
import { keyOf } from './refs.ts'
import type { Condition, Dimension, EntityRef, RoadmapItem } from './types.ts'

const features: Record<string, unknown> = JSON.parse(readFileSync(join(root, 'tooling/generated/features.json'), 'utf8'))
const ids = discoverIds()
const items = new Map<string, RoadmapItem>(roadmap.map((item) => [item.id, item]))
const errors: string[] = []
const fail = (where: string, message: string) => errors.push(`${where}: ${message}`)

const known: Record<EntityRef['kind'], readonly string[]> = {
  platform: Object.keys(features),
  element: ids.element,
  controller: ids.controller,
  module: ids.module,
  css: ids.css,
  pattern: ids.pattern,
  planned: ids.planned,
}

function resolve(where: string, ref: EntityRef, { shipped = false } = {}) {
  if (!known[ref.kind].includes(ref.id)) return fail(where, `${keyOf(ref)} doesn't exist`)
  if (shipped && ref.kind === 'planned') fail(where, `${keyOf(ref)} isn't built yet; a fallback must be something that ships today`)
}

function validateCondition(where: string, when: Condition, dimensions: readonly Dimension[]) {
  for (const [key, value] of Object.entries(when)) {
    const dimension = dimensions.find((entry) => entry.id === key)
    if (!dimension) {
      fail(where, `unknown dimension "${key}"`)
      continue
    }
    for (const option of typeof value === 'string' ? [value] : value) {
      if (!dimension.values.some((entry) => entry.id === option)) fail(where, `"${option}" isn't a value of "${key}"`)
    }
  }
}

// ── Jobs and rules ───────────────────────────────────────────────────────────────────────────
const chosen = new Set<string>()
const ruleIds = new Set<string>()
for (const job of jobs) {
  const dimensions = [...situation, ...job.dimensions]
  const seen = new Set<string>()
  for (const dimension of dimensions) {
    if (seen.has(dimension.id)) fail(`jobs/${job.id}`, `dimension "${dimension.id}" is defined twice (or shadows the situation)`)
    seen.add(dimension.id)
  }
  if (!job.rules.length) fail(`jobs/${job.id}`, 'has no rules')
  for (const rule of job.rules) {
    const where = `jobs/${job.id} ${rule.id}`
    if (!rule.id.startsWith(`${job.id}.`)) fail(where, `rule ids start with "${job.id}."`)
    if (ruleIds.has(rule.id)) fail(where, 'duplicate rule id')
    ruleIds.add(rule.id)
    validateCondition(where, rule.when, dimensions)
    const choices = [...rule.choose, ...(rule.unless ?? []).flatMap((refinement) => refinement.choose)]
    for (const refinement of rule.unless ?? []) validateCondition(`${where} (unless)`, refinement.when, dimensions)
    for (const ref of choices) {
      resolve(where, ref)
      chosen.add(keyOf(ref))
      if (ref.kind !== 'planned') continue
      const item = items.get(ref.id)
      if (item && !item.fallback?.length) fail(where, `planned:${ref.id} is recommended, so its roadmap item needs a fallback to use today`)
    }
    for (const entry of rule.avoid ?? []) resolve(`${where} (avoid)`, entry.entity)
  }
}

// ── Roadmap ──────────────────────────────────────────────────────────────────────────────────
const roadmapIds = new Set<string>()
for (const item of roadmap as readonly RoadmapItem[]) {
  const where = `roadmap ${item.id}`
  if (roadmapIds.has(item.id)) fail(where, 'duplicate id')
  roadmapIds.add(item.id)
  for (const id of item.platform ?? []) if (!(id in features)) fail(where, `unknown web-features id "${id}"`)
  for (const ref of item.fallback ?? []) resolve(`${where} (fallback)`, ref, { shipped: true })
  if (item.status === 'watching' && !item.platform?.length && !item.link) fail(where, 'a watching item names its web-features id or links to the proposal')
}

// ── Coverage: every shipped entity is chosen by a rule, or waits in coverage.ts ─────────────────
const shipped = [
  ...ids.element.map((id) => `element:${id}`),
  ...ids.pattern.map((id) => `pattern:${id}`),
  ...ids.css.map((id) => `css:${id}`),
  ...ids.controller.filter((id) => !(internal.controller as string[]).includes(id)).map((id) => `controller:${id}`),
  ...ids.module.filter((id) => !(internal.module as string[]).includes(id)).map((id) => `module:${id}`),
]
const waiting = new Set<string>(pending)
const uncovered = shipped.filter((key) => !chosen.has(key) && !waiting.has(key))
for (const key of pending) {
  if (!shipped.includes(key)) fail('coverage.ts', `${key} isn't a shipped entity; remove it`)
  else if (chosen.has(key)) fail('coverage.ts', `${key} is chosen by a rule now; remove it from the list`)
}
if (uncovered.length) {
  fail('coverage', `no rule chooses these entities. Add a rule, or list them in tooling/method/coverage.ts:\n  ${uncovered.map((key) => `'${key}',`).join('\n  ')}`)
}

if (errors.length) {
  console.error(`The method data has ${errors.length} problem${errors.length === 1 ? '' : 's'}:\n\n${errors.map((error) => `- ${error}`).join('\n')}`)
  process.exit(1)
}
console.log(`method data ok: ${jobs.length} jobs, ${ruleIds.size} rules, ${roadmap.length} roadmap items; ${shipped.length - waiting.size}/${shipped.length} shipped entities covered, ${waiting.size} waiting`)
