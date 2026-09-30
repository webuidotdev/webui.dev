// The schema is the single source of truth: prototype accessors, observed attributes, states,
// the Custom Elements Manifest, the types and the docs API tables come from this object
// (docs/contracts/element-api.md §3). Only `defineElement` is imported from `@ui/core`: the
// manifest generator loads this file in Node without the element runtime.
import { defineElement } from '@ui/core'
import mechanics from './mechanics.css?inline'

const Definition = defineElement({
  tag: 'hint-popover',
  description:
    'A tooltip for the buttons and links that point at it with interestfor: it opens on hover, keyboard focus and long-press, and stays anchored to its trigger.',
  status: 'experimental',
  props: {
    placement: {
      type: String,
      default: 'block-start',
      description: 'Where the hint sits around its trigger, as `position-area` keywords. It flips when that side has no room.',
    },
    offset: {
      type: String,
      default: '6px',
      description: 'Gap between the trigger and the hint, a CSS length (a bare number means pixels).',
    },
    delay: {
      type: Number,
      default: 500,
      description: 'Milliseconds the pointer rests on the trigger before the hint opens. Keyboard focus opens it at once, and so does hovering a trigger right after another hint.',
    },
    closeDelay: {
      type: Number,
      default: 150,
      description: 'Milliseconds the hint stays after the pointer leaves the trigger and the hint.',
    },
    open: {
      type: Boolean,
      default: false,
      description: 'Whether the hint is showing. Reflects `:popover-open`; setting it shows or hides the hint.',
    },
  },
  events: {
    beforetoggle: { cancelable: true, description: 'Native popover event, before the hint opens (cancelable) or closes.' },
    toggle: { description: 'Native popover event, after the hint opened or closed.' },
  },
  commands: [],
  // `instant`: opening or closing without motion (keyboard, the delay group, a replaced sibling).
  // `side-*`: the side of the trigger the hint ended up on after flipping, in physical terms.
  states: ['open', 'starting', 'ending', 'instant', 'side-*'],
  parts: [],
  slots: [],
  timelines: [],
  // `--arrow-offset`: where the trigger's center meets the edge that faces it, for [data-part=arrow].
  cssVars: ['--transform-origin', '--arrow-offset'],
  mechanics,
  template: ({ slot }) => [slot()],
  role: 'tooltip',
  // Vue mounts on the first hover, focus or long-press of a trigger, so dormant hints cost nothing.
  activate: 'interest',
  component: () => import('./HintPopover.ce.vue'),
  platform: ['interest-invokers', 'popover-hint', 'popover', 'anchor-positioning', 'starting-style', 'overlay', 'state'],
  anatomy: [
    {
      part: 'arrow',
      selector: ':scope > [data-part=arrow]',
      multiple: false,
      description: 'Optional. An empty element the skin draws as a pointer to the trigger.',
    },
    {
      part: 'shortcut',
      selector: ':scope > [data-part=shortcut]',
      multiple: false,
      description: 'Added by the element when the trigger has aria-keyshortcuts: the shortcut, formatted for the platform, in a <kbd>. Hidden from assistive technology, which announces the trigger\'s aria-keyshortcuts instead.',
    },
  ],
})

/** Custom element callbacks the runtime class implements; lib.dom doesn't declare them on HTMLElement. */
interface Lifecycle {
  connectedCallback(): void
  attributeChangedCallback(name: string, previous: string | null, value: string | null): void
}

// explicit: the base type gains the lifecycle callbacks the runtime class implements
const Base = Definition as unknown as Omit<typeof Definition, 'prototype'> &
  (new () => InstanceType<typeof Definition> & Lifecycle)

/** Hints opened while connecting (`open` in the markup) show without motion on first paint. */
export const openedOnConnect = new WeakSet<Element>()

/** Called when a mounted hint reconnects, so it notices that the move closed its popover. */
export const reconnected = new WeakMap<Element, () => void>()

const INVOKERS = ['interestfor', 'commandfor', 'popovertarget']

/** The buttons and links that point at the hint with `attribute`, in its tree. */
export function triggersOf(hint: Element, attribute = 'interestfor'): Element[] {
  const root = hint.getRootNode()
  if (!hint.id || !(root instanceof Document || root instanceof ShadowRoot)) return []
  return [...root.querySelectorAll(`[${attribute}="${CSS.escape(hint.id)}"]`)]
}

/** The first button or link that points at the hint, the anchor of a hint opened without one. */
export function firstInvoker(hint: Element): HTMLElement | null {
  for (const attribute of INVOKERS) {
    const invoker = triggersOf(hint, attribute).find((node) => node instanceof HTMLElement)
    if (invoker instanceof HTMLElement) return invoker
  }
  return null
}

/**
 * What the element last wrote on each trigger: the hint, the author's own descriptions it kept, and
 * the full list it set. A trigger whose list no longer matches was changed by the author (or once,
 * by the interestfor polyfill).
 */
