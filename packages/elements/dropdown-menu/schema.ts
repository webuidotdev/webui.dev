// The schema is the single source of truth: prototype accessors, observed attributes, states,
// the Custom Elements Manifest, the types and the docs API tables come from it
// (docs/contracts/element-api.md §3). Only `defineElement` comes from @ui/core here: the manifest
// generator loads this file in Node without the element runtime.
import { defineElement, menus, trackModality } from '@ui/core'
import mechanics from './mechanics.css?inline'

const DropdownMenuElement = defineElement({
  tag: 'dropdown-menu',
  description:
    'A menu of actions on a native popover: arrow keys, typeahead, checkable items, submenus with a safe hover path, and focus that returns to its button.',
  status: 'experimental',
  props: {
    placement: {
      type: String,
      default: '',
      description:
        'Where the menu sits around the element that opened it: logical `position-area` keywords. Empty means `block-end span-inline-end`, and `inline-end span-block-end` for a submenu.',
    },
    offset: {
      type: String,
      default: '',
      description: 'Gap between the menu and the element that opened it, a CSS length. Empty means `6px`, and `2px` for a submenu.',
    },
    morph: {
      type: Boolean,
      default: false,
      description: 'Grow out of the button that opens it and shrink back into it, with a view transition. Pointer opens only.',
    },
  },
  events: {
    select: {
      detail: '{ item: HTMLElement, value: string, checked?: boolean }',
      cancelable: true,
      description:
        'An item was activated. `value` is the item\'s `value` attribute, else its label; `checked` is the new state of a checkbox or radio item. Cancel it to keep the menu open and the item unchanged. Then every level closes, unless `data-keep-open` is on the item or an ancestor inside the menu.',
    },
    beforetoggle: { cancelable: true, description: 'Native. Fires before the menu opens (cancelable) and before it closes. Does not bubble.' },
    toggle: { description: 'Native. Fires after the menu opened or closed. Does not bubble.' },
  },
  // Native popover commands only: toggle-popover, show-popover and hide-popover.
  commands: [],
  states: {
    open: 'The menu is showing.',
    starting: 'The first frame of the entrance: style the closed look here, it transitions to the open one.',
    ending: 'Closed, and still rendered in place while the exit animations run.',
    instant: 'This open or close must not animate: keyboard-initiated, a morph, or open before the behavior loaded.',
    submenu: 'Opened from an item of another menu.',
    'side-*': 'The side of its opener the menu ended up on, after flips: `side-top`, `side-right`, `side-bottom`, `side-left`.',
    'align-*': 'How it lines up with its opener along that side: `align-start`, `align-center`, `align-end`.',
    'anchor-*': 'Internal: keys the document rule that names the anchor while the menu leaves.',
  },
  parts: [],
  slots: [],
  timelines: [],
  cssVars: ['--transform-origin', '--anchor-width', '--available-height'],
  mechanics,
  role: 'menu',
  // The attribute too: axe-core and attribute-based tools don't see the ElementInternals role.
  roleAttribute: true,
  // Mounts on the first hover or focus of a button (or item) that opens it, so the first open is
  // anchored and the keyboard map is ready.
  activate: 'interest',
  component: () => import('./DropdownMenu.ce.vue'),
  platform: ['popover', 'invoker-commands', 'anchor-positioning', 'overlay', 'transition-behavior', 'view-transitions', 'state'],
  anatomy: [
    {
      part: 'item',
      selector: ':scope > :is(button, [role^="menuitem"]), :scope > [role="group"] > :is(button, [role^="menuitem"])',
      required: true,
      multiple: true,
      description: 'A `<button>` (it gets `role="menuitem"`), or an element with `role="menuitem"`, `menuitemcheckbox` or `menuitemradio`.',
    },
    {
      part: 'group',
      selector: ':scope > [role="group"]',
      multiple: true,
      description: 'Optional. Items that belong together, such as exclusive radio items. Named by `aria-label`, or by its first child that isn\'t an item.',
    },
    {
      part: 'separator',
      selector: ':scope > hr',
      multiple: true,
      description: 'Optional. A line between groups of items.',
    },
  ],
})

type Callbacks = { connectedCallback?(): void }

// explicit: the runtime base class implements the custom element callbacks; its public type leaves them out
const base = DropdownMenuElement.prototype as unknown as Callbacks

/** `<dropdown-menu>`: the host is the menu and the popover. */
export class DropdownMenu extends DropdownMenuElement {
  connectedCallback() {
    menus.add(this)
    // Listen for the input modality from the start: a keyboard open before the behavior has
    // loaded must still land on the first item and skip the animation.
    trackModality()
    if (!this.hasAttribute('popover')) {
      this.setAttribute('popover', 'auto')
      if (import.meta.env?.DEV) console.warn('[dropdown-menu] add the popover attribute; it was set to "auto".', this)
    }
    base.connectedCallback?.call(this)
    // Fetches the behavior once per page when the browser is idle, without mounting anything: the
    // first hover or focus of its button then mounts it within the same task, so a quick first
    // ArrowDown or click already has the keyboard map and the anchoring (element-api §3.2).
    DropdownMenuElement.preload({ idle: true }).catch(() => {})
  }
}
