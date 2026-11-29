// The schema is the single source of truth: prototype accessors, observed attributes,
// commands, states, the Custom Elements Manifest, the types and the docs API tables
// are all generated from this object (docs/contracts/element-api.md §3).
// Import only `defineElement` (and types) from `@ui/core` here: the manifest generator
// loads this file in Node without the element runtime.
import { defineElement, type PropType } from '@ui/core'
import mechanics from './mechanics.css?inline'

/** The edge a sheet slides in from. `start` and `end` follow the writing direction. */
export type SheetSide = 'bottom' | 'top' | 'start' | 'end'

/** `detail` of the `detentchange` event. */
export interface DetentChangeDetail {
  /** The detent's name: `content`, `medium`, `large`, or the length as written in `detents`. */
  detent: string
  /** Its position in the `detents` list. */
  index: number
}

// The container becomes a transparent, full-viewport layer. `!important` only on the geometry the
// gesture needs. The base styles' modal and popover transitions would move or blur the whole
// layer: reset here. The scrim is the container's own ::backdrop: the container publishes the
// sheet's travel as --sheet-progress (0 closed, 1 at the end of the travel), its ::backdrop
// inherits it, and the skin (or your CSS) writes `opacity: var(--sheet-progress)` there.
// ::backdrop can't follow a named scroll timeline itself in WebKit and Firefox (DESIGN.md), but a
// custom property animated on the container reaches it. The property doesn't inherit, so the
// sheet's content doesn't restyle every frame; only ::backdrop takes it, explicitly. The behavior
// registers it from script (`CSS.registerProperty`): an `@property` here didn't take in WebKit.
// The host publishes two timelines: the container scopes --sheet-container to itself, so each
// sheet's progress follows its own sheet, and --sheet stays visible in the document scope, so
// skins can bind the page to it.
const documentMechanics = `
@keyframes sheet-view-progress {
  from { --sheet-progress: 0; }
  to { --sheet-progress: 1; }
}
:where(dialog, [popover]):has(> sheet-view) {
  position: fixed;
  inset: 0 !important;
  inline-size: 100% !important;
  block-size: 100dvh !important;
  max-inline-size: none !important;
  max-block-size: none !important;
  margin: 0 !important;
  padding: 0 !important;
  border: 0 !important;
  background: transparent !important;
  overflow: hidden !important;
  opacity: 1;
  transform: none;
  translate: none;
  scale: none;
  rotate: none;
  filter: none;
  backdrop-filter: none;
  transition: none;
  timeline-scope: --sheet-container;
  animation: sheet-view-progress linear both;
  animation-timeline: --sheet-container;
}
:where(dialog, [popover]):has(> sheet-view:is(:state(side-top), :state(side-start))) {
  animation-direction: reverse;
}
:where(dialog, [popover]):has(> sheet-view)::backdrop {
  --sheet-progress: inherit;
}
:where([popover="manual" i], dialog:not(:modal)):has(> sheet-view) {
  pointer-events: none;
}
:where(sheet-view:state(open)) {
  scroll-timeline: --sheet block, --sheet-container block;
}
:where(sheet-view:state(open):is(:state(side-start), :state(side-end))) {
  scroll-timeline: --sheet inline, --sheet-container inline;
}
`

export const SheetView = defineElement({
  tag: 'sheet-view',
  description:
    'Turns its parent <dialog> or [popover] into a sheet that rests on detents and follows the finger, the mouse, the wheel and the keyboard.',
  status: 'experimental',
  props: {
    side: {
      type: String as PropType<SheetSide>,
      default: 'bottom',
      description: 'The edge the sheet slides in from: `bottom`, `top`, `start` or `end`.',
    },
    detents: {
      type: String,
      default: 'medium large',
      description:
        'Where the sheet can rest: `content`, `medium`, `large`, or lengths and percentages of the viewport (`40svh 90%`). The first one is where it opens.',
    },
    detent: {
      type: String,
      default: '',
      reflect: true,
      description:
        'The detent to open at, by name or index. While the sheet is open it names the detent it rests on; it goes back to the opening detent when the sheet closes.',
    },
    morph: {
      type: Boolean,
      description: 'Open out of the invoker with a view transition.',
    },
    dismissible: {
      type: Boolean,
      default: true,
      description: 'Swiping past the lowest detent closes the container. `dismissible="false"` keeps it open.',
    },
  },
  events: {
    detentchange: {
      detail: '{ detent: string, index: number }',
      cancelable: false,
      description: 'The sheet came to rest on another detent after a gesture, a command or the handle. Setting `detent` does not fire it.',
    },
  },
  commands: ['--detent', '--expand', '--collapse'],
  states: ['open', 'ending', 'dragging', 'snapped', 'covered', 'instant', 'side-*'],
  parts: ['track'],
  timelines: ['--sheet'],
  cssVars: ['--detent-height', '--keyboard-inset', '--nested-count', '--sheet-progress'],
  mechanics,
  documentMechanics,
  // The shield (an unpainted layer that keeps the wheel and touch over the dimmed page from moving
  // anything), then the track (one snap marker per detent plus the closed one), then the panel.
  // explicit: el() resolves through HTMLElementTagNameMap, which names this class: annotating breaks the cycle
  template: ({ el, slot }): Node[] => [el('div', { 'data-shield': '' }), el('div', { part: 'track' }), slot()],
  // The component listens to the container from the start: its commands, toggles and close requests.
  activate: 'connect',
  component: () => import('./behavior'),
  platform: [
    'dialog',
    'popover',
    'invoker-commands',
    'requestclose',
    'dialog-closedby',
    'scroll-snap',
    'scrollend',
    'scroll-snap-events',
    'scroll-driven-animations',
    'view-transitions',
    'virtual-keyboard',
  ],
  anatomy: [
    {
      part: 'panel',
      selector: ':scope > *',
      required: true,
      multiple: false,
      description: 'Your panel: the one element child, with any markup.',
    },
    {
      part: 'handle',
      selector: ':scope > * [data-part="handle"]',
      description: 'Optional button that steps through the detents: the keyboard and switch alternative to dragging.',
    },
  ],
})
