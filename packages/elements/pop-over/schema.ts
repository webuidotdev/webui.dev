// The schema is the single source of truth: prototype accessors, observed attributes, states,
// the Custom Elements Manifest, the types and the docs API tables come from it
// (docs/contracts/element-api.md §3). Only `defineElement` comes from @ui/core here: the manifest
// generator loads this file in Node without the element runtime.
import { defineElement, firstInvoker } from '@ui/core'
import documentMechanics from './document-mechanics.css?inline'
import mechanics from './mechanics.css?inline'

const PopOverElement = defineElement({
  tag: 'pop-over',
  description:
    'An anchored popover that grows out of its invoker: click or hover triggers, flip and arrow, a sheet on phones and a morph out of its button.',
  status: 'experimental',
  props: {
    placement: {
      type: String,
      default: 'block-end span-inline-end',
      description: 'Where the popover sits around its anchor: logical `position-area` keywords.',
    },
    offset: { type: String, default: '8px', description: 'Gap between the anchor and the popover, a CSS length.' },
    flip: {
      type: Boolean,
      default: true,
      description: 'Flip to the opposite side when the preferred one overflows. `flip="false"` turns it off.',
    },
    matchWidth: { type: Boolean, default: false, description: 'Make the popover as wide as its anchor.' },
    adaptive: {
      type: String,
      default: '',
      description: 'A media query. While it matches, the popover is presented as a sheet, e.g. `(width < 40rem)`.',
    },
    morph: { type: Boolean, default: false, description: 'Open out of the invoker and close back into it with a view transition.' },
    open: {
      type: Boolean,
      default: false,
      description: 'Whether the popover is showing. Reflects `:popover-open`; setting it shows or hides the popover.',
    },
  },
  events: {
    beforetoggle: {
      cancelable: true,
      description: 'Native. Fires before the popover opens (cancelable) and before it closes. Does not bubble.',
    },
    toggle: { description: 'Native. Fires after the popover opened or closed. Does not bubble.' },
  },
  // Native popover commands only: toggle-popover, show-popover and hide-popover.
  commands: [],
  states: {
    open: 'The popover is showing.',
    starting: 'The first frame of the entrance: style the closed look here, it transitions to the open one.',
    ending: 'Closed, and still rendered in place while the exit animations run.',
    instant: 'This open or close must not animate: keyboard-initiated, a morph, or open at load.',
    sheet: 'Presented as a sheet (`adaptive` matches, or no anchor positioning on a narrow screen).',
    dragging: 'The sheet follows a mouse drag.',
    'side-*': 'The side of the anchor the popover ended up on, after flips: `side-top`, `side-right`, `side-bottom`, `side-left`.',
    'align-*': 'How it lines up with the anchor along that side: `align-start`, `align-center`, `align-end`.',
    'anchor-*': 'Internal: keys the document rule that names the anchor while the popover leaves.',
  },
  parts: ['sheet-backdrop', 'sheet-track'],
  slots: [],
  timelines: { '--pop-over-sheet': 'Sheet progress on the host, from closed (0) to open (1), for effects that follow the drag.' },
  cssVars: ['--transform-origin', '--anchor-width', '--anchor-height', '--available-height'],
  mechanics,
  documentMechanics,
  template: ({ el, slot }) => [el('div', { part: 'sheet-backdrop' }), el('div', { part: 'sheet-track' }), slot()],
  // Mounts on the first hover or focus of an invoker, so the first click is already anchored.
  activate: 'interest',
  component: () => import('./PopOver.ce.vue'),
  platform: [
    'popover',
    'invoker-commands',
    'anchor-positioning',
    'interest-invokers',
    'popover-hint',
    'overlay',
    'transition-behavior',
    'view-transitions',
    'active-view-transition',
    'scroll-snap',
    'scroll-driven-animations',
    'state',
  ],
  anatomy: [
    {
      part: 'panel',
      selector: ':scope > :not([data-part])',
      required: true,
      multiple: false,
      description: 'Your surface: the first element child. Any markup, any styles.',
    },
    {
      part: 'arrow',
      selector: ':scope > [data-part="arrow"]',
      multiple: false,
      description: 'Optional. Points at the anchor; the skin places it from the side and align states.',
    },
  ],
})

type Callbacks = {
  connectedCallback?(): void
  attributeChangedCallback?(name: string, previous: string | null, value: string | null): void
}

// explicit: the runtime base class implements the custom element callbacks; its public type leaves them out
const base = PopOverElement.prototype as unknown as Callbacks
const pending = new WeakSet<Element>()

/**
 * `<pop-over>`: the host is the popover. The class applies `open` to the native popover even
 * before the behavior has loaded: adding it (or `open` at load) shows the popover, anchored to
 * its first invoker; removing it hides the popover. The component reflects native changes back.
 */
export class PopOver extends PopOverElement {
  connectedCallback() {
    if (!this.hasAttribute('popover')) {
      this.setAttribute('popover', 'auto')
      if (import.meta.env?.DEV) console.warn('[pop-over] add the popover attribute (popover, popover="manual" or popover="hint"); it was set to "auto".', this)
    }
    base.connectedCallback?.call(this)
    // Fetches the behavior once per page when the browser is idle, without mounting anything. The
    // element still activates on interest, but the first hover, focus or tap then mounts it within
    // the same task: a quick first click is anchored with the author's placement and can morph,
    // where a replayed command could not (docs/contracts/element-api.md §3.2). A failed fetch is
    // retried by the activation.
    PopOverElement.preload({ idle: true }).catch(() => {})
    if (this.hasAttribute('open')) applyOpen(this)
  }

  attributeChangedCallback(name: string, previous: string | null, value: string | null) {
    base.attributeChangedCallback?.call(this, name, previous, value)
    if (name === 'open' && (previous === null) !== (value === null)) applyOpen(this)
  }
}

/**
 * Shows or hides the popover to match a change of `open`, once the current task is done (the
 * element's listeners are in place by then, and a toggle already under way has landed).
 * Only a change acts: `open` absent at connect never hides a popover opened meanwhile.
 */
function applyOpen(element: PopOver) {
  if (pending.has(element)) return
  pending.add(element)
  queueMicrotask(() => {
    pending.delete(element)
    if (!element.isConnected || element.popover === null) return
    const showing = element.matches(':popover-open')
    if (element.open && !showing) {
      // Invokers later in the document aren't parsed yet: wait for them, so the popover anchors.
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => element.open && applyOpen(element), { once: true })
        return
      }
      try {
        element.showPopover({ source: (firstInvoker(element) as HTMLElement | null) ?? undefined })
      } catch {
        // Not a valid popover right now (for example inside a closed <dialog>); the next change of `open` applies again.
      }
    } else if (!element.open && showing) element.hidePopover()
  })
}