interface Wiring {
  readonly hint: Element
  readonly authored: readonly Element[]
  readonly written: readonly Element[]
  readonly polyfilled: boolean
}
const wiring = new WeakMap<Element, Wiring>()

const same = (a: readonly Element[], b: readonly Element[]) => a.length === b.length && a.every((node, index) => node === b[index])

/** Lowercase, with runs of white space collapsed: how two labels are compared. */
const normalize = (text: string | null | undefined) => (text ?? '').replace(/\s+/g, ' ').trim().toLowerCase()

/** The hint's own words: its text without the parts (the shortcut, the arrow). */
function hintText(hint: Element) {
  let text = ''
  for (const node of hint.childNodes) {
    if (node instanceof Element && node.hasAttribute('data-part')) continue
    text += node.textContent ?? ''
  }
  return normalize(text)
}

/** Close enough to the trigger's accessible name: aria-labelledby, aria-label, then its text. */
function nameOf(trigger: Element) {
  const root = trigger.getRootNode()
  const ids = trigger.getAttribute('aria-labelledby')?.trim()
  if (ids && (root instanceof Document || root instanceof ShadowRoot)) {
    return normalize(
      ids
        .split(/\s+/)
        .map((id) => root.getElementById(id)?.textContent ?? '')
        .join(' '),
    )
  }
  return normalize(trigger.getAttribute('aria-label') || trigger.textContent)
}

/**
 * Makes the hint a description of `trigger`, after any description the author gave it. Chromium's
 * interest invokers describe a trigger only while their own interest lasts, never for a hint the
 * element opens on keyboard focus, and not at all for a target with a role, so the relation is
 * always explicit; the platform then adds no implicit one, so nothing is announced twice.
 *
 * The author's descriptions are read again on every call: when the list on the trigger is no longer
 * the one written here, the author changed it, and their new list is kept. The one exception is the
 * interestfor polyfill, which overwrites aria-describedby with the hint's id once per trigger.
 *
 * A hint that only repeats the trigger's name (the usual case for icon buttons: aria-label="Bold"
 * and a "Bold" hint) describes nothing, so it is left out rather than read twice. The shortcut
 * stays available through the trigger's own aria-keyshortcuts.
 */
export function describe(trigger: Element, hint: Element) {
  if (!('ariaDescribedByElements' in trigger)) return
  const current = trigger.ariaDescribedByElements ?? []
  const record = wiring.get(trigger)
  const byPolyfill =
    !!record && !record.polyfilled && record.hint === hint && trigger.getAttribute('aria-describedby') === hint.id
  const kept = !!record && record.hint === hint && (same(current, record.written) || byPolyfill)
  const authored = kept ? record.authored : current.filter((node) => node !== hint && node !== record?.hint)
  const text = hintText(hint)
  const redundant = !!text && text === nameOf(trigger)
  const wanted = redundant ? authored : [...authored, hint]
  wiring.set(trigger, { hint, authored, written: wanted, polyfilled: (record?.polyfilled ?? false) || byPolyfill })
  if (same(current, wanted)) return
  trigger.ariaDescribedByElements = wanted.length ? wanted : null
}

/** Takes the hint back out of a trigger that no longer points at it, when nothing else changed its list. */
function release(trigger: Element) {
  const record = wiring.get(trigger)
  if (!record || !('ariaDescribedByElements' in trigger)) return
  wiring.delete(trigger)
  if (!same(trigger.ariaDescribedByElements ?? [], record.written)) return
  trigger.ariaDescribedByElements = record.authored.length ? record.authored : null
}

/** The element an interest invoker points at: the reflected property, or its IDREF in the invoker's tree. */
function interestTargetOf(trigger: Element) {
  const reflected = (trigger as Element & { interestForElement?: Element | null }).interestForElement
  if (reflected !== undefined) return reflected
  const id = trigger.getAttribute('interestfor')
  const root = trigger.getRootNode()
  return id && (root instanceof Document || root instanceof ShadowRoot) ? root.getElementById(id) : null
}

/** Describes a trigger by the hint it points at now, and releases the one it pointed at before. */
function wireTrigger(trigger: Element) {
  if (!trigger.isConnected) return
  const target = interestTargetOf(trigger)
  const hint = target?.localName === 'hint-popover' ? target : null
  if (wiring.get(trigger)?.hint !== hint) release(trigger)
  if (hint) describe(trigger, hint)
}

/**
 * The pointer that last moved over or pressed the page, and when the page last scrolled. A tap
 * leaves the tapped trigger in :hover, and a tap never shows a hint; a scroll moves triggers under
 * a pointer that stays still, which isn't hover either. A hint that wakes up after either must not
 * read it as hover. One set of passive listeners per document, added when the first hint connects.
 */
