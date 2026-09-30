// The schema is the single source of truth: prototype accessors, observed attributes,
// commands, states, the Custom Elements Manifest, the types and the docs API tables
// are all generated from this object (docs/contracts/element-api.md §3).
// Import only `defineElement` (and types) from `@ui/core` here: the manifest generator
// loads this file in Node without the element runtime.
import { defineElement, type PropType } from '@ui/core'
import mechanics from './mechanics.css?inline'

/** How a view came in, and how it leaves again. */
export type ViewDirection = 'push' | 'pop'

export interface ViewChangeDetail {
  /** The view now shown: its `data-view`. */
  view: string
  /** The view shown before. */
  previous: string
  direction: ViewDirection
}

/** `history`: absent or `none` keeps the stack in memory; `state` (or empty) adds entries; `hash` also writes `#view`. */
export type ViewStackHistory = 'none' | '' | 'state' | 'hash'

// Document-scoped mechanics (@layer ui.mechanics, adopted once per root). View-transition names
// are tree-scoped, so they must be set in the scope of the views they name, not from ::slotted().
// A hidden view stays hidden whatever display the author gives views: layered !important beats
// unlayered author rules. While a transition runs, the view on screen carries the shared name
// `view-stack-view`: the old view in the old snapshot, the new one in the new snapshot. A
// document transition's pseudo-elements never take pointer events, so the page stays live. (An
// element-scoped transition covers only the stack; a press on it skips the transition.) The zoom's
// morph pair gets the view-transition-class `view-stack-morph` from webui.dev/transitions (with
// its temporary name), so the skin can style the morph without matching every named element.
const documentMechanics = /* css */ `
view-stack > [data-view][hidden] {
  display: none !important;
}
view-stack:is(:state(pushing), :state(popping)) > [data-view]:not([hidden]) {
  view-transition-name: view-stack-view;
}
:root:active-view-transition-type(view-stack)::view-transition {
  pointer-events: none;
}
`

export const ViewStack = defineElement({
  tag: 'view-stack',
  description:
    'A navigation stack for author-owned views: --push and --back commands, slide or zoom transitions, an edge swipe to go back on touch, focus that follows the navigation, collapsing large titles and optional history entries.',
  status: 'experimental',
  props: {
    view: {
      type: String,
      default: '',
      description:
        'The data-view of the view on screen. The attribute picks the first view; the property follows every change. Setting it to a view already in the stack goes back to it; any other view is pushed. Property writes fire no viewchange.',
    },
    stack: {
      type: Array as PropType<readonly string[]>,
      default: () => [],
      description:
        'The data-view names from the first view to the one on screen (a frozen copy). Set it to jump to a path, for example a deep link, without a transition or an event.',
    },
    history: {
      type: String as PropType<ViewStackHistory>,
      default: 'none',
      description:
        'Adds a history entry for every push, so the browser back and forward buttons (and the back gesture) pop and push views. Empty or "state": the URL stays as it is. "hash": the URL also gets #<view>, and a page loaded with that hash opens the view. Needs an id. The edge swipe is off, because the browser gesture already goes back.',
    },
    swipeBack: {
      type: Boolean,
      default: true,
      description:
        'Dragging a finger or a pen from the inline-start edge (a 20px zone, inset from the screen edge) reveals the previous view; letting go past half the width, or with a flick, goes back. swipe-back="false" turns it off. Off while history is on.',
    },
  },
  events: {
    viewchange: {
      detail: '{ view: string, previous: string, direction: "push" | "pop" }',
      cancelable: false,
      description:
        'Another view is on screen, after a command, a method, a swipe or a history traversal. Fires once the new view is shown, before its transition plays. Not fired for writes to view or stack.',
    },
  },
  methods: {
    push: {
      params: '(view: string)',
      returns: 'Promise<void>',
      description: 'Shows the view on top of the stack, like --push. Resolves when the transition has finished.',
    },
    back: {
      returns: 'Promise<void>',
      description: 'Goes back one view, like --back. Resolves when the transition has finished.',
    },
    reset: {
      returns: 'Promise<void>',
      description: 'Goes back to the first view, like --reset. Resolves when the transition has finished.',
    },
  },
  commands: ['--push', '--back', '--reset'],
  states: ['pushing', 'popping', 'swiping', 'can-go-back', 'collapsed', 'zoom'],
  parts: ['scrim'],
  slots: [],
  timelines: [],
  cssVars: [],
  mechanics,
  documentMechanics,
  template: ({ el, slot }): Node[] => [slot(), el('div', { part: 'scrim', 'aria-hidden': 'true' })],
  activate: 'connect',
  component: () => import('./ViewStack.ce.vue'),
  platform: [
    'autonomous-custom-elements',
    'invoker-commands',
    'state',
    'view-transitions',
    'active-view-transition',
    'view-transitions-element-scoped',
    'navigation',
    'web-animations',
    'pointer-events',
    'touch-action',
    'intersection-observer',
  ],
  anatomy: [
    {
      part: 'view',
      selector: ':scope > [data-view]',
      required: true,
      multiple: true,
      description:
        'The views: element children with a data-view name, usually <section>s. One is shown and the others are hidden. A view gets aria-labelledby pointing at its first heading when it has no name.',
    },
    {
      part: 'header',
      selector: ':scope > [data-view] [data-part="header"]',
      multiple: true,
      description: 'Optional bar at the top of a view, with its back button and small title.',
    },
    {
      part: 'title',
      selector: ':scope > [data-view] [data-part="title"]',
      multiple: true,
      description: 'Optional small title in the header. With a large title in the view, it appears once the large title scrolls under the header; mark it aria-hidden="true" then.',
    },
    {
      part: 'large-title',
      selector: ':scope > [data-view] [data-part="large-title"]',
      multiple: true,
      description: 'Optional large heading at the top of a view. When it scrolls under the header the host gets :state(collapsed).',
    },
  ],
})
