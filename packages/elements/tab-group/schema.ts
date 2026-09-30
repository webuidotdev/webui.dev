// The schema is the single source of truth: prototype accessors, observed attributes,
// commands, states, the Custom Elements Manifest, the types and the docs API tables
// are all generated from this object (docs/contracts/element-api.md §3).
// Import only `defineElement` (and types) from `@ui/core` here: the manifest generator
// loads this file in Node without the element runtime.
import { defineElement, type PropType } from '@ui/core'
import mechanics from './mechanics.css?inline'

// Document-scoped mechanics (@layer ui.mechanics, adopted once per root). The panels are light
// DOM grandchildren in swipe mode, beyond the reach of ::slotted(), and view-transition names
// must be set in the scope of the panels they name. Hidden until-found panels keep their box, so
// their block spacing is zeroed with !important: a panel's own padding or margin (usually unlayered
// author CSS) must never leave a gap where a hidden panel sits. While the pager moves, only the
// visible page's neighbors render: a swipe (scroll-snap-stop: always) reaches no further, and a
// far programmatic page change jumps next to its page first.
const documentMechanics = /* css */ `
tab-group:not(:state(swipe)) > [role="tabpanel"][hidden="until-found"],
tab-group:not(:state(swipe)) > [data-part="panels"] > [role="tabpanel"][hidden="until-found"] {
  margin-block: 0 !important;
  padding-block: 0 !important;
  border-block-width: 0 !important;
  box-shadow: none !important;
}
tab-group:state(swipe) > [data-part="panels"] {
  display: flex;
  align-items: start;
  overflow: auto hidden;
  overscroll-behavior-x: contain;
  scroll-snap-type: x mandatory;
  scrollbar-width: none;
}
tab-group:state(swipe) > [data-part="panels"]::-webkit-scrollbar {
  display: none;
}
tab-group:state(swipe) > [data-part="panels"] > * {
  flex: 0 0 100%;
  min-inline-size: 0;
  scroll-snap-align: start;
  scroll-snap-stop: always;
}
tab-group:state(swiping) > [data-part="panels"] > :not([hidden]) + [hidden="until-found"],
tab-group:state(swiping) > [data-part="panels"] > [hidden="until-found"]:has(+ :not([hidden])) {
  content-visibility: visible;
  contain: size;
}
tab-group:state(swipe) > [data-part="panels"] > [role="tabpanel"][aria-hidden="true"] {
  contain: size;
}
tab-group:state(swipe):not(:state(swiping)) > [data-part="panels"] > [role="tabpanel"][aria-hidden="true"] {
  visibility: hidden;
}
tab-group:state(transitioning) > [role="tabpanel"]:not([hidden]),
tab-group:state(transitioning) > [data-part="panels"] > [role="tabpanel"]:not([hidden]) {
  view-transition-name: tab-panel;
}
tab-group::view-transition {
  pointer-events: none;
}
:root:active-view-transition-type(tab-group)::view-transition {
  pointer-events: none;
}
`

export const TabGroup = defineElement({
  tag: 'tab-group',
  description:
    'Turns a tab list and its panels into APG tabs: roles and ids filled in, arrow keys, automatic or manual activation, find-in-page panels, hash sync, directional view transitions and a swipeable pager on touch.',
  status: 'experimental',
  props: {
    value: {
      type: String,
      default: '',
      description:
        "The selected tab: its data-value, or its index from 0 when it has none. The attribute sets the tab selected first; the property follows every change. Without either, the tab marked aria-selected=\"true\" (or the first enabled one) is selected.",
    },
    activation: {
      type: String as PropType<'auto' | 'manual'>,
      default: 'auto',
      description: 'auto selects a tab as soon as arrow keys focus it; manual moves focus only, and Enter or Space selects.',
    },
    orientation: {
      type: String as PropType<'horizontal' | 'vertical'>,
      default: 'horizontal',
      description: 'vertical switches the arrow keys to ↑ and ↓, sets aria-orientation on the tab list and the vertical state.',
    },
    swipe: {
      type: String,
      default: 'none',
      description:
        'Turns the [data-part=panels] container into a horizontal scroll-snap pager whose page follows the selected tab. Empty or "touch": on coarse pointers only. "always": everywhere. Any other value is a media query. Absent or "none": off.',
    },
    sync: {
      type: String as PropType<'' | 'hash'>,
      default: '',
      description:
        'hash keeps location.hash in step with the selected tab (its data-value, else its panel id) without scrolling or adding history entries, and selects the tab the hash names on load and on hashchange.',
    },
    instant: {
      type: Boolean,
      default: false,
      description:
        'instant switches panels without a transition. They also switch instantly under reduced motion, for keyboard-initiated changes and when --duration-tab is 0ms. (Not named `animate`, which would shadow Element.animate().)',
    },
  },
  events: {
    change: {
      detail: '{ value: string, previous: string }',
      cancelable: false,
      description:
        'A person selected another tab: pointer, keyboard, swipe, a command, find-in-page or a hash change. Not fired when the value property or attribute changes. Bubbles like the native change event, so check event.target when panels hold form fields.',
    },
  },
  commands: ['--next', '--prev', '--go'],
  states: ['swipe', 'swiping', 'vertical', 'transitioning'],
  parts: [],
  slots: [],
  timelines: [],
  cssVars: [],
  mechanics,
  documentMechanics,
  template: ({ slot }) => [slot()],
  activate: 'connect',
  component: () => import('./TabGroup.ce.vue'),
  platform: [
    'autonomous-custom-elements',
    'hidden-until-found',
    'view-transitions',
    'active-view-transition',
    'view-transitions-element-scoped',
    'anchor-positioning',
    'scroll-snap',
    'scrollend',
    'invoker-commands',
    'state',
  ],
  anatomy: [
    {
      part: 'tablist',
      selector: '[role="tablist"], [data-part="tablist"]',
      required: true,
      multiple: false,
      description: 'The tab list: role="tablist" (or data-part="tablist", which gets the role). It can sit inside a header of its own.',
    },
    {
      part: 'tab',
      selector: '[role="tab"], [data-part="tablist"] > button, [role="tablist"] > button',
      required: true,
      multiple: true,
      description:
        'Tabs: role="tab" elements inside the tab list, or its <button> children, which get the role. data-value names a tab; aria-selected, tabindex, an id and aria-controls are managed.',
    },
    {
      part: 'panels',
      selector: ':scope > [data-part="panels"]',
      multiple: false,
      description: 'Optional container of the panels. Required for swipe, where it becomes the pager.',
    },
    {
      part: 'panel',
      selector: ':scope > [role="tabpanel"], :scope > [data-part="panels"] > *',
      required: true,
      multiple: true,
      description:
        'Panels, in the order of their tabs: the element children after the tab list (only the role="tabpanel" ones when some have the role). They get the role, an id, aria-labelledby and hidden="until-found" while inactive.',
    },
  ],
})
