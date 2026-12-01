// Entities that are building blocks of other entities, not something people choose for a job.
// They are exempt from the "chosen by at least one rule" check (docs/contracts/architecture.md §9).
import type { ControllerId, ModuleId } from './generated/ids.ts'

export const internal = {
  controller: [
    // what hotkeys and tools check before they activate a control
    'activatable',
    'authored',
    'document-rules',
    // the controller protocol itself (ControllerHost, ScopeController): what authors build on
    'host',
    'hotkeys-format',
    'invokers',
    'menu',
    'menu-registry',
    'popover-host',
    'scroll-claims',
    'scroll-scrub',
    'scroll-support',
    'stop-scroll',
  ] satisfies ControllerId[],
  // morph-fallback: the FLIP behind transitions in engines without view transitions
  module: ['polyfills', 'morph-fallback'] satisfies ModuleId[],
}
