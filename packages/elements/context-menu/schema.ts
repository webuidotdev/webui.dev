// The schema is the single source of truth: prototype accessors, observed attributes, states,
// the Custom Elements Manifest, the types and the docs API tables come from it
// (docs/contracts/element-api.md §3). Only `defineElement` comes from @ui/core here: the manifest
// generator loads this file in Node without the element runtime.
// The menu model lives in @ui/core and is shared with <dropdown-menu>, so a dropdown menu opened
// from an item here is a submenu of this one.
import { defineElement, menus, trackModality, type PropType } from '@ui/core'
import { unwatchRegion, watchRegion } from './triggers'
import mechanics from './mechanics.css?inline'

const ContextMenuElement = defineElement({
  tag: 'context-menu',
  description:
    'A menu of actions for a region, opened by a right-click at the pointer, by Shift+F10 or the Menu key, or by a touch long-press that lifts a preview of the pressed item.',
  status: 'experimental',
  props: {
    htmlFor: {
      type: String,
      default: '',
      attribute: 'for',
      // Reflects, as `label.htmlFor` does: the triggers find the region through the attribute.
      reflect: true,
      description:
        'The id of the region the menu serves, like `<label for>`. Without the attribute, the menu serves its parent element.',
    },
    target: {
      type: Object as PropType<Element | null>,
      description:
        'The item the menu acts on while it is open: the closest `[data-context-item]` under the pointer or focus, inside the region. A region that marks none falls back to the closest `li`, `tr`, `[role=row]`, `[role=option]`, `[role=gridcell]` or `[role=treeitem]`. `null` when there is none. Set it before calling `showPopover()` yourself.',
    },
  },
  events: {
    select: {
      detail: '{ item: HTMLElement, value: string, target: Element | null, checked?: boolean }',
      cancelable: true,
      description:
        'An item was activated. `target` is the item the menu acts on, `value` the item\'s `value` attribute (else its label), and `checked` the new state of a checkbox or radio item. Cancel it to keep the menu open and the item unchanged; otherwise the menu closes, unless `data-keep-open` is on the item or an ancestor inside the menu.',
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
    instant: 'This open or close must not animate: keyboard-initiated, or moved by a second right-click.',
    pointer: 'Placed at the pointer (a right-click): its corner sits on `--pointer-x` and `--pointer-y`.',
    preview: 'Opened by a touch long-press, next to a lifted preview of the pressed item.',
    pressing: 'A finger rests on the region: the skin can hint at the long press to come.',
    'side-*': 'The side of the point, anchor or preview the menu ended up on: `side-top`, `side-right`, `side-bottom`, `side-left`.',
    'align-*': 'How it lines up along that side: `align-start`, `align-center`, `align-end`.',
    'anchor-*': 'Internal: keys the document rule that names the anchor while the menu leaves.',
  },
  parts: [],
  slots: [],
  timelines: [],
  cssVars: [
    '--transform-origin',
    '--available-height',
    '--pointer-x',
    '--pointer-y',
    '--preview-top',
    '--preview-left',
    '--preview-width',
    '--preview-height',
    '--preview-x',
    '--preview-y',
    '--preview-fit',
    '--preview-radius',
  ],
  mechanics,
  role: 'menu',
  // The attribute too: axe-core and attribute-based tools don't see the ElementInternals role.
  roleAttribute: true,
  // Mounts on the first open: the triggers live in the class, so a region with a hundred rows
  // and a menu each costs nothing until one opens. The behavior chunk is fetched on idle.
  activate: 'open',
  component: () => import('./ContextMenu.ce.vue'),
  platform: ['popover', 'anchor-positioning', 'invoker-commands', 'toggleevent-source', 'overlay', 'transition-behavior', 'backdrop-filter', 'state', 'has'],
  anatomy: [
    {
      part: 'preview',
      selector: ':scope > [data-part="preview"]',
      multiple: false,
      description:
        'Optional. On a touch long-press, the element fills it with a copy of the pressed item and shows it lifted above the dimmed page, with the menu next to it.',
    },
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

type Callbacks = {
  connectedCallback?(): void
  disconnectedCallback?(): void
}

// explicit: the runtime base class implements the custom element callbacks; its public type leaves them out
const base = ContextMenuElement.prototype as unknown as Callbacks

/**
 * `<context-menu>`: the host is the menu and the popover; its region opens it. The triggers set
 * `:state(pressing)` through `internalsOf()` before the behavior has loaded.
 */
export class ContextMenu extends ContextMenuElement {
  connectedCallback() {
    menus.add(this)
    // The input modality decides whether an open animates and where focus lands.
    trackModality()
    if (!this.hasAttribute('popover')) {
      this.setAttribute('popover', 'auto')
      if (import.meta.env?.DEV) console.warn('[context-menu] add the popover attribute; it was set to "auto".', this)
    }
    base.connectedCallback?.call(this)
    watchRegion(this)
    // Fetches the behavior once per page when the browser is idle, without mounting anything, so
    // the first right-click already finds it loaded and the menu shows in the same frame.
    ContextMenuElement.preload({ idle: true }).catch(() => {})
  }

  disconnectedCallback() {
    base.disconnectedCallback?.call(this)
    // A move (remove and insert in the same task) keeps listening, as the runtime keeps its state.
    queueMicrotask(() => {
      if (!this.isConnected) unwatchRegion(this)
    })
  }
}
