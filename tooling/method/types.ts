// The decision data behind docs/method/: the situation, the ten jobs and the rules that pick an
// entity for a job. `docs/contracts/architecture.md` is the contract; check.ts enforces it.
import type { ControllerId, CssId, ElementId, ModuleId, PatternId, RoadmapId } from './generated/ids.ts'

export type JobId =
  | 'present'
  | 'ask'
  | 'offer'
  | 'orient'
  | 'focus'
  | 'inform'
  | 'manipulate'
  | 'reveal'
  | 'wait'
  | 'permit'

export type Role =
  | 'trigger'
  | 'surface'
  | 'content'
  | 'collection'
  | 'value'
  | 'state'
  | 'transition'
  | 'feedback'
  | 'location'
  | 'arbiter'

/** The surface ladder, lightest first (docs/method/surfaces.md). */
export type Rung = 'flow' | 'inline' | 'floating' | 'anchored' | 'panel' | 'sheet' | 'modal' | 'route' | 'system'

/**
 * Something a rule can choose. Shipped entities are named by kind; anything not built yet is
 * `planned` and named by its roadmap id, so shipping it turns every reference into a type error
 * until the data says what it became.
 */
export type EntityRef =
  | { kind: 'platform'; id: string } // a web-features id, checked against tooling/generated/features.json
  | { kind: 'element'; id: ElementId }
  | { kind: 'controller'; id: ControllerId }
  | { kind: 'module'; id: ModuleId }
  | { kind: 'css'; id: CssId }
  | { kind: 'pattern'; id: PatternId }
  | { kind: 'planned'; id: RoadmapId }

/** Every key is a dimension id (the job's or the situation's); a list matches any of its values. */
export type Condition = Readonly<Record<string, string | readonly string[]>>

export interface Dimension {
  id: string
  question: string
  values: readonly { id: string; label: string }[]
}

export interface Rule {
  /** `<job>.<slug>`, unique across all jobs. */
  id: string
  when: Condition
  /** Ordered, platform first. */
  choose: readonly EntityRef[]
  surface?: Rung
  because: string
  /** Refinements: the first whose condition also matches replaces `choose`. */
  unless?: readonly { when: Condition; choose: readonly EntityRef[]; because: string }[]
  /** Anti-patterns: shown as "Not when" on the avoided entity's page. */
  avoid?: readonly { entity: EntityRef; because: string }[]
}

export interface Job {
  id: JobId
  question: string
  dimensions: readonly Dimension[]
  /** First match wins, so put specific rules before general ones. */
  rules: readonly Rule[]
}

export type RoadmapStatus = 'v1' | 'next' | 'later' | 'watching'

export interface RoadmapItem {
  id: string
  title: string
  summary: string
  /** `v1`: planned for the first release and not built yet; `watching`: waiting for the platform. */
  status: RoadmapStatus
  area: 'thinking' | 'library' | 'css' | 'patterns' | 'site' | 'apps' | 'tooling' | 'business' | 'platform'
  level?: 'L0' | 'L1' | 'L2' | 'L3' | 'L4' | 'L5'
  job?: JobId
  /** What it will be when it ships, when it is an entity. */
  kind?: 'element' | 'capability' | 'controller' | 'module' | 'css' | 'pattern' | 'recipe' | 'starter'
  /** What to use today. Required when a rule chooses this item. */
  fallback?: readonly EntityRef[]
  /** web-features ids it builds on or waits for. */
  platform?: readonly string[]
  /** For platform work with no web-features id yet: the proposal or explainer. */
  link?: string
}
