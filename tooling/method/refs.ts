// Short constructors for entity references, so the rule files read like the tables in docs/method/.
import type { ControllerId, CssId, ElementId, ModuleId, PatternId, RoadmapId } from './generated/ids.ts'
import type { EntityRef } from './types.ts'

export const platform = (id: string): EntityRef => ({ kind: 'platform', id })
export const element = (id: ElementId): EntityRef => ({ kind: 'element', id })
export const controller = (id: ControllerId): EntityRef => ({ kind: 'controller', id })
export const module = (id: ModuleId): EntityRef => ({ kind: 'module', id })
export const css = (id: CssId): EntityRef => ({ kind: 'css', id })
export const pattern = (id: PatternId): EntityRef => ({ kind: 'pattern', id })
export const planned = (id: RoadmapId): EntityRef => ({ kind: 'planned', id })

/** `element:pop-over`: the key entities are compared and listed by. */
export const keyOf = (ref: EntityRef) => `${ref.kind}:${ref.id}`