export const pointer = { type: '', x: Number.NaN, y: Number.NaN, scrolledAt: -Infinity }
let trackingPointer = false

function trackPointer() {
  if (trackingPointer) return
  trackingPointer = true
  const record = (event: PointerEvent) => {
    pointer.type = event.pointerType
    pointer.x = event.clientX
    pointer.y = event.clientY
  }
  const options = { capture: true, passive: true }
  document.addEventListener('pointerover', record, options)
  document.addEventListener('pointerdown', record, options)
  window.addEventListener('scroll', () => (pointer.scrolledAt = performance.now()), options)
}

/**
 * Descriptions are wired once the page is idle, before any interaction: for every trigger of a hint
 * that connects, and for triggers added (or pointed elsewhere) later, such as a row a framework
 * renders after the hint.
 */
const unwired = new Set<Element>()
const pendingTriggers = new Set<Element>()
let idleQueued = false

function whenIdle(run: (deadline?: IdleDeadline) => void) {
  if (typeof requestIdleCallback === 'function') requestIdleCallback(run, { timeout: 1000 })
  else setTimeout(run, 50)
}

function wireQueued(deadline?: IdleDeadline) {
  idleQueued = false
  const outOfTime = () => !!deadline && !deadline.didTimeout && deadline.timeRemaining() <= 0
  for (const next of unwired) {
    unwired.delete(next)
    if (next.isConnected) for (const trigger of triggersOf(next)) describe(trigger, next)
    if (outOfTime()) break
  }
  for (const trigger of pendingTriggers) {
    if (outOfTime()) break
    pendingTriggers.delete(trigger)
    wireTrigger(trigger)
  }
  if (unwired.size || pendingTriggers.size) queueWiring()
}

function queueWiring() {
  if (idleQueued) return
  idleQueued = true
  whenIdle(wireQueued)
}

function wireWhenIdle(hint: Element) {
  unwired.add(hint)
  queueWiring()
}

/** One observer per tree that holds hints: it notices triggers added, or pointed at a hint, later. */
const watchedTrees = new WeakSet<Node>()

function watchTriggers(root: Node) {
  if (watchedTrees.has(root) || !(root instanceof Document || root instanceof ShadowRoot)) return
  watchedTrees.add(root)
  new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === 'attributes') {
        if (!(record.target instanceof Element)) continue
        if (record.attributeName === 'interestfor') {
          pendingTriggers.add(record.target)
          continue
        }
        // The author changed a wired trigger's description: take it in now, before the
        // interestfor polyfill (which overwrites it on the first interaction) can hide it.
        const wired = wiring.get(record.target)
        if (wired && record.target.isConnected && interestTargetOf(record.target) === wired.hint) {
          describe(record.target, wired.hint)
        }
        continue
      }
      for (const node of record.addedNodes) {
        if (!(node instanceof Element)) continue
        if (node.hasAttribute('interestfor')) pendingTriggers.add(node)
        for (const trigger of node.querySelectorAll('[interestfor]')) pendingTriggers.add(trigger)
      }
    }
    if (pendingTriggers.size) queueWiring()
  }).observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['interestfor', 'aria-describedby'] })
}

export class HintPopover extends Base {
  override connectedCallback() {
    super.connectedCallback()
    trackPointer()
    reconnected.get(this)?.()
    // `hint` where the engine has it; elsewhere the value's invalid-value default is the manual
    // state, so the element behaves as popover="manual" and closes sibling hints itself.
    if (!this.hasAttribute('popover')) this.setAttribute('popover', 'hint')
    if (this.open) syncOpen(this, true)
    wireWhenIdle(this)
    watchTriggers(this.getRootNode())
  }

  override attributeChangedCallback(name: string, previous: string | null, value: string | null) {
    super.attributeChangedCallback(name, previous, value)
    // While upgrading, connectedCallback runs next and handles `open` itself.
    if (name === 'open' && this.isConnected && this.hasAttribute('popover')) syncOpen(this, false)
  }
}

/** Shows or hides the popover to match `open`. A canceled `beforetoggle` resets `open`. */
function syncOpen(hint: HintPopover, connecting: boolean) {
  const shown = hint.matches(':popover-open')
  if (hint.open === shown) return
  try {
    if (hint.open) {
      // The component reads (and forgets) the flag when it prepares the opening.
      if (connecting) openedOnConnect.add(hint)
      const source = firstInvoker(hint)
      hint.showPopover(source ? { source } : undefined)
    } else {
      hint.hidePopover()
    }
  } catch {
    // Not a popover any more (the author removed the attribute), or mid-toggle.
  }
  if (!hint.open || hint.matches(':popover-open')) return
  openedOnConnect.delete(hint)
  // After the property write that led here has finished, or it would store `open` again.
  queueMicrotask(() => {
    if (hint.open && !hint.matches(':popover-open')) hint.open = false
  })
}
