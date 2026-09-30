// The schema is the single source of truth: prototype accessors, observed attributes, commands,
// states, the Custom Elements Manifest, the types and the docs API tables are all generated
// from this object (docs/contracts/element-api.md §3).
// Import only `defineElement` (and types) from `@ui/core` here: the manifest generator loads
// this file in Node without the element runtime.
import { defineElement, type PropType } from '@ui/core'
import mechanics from './mechanics.css?inline'

export const ScrollArea = defineElement({
  tag: 'scroll-area',
  description:
    'Makes itself the scroll container for your content and reports edge, overflow and direction states, becomes focusable when nothing inside is, keeps chats and logs pinned to the latest content and publishes a --scroll timeline.',
  status: 'experimental',
  props: {
    axis: {
      type: String as PropType<'y' | 'x' | 'both'>,
      default: 'y',
      // Reflects, so `axis` set as a property still drives the mechanics' attribute selectors.
      reflect: true,
      description:
        'Which way the area scrolls: `y` (default), `x`, or `both`. Edge and direction states follow the main axis: vertical for `y` and `both`, horizontal for `x`.',
    },
    stickToBottom: {
      type: Boolean,
      description:
        'Keeps the latest content in view as it arrives, for chats and logs, until the person scrolls back. `:state(detached)` marks that moment and `--jump` returns to the latest.',
    },
    chain: {
      type: Boolean,
      description:
        'Lets scrolling continue to the page at the edges. By default the area contains overscroll on the axes that overflow.',
    },
  },
  events: {
    detachedchange: {
      detail: '{ detached: boolean }',
      description:
        'Stick to bottom: the person scrolled away from the latest content (`detached: true`) or came back to it (`false`).',
    },
  },
  // `--jump` scrolls to the latest content, or to the start with `data-to="start"` on the invoker.
  commands: ['--jump'],
  states: [
    'overflow-x',
    'overflow-y',
    'at-start',
    'at-end',
    'scrolled',
    'scrolling',
    'direction-up',
    'direction-down',
    'direction-left',
    'direction-right',
    'detached',
  ],
  parts: ['sentinel-start', 'sentinel-end'],
  slots: [],
  timelines: ['--scroll'],
  cssVars: [],
  mechanics,
  // Timeline names are tree-scoped: a name declared in a shadow `:host` rule is not visible to
  // light-DOM animations in WebKit, so the timeline is declared by a document-scoped rule.
  documentMechanics: `
    scroll-area { scroll-timeline: --scroll block; }
    scroll-area[axis="x"] { scroll-timeline: --scroll inline; }
  `,
  // The sentinels mark where the content starts and ends; IntersectionObserver watches them.
  // explicit: `el()` reads HTMLElementTagNameMap, which includes this class, so inference would loop
  template: ({ el, slot }): Node[] => [el('div', { part: 'sentinel-start' }), slot(), el('div', { part: 'sentinel-end' })],
  // A named, focusable scroll area is announced as a region (the author's `role` attribute wins).
  role: 'region',
  activate: 'connect',
  component: () => import('./ScrollArea.ce.vue'),
  platform: [
    'autonomous-custom-elements',
    'state',
    'invoker-commands',
    'intersection-observer',
    'resize-observer',
    'scrollend',
    'overflow-anchor',
    'overscroll-behavior',
    'scroll-driven-animations',
    'masks',
    'scrollbar-color',
    'scrollbar-width',
    'scrollbar-gutter',
    'container-scroll-state-queries',
  ],
  // Any content: the area only scrolls it.
  anatomy: [],
})
