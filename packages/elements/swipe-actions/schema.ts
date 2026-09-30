// The schema is the single source of truth: prototype accessors, observed attributes,
// commands, states, the Custom Elements Manifest, the types and the docs API tables
// are all generated from this object (docs/contracts/element-api.md §3).
// Import only `defineElement` (and types) from `@ui/core` here: the manifest generator
// loads this file in Node without the element runtime.
import { defineElement, type PropType } from '@ui/core'
import mechanics from './mechanics.css?inline'

export type SwipeSide = 'leading' | 'trailing'

// Timeline names are tree-scoped: declared in the shadow :host rule, WebKit never resolves them
// for light-DOM `animation-timeline`, so the name is declared in the document scope instead.
const documentMechanics = 'swipe-actions { scroll-timeline: --swipe x; }'

export const SwipeActions = defineElement({
  tag: 'swipe-actions',
  description:
    'Turns a list row into a native scroll-snap swipe: leading and trailing action buttons, a full swipe that runs the primary action, one open row per group, and keyboard access to every action.',
  status: 'experimental',
  props: {
    name: {
      type: String,
      default: '',
      reflect: true,
      description: 'Rows that share a name form a group, like `<details name>`: opening one closes the others.',
    },
    open: {
      type: String as PropType<'' | SwipeSide>,
      default: '',
      reflect: true,
      description:
        'The side that is open: `leading`, `trailing`, or empty when the row is closed. Setting it moves the row; swiping, focus and commands update it. The attribute is removed when the row closes.',
    },
    fullSwipe: {
      type: Boolean,
      default: true,
      description:
        'Swiping a side all the way runs its `data-primary` action. `full-swipe="false"` stops the row at its actions.',
    },
  },
  events: {
    action: {
      detail: "{ action: string, reason: 'click' | 'full-swipe', side: 'leading' | 'trailing', button: HTMLElement }",
      cancelable: true,
      description:
        'An action button was clicked, or a full swipe ran the primary action. `action` is the button\'s `data-action`. Afterwards the row closes; call `preventDefault()` to keep it where it is, for example while you remove the row.',
    },
    openchange: {
      detail: "{ side: '' | 'leading' | 'trailing' }",
      cancelable: false,
      description: 'The row came to rest with another side open, or closed, whatever moved it. Never fires mid-swipe.',
    },
  },
  commands: ['--open', '--close'],
  states: ['open-leading', 'open-trailing', 'swiping', 'dragging', 'moving', 'armed'],
  parts: ['spacer-leading', 'spacer-trailing'],
  slots: ['leading', 'trailing'],
  timelines: ['--swipe'],
  cssVars: ['--leading-size', '--trailing-size'],
  mechanics,
  documentMechanics,
  // The order is mechanical: leading actions, the content, trailing actions, each side flanked by
  // the room a full swipe travels through. Until behavior mounts, the leading side and the spacers
  // stay out of the row, so it shows the content from the first paint.
  // explicit: el() resolves through HTMLElementTagNameMap, which names this class: annotating breaks the cycle
  template: ({ el, slot }): Node[] => [
    el('div', { part: 'spacer-leading', hidden: true }),
    slot('leading'),
    slot(),
    slot('trailing'),
    el('div', { part: 'spacer-trailing', hidden: true }),
  ],
  // Long lists hold hundreds of rows: behavior mounts 200px before a row scrolls into view.
  // Commands and property writes sent earlier are kept and applied on mount.
  activate: 'visible',
  component: () => import('./SwipeActions.ce.vue'),
  platform: [
    'scroll-snap',
    'scrollend',
    'overscroll-behavior',
    'scrollbar-width',
    'scroll-driven-animations',
    'invoker-commands',
  ],
  anatomy: [
    {
      part: 'content',
      selector: ':scope > :not([slot])',
      required: true,
      multiple: false,
      description: 'The row itself: one element, often a link. It fills the row and covers the actions until you swipe.',
    },
    {
      part: 'leading',
      selector: ':scope > [slot="leading"]',
      multiple: false,
      description: 'Actions revealed by swiping toward the end (right, in left-to-right text): a container of buttons with `data-action`.',
    },
    {
      part: 'trailing',
      selector: ':scope > [slot="trailing"]',
      multiple: false,
      description: 'Actions revealed by swiping toward the start (left, in left-to-right text).',
    },
    {
      part: 'primary',
      selector: ':scope > [slot] > [data-primary]',
      description:
        'The action a full swipe runs, one per side. Put it at the outer edge: last in the trailing actions, first in the leading ones.',
    },
    {
      part: 'menu-button',
      selector: ':scope > :not([slot]) [data-part="menu-button"]',
      description: 'Optional button inside the content that opens a menu with the same actions, the single-pointer alternative to swiping.',
    },
  ],
})
