// Template: copy this folder with `pnpm new:element <tag>` (or by hand and replace every
// Template: `example-element`, `ExampleElement` and `Example element`). The build, the manifest,
// Template: the autoloader, the playground and the website skip folders starting with `_`.
//
// The schema is the single source of truth: prototype accessors, observed attributes,
// commands, states, the Custom Elements Manifest, the types and the docs API tables
// are all generated from this object (docs/contracts/element-api.md §3).
// Import only `defineElement` (and types) from `@ui/core` here: the manifest generator
// loads this file in Node without the element runtime.
import { defineElement } from '@ui/core'
import mechanics from './mechanics.css?inline'

export const ExampleElement = defineElement({
  tag: 'example-element',
  // One sentence, written for the docs: what the element adds to native HTML.
  description: 'Shows and hides a panel from a native button, like <details> with author-owned markup.',
  status: 'experimental',
  props: {
    // Boolean props reflect by default, like <details open>.
    open: { type: Boolean, default: false },
  },
  events: {
    // Native names keep native semantics: non-bubbling ToggleEvents, and `beforetoggle` is
    // cancelable only when opening. Custom names are lowercase with no separators, bubble,
    // and describe their `detail` type, e.g.
    // `detentchange: { detail: '{ detent: string, index: number }', cancelable: false }`.
    beforetoggle: { cancelable: true },
    toggle: { cancelable: false },
  },
  // Custom verbs start with `--`; arguments come from `data-*` on `event.source`. Commands, states
  // and timelines take plain names (`['--toggle']`) or `{ name: description }` records; the
  // descriptions reach the manifest and the docs API tables.
  commands: { '--toggle': 'Shows the panel, or hides it when it is showing.' },
  // Host states, styled with `example-element:state(open)`. No attribute mirroring.
  states: { open: 'The panel is showing.' },
  // `part` names exist only on shadow mechanics nodes created by `template`.
  parts: [],
  // Named slots besides the default slot.
  slots: [],
  // Named timelines (continuous values) and discrete CSS variables published on :host.
  timelines: [],
  cssVars: [],
  mechanics,
  // Static shadow template: DOM APIs only. Add mechanics nodes with
  // `el('div', { part: 'track' })`; the default slot keeps author content in light DOM. No return
  // type annotation is needed: `el()` returns a plain HTMLElement.
  template: ({ slot }) => [slot()],
  // When Vue mounts: 'connect' | 'idle' | 'visible' | 'interest' | 'open'. A lazy element can
  // warm its chunk from its class with `ExampleElement.preload({ idle: true })`.
  activate: 'connect',
  component: () => import('./ExampleElement.ce.vue'),
  // web-features ids, rendered as tier badges on the docs page.
  platform: ['autonomous-custom-elements', 'invoker-commands', 'state'],
  // Author anatomy, checked in development builds.
  anatomy: [
    { part: 'trigger', selector: ':scope > button', required: true },
    { part: 'panel', selector: ':scope > [data-part=panel]', required: true },
  ],
})
