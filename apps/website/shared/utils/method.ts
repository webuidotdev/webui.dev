// The method's typed data for the site: which rules choose an entity, what to use instead, what
// is planned. One source with docs/method and `pnpm method:check` (tooling/method).
import { situation } from '../../../../tooling/method/dimensions'
import { jobs } from '../../../../tooling/method/jobs/index'
import type { Condition, EntityRef, Job, RoadmapItem, Rule } from '../../../../tooling/method/types'
import { roadmap as items } from '../../../../tooling/roadmap'

export type { EntityRef, Job, RoadmapItem, Rule } from '../../../../tooling/method/types'

export const methodJobs: readonly Job[] = jobs
export const roadmap: readonly RoadmapItem[] = items as readonly RoadmapItem[]

const sameRef = (a: EntityRef, b: { kind: string; id: string }) => a.kind === b.kind && a.id === b.id

/** Where an entity's page lives, or undefined when it has none. */
export function hrefOf(ref: EntityRef) {
  switch (ref.kind) {
    case 'element':
      return `/elements/${ref.id}`
    case 'pattern':
      return `/patterns/${ref.id}`
    case 'css':
      return ref.id.startsWith('layout-') ? '/design-system/layouts' : `/design-system/components#${ref.id}`
    case 'planned':
      return `/roadmap#${ref.id}`
    case 'platform':
      return `https://webstatus.dev/features/${ref.id}`
    default:
      return undefined
  }
}

/** How an entity reads in a sentence: `<copy-button>`, "list component", "Clipboard module". */
export function labelOf(ref: EntityRef) {
  switch (ref.kind) {
    case 'element':
      return `<${ref.id}>`
    case 'css':
      return ref.id.startsWith('layout-') ? `${ref.id.slice(7)} layout` : `${ref.id.replaceAll('-', ' ')} component`
    case 'pattern':
      return `${ref.id.replaceAll('-', ' ')} pattern`
    case 'controller':
      return `${ref.id} controller`
    case 'module':
      return `webui.dev/${ref.id}`
    case 'planned':
      return roadmap.find((item) => item.id === ref.id)?.title ?? ref.id
    default:
      return ref.id
  }
}

/** The situation a rule applies to, in words: "Content: Images or video · How many items?: Many". */
export function describeCondition(job: Job, when: Condition) {
  const dimensions = [...job.dimensions, ...situation]
  return Object.entries(when).map(([key, value]) => {
    const dimension = dimensions.find((entry) => entry.id === key)
    const values = [value].flat().map((id) => dimension?.values.find((entry) => entry.id === id)?.label ?? id)
    return { question: dimension?.question ?? key, answer: values.join(' or ') }
  })
}

export interface Guidance {
  /** Rules that choose the entity, with their job. */
  use: { job: Job; rule: Rule }[]
  /** Rules that say not to use it, and what they choose instead. */
  avoid: { job: Job; rule: Rule; because: string }[]
  /** The other entities chosen by the same rules. */
  alternatives: EntityRef[]
  /** Planned items those rules point to. */
  planned: EntityRef[]
}

/** Everything the method says about one entity. */
export function guidanceFor(entity: { kind: string; id: string }): Guidance {
  const use: Guidance['use'] = []
  const avoid: Guidance['avoid'] = []
  for (const job of methodJobs) {
    for (const rule of job.rules) {
      if (rule.choose.some((ref) => sameRef(ref, entity))) use.push({ job, rule })
      for (const entry of rule.avoid ?? []) if (sameRef(entry.entity, entity)) avoid.push({ job, rule, because: entry.because })
    }
  }
  const others = use.flatMap(({ rule }) => rule.choose).concat(avoid.flatMap(({ rule }) => rule.choose))
  const seen = new Set<string>()
  const unique = others.filter((ref) => {
    const key = `${ref.kind}:${ref.id}`
    if (sameRef(ref, entity) || seen.has(key)) return false
    seen.add(key)
    return true
  })
  return {
    use,
    avoid,
    alternatives: unique.filter((ref) => ref.kind !== 'planned' && ref.kind !== 'platform'),
    planned: unique.filter((ref) => ref.kind === 'planned'),
  }
}
