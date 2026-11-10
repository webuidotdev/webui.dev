import { stackingOrder } from './layers'

/** `polite` waits for a pause in speech; `assertive` interrupts, for urgent messages only. */
export type Politeness = 'polite' | 'assertive'

export interface LiveRegionOptions {
  document?: Document
  /**
   * How a burst (messages within the write delay of each other) is spoken. Default: only its last
   * message. `true` joins them, in order, into one announcement (separated by a space); a string
   * is the separator.
   */
  join?: boolean | string
}

/** A burst waiting to be spoken, per document and politeness, and the promises it settles. */
interface Queue {
  messages: string[]
  done: (() => void)[]
  timer: number
}

interface Regions {
  root: HTMLElement
  polite: HTMLElement
  assertive: HTMLElement
}

const perDocument = new WeakMap<Document, Regions>()
const queues = new WeakMap<Document, Record<Politeness, Queue>>()

function queueFor(doc: Document, politeness: Politeness) {
  let pair = queues.get(doc)
  if (!pair) {
    const empty = (): Queue => ({ messages: [], done: [], timer: 0 })
    queues.set(doc, (pair = { polite: empty(), assertive: empty() }))
  }
  return pair[politeness]
}

type Notifying = Element & { ariaNotify(message: string, options?: { priority?: 'normal' | 'high' }): void }
/** `ariaNotify()` speaks without a live region in the DOM (newly available, 2026-09). */
const canNotify = () => typeof Element !== 'undefined' && 'ariaNotify' in Element.prototype
/** Time between clearing a region and writing the message, so a repeated message is spoken again. */
const WRITE_DELAY = 100
/** A region that just moved needs longer before assistive technology notices changes in it. */
const MOVED_DELAY = 300
/** Messages are removed again, so reading the page later does not find stale announcements. */
const CLEAR_AFTER = 7000

/**
 * Announces messages to screen readers: with `ariaNotify()` where the browser has it, else
 * through one stable pair of live regions per document.
 *
 * - `ariaNotify()` is called on the focused element, or on the topmost modal dialog when nothing
 *   inside the page holds focus, so the notice never comes from inert content. `assertive` maps to
 *   the `high` priority.
 * - The regions are created on first use (not on first message, which assistive technology could miss),
 *   start empty, and stay: a visually hidden `role="status"` region and a separate `role="alert"` one.
 * - `announce` clears the region, then writes the message shortly after, so repeating a message is
 *   spoken again; a burst of messages speaks only the last one.
 * - Content outside a modal dialog is inert and never announced, so while a modal `<dialog>` is
 *   open, the regions move into the topmost one, wherever focus is (they are nodes the controller
 *   owns), and back out afterwards. A region that just moved waits longer before it speaks.
 * - `announce` returns a promise that settles once the message is written (or dropped by a later
 *   burst, or `clear()`), so callers can line their own batching up with the region; `delay()` says
 *   how long a message announced now waits.
 */
export function useLiveRegion(options: LiveRegionOptions = {}) {
  const doc = options.document ?? (typeof document === 'undefined' ? undefined : document)
  if (doc?.body && !canNotify()) regionsFor(doc)
  const separator = options.join === true ? ' ' : typeof options.join === 'string' ? options.join : null

  const announce = (message: string, politeness: Politeness = 'polite') =>
    new Promise<void>((resolve) => {
      if (!doc?.body) return resolve()
      const notify = canNotify()
      const regions = notify ? undefined : regionsFor(doc)
      const moved = regions ? place(regions, doc) : false
      const region = regions && (politeness === 'assertive' ? regions.assertive : regions.polite)
      const queue = queueFor(doc, politeness)
      // Only this caller's mode decides how its message joins the burst.
      if (separator === null) queue.messages = [message]
      else queue.messages.push(message)
      queue.done.push(resolve)
      if (region) region.textContent = ''
      window.clearTimeout(queue.timer)
      queue.timer = window.setTimeout(
        () => {
          const text = queue.messages.join(separator ?? ' ')
          const done = queue.done
          queue.messages = []
          queue.done = []
          if (region) {
            region.textContent = text
            queue.timer = window.setTimeout(() => (region.textContent = ''), CLEAR_AFTER)
          } else {
            const focused = doc.activeElement
            const source = (focused && focused !== doc.body ? focused : hostOf(doc)) as Notifying
            source.ariaNotify(text, { priority: politeness === 'assertive' ? 'high' : 'normal' })
          }
          for (const fn of done) fn()
        },
        moved ? MOVED_DELAY : WRITE_DELAY,
      )
    })

  const clear = () => {
    const pair = doc && queues.get(doc)
    const regions = doc && perDocument.get(doc)
    for (const politeness of ['polite', 'assertive'] as const) {
      const queue = pair?.[politeness]
      if (queue) {
        window.clearTimeout(queue.timer)
        for (const fn of queue.done) fn()
        queue.messages = []
        queue.done = []
      }
      if (regions) regions[politeness].textContent = ''
    }
  }

  /** Milliseconds until a message announced now is written: longer when the region has to move into or out of a modal. */
  const delay = () => {
    if (!doc?.body) return 0
    if (canNotify()) return WRITE_DELAY
    const regions = regionsFor(doc)
    return regions.root.parentNode === hostOf(doc) && regions.root.isConnected ? WRITE_DELAY : MOVED_DELAY
  }

  return { announce, clear, delay }
}

function regionsFor(doc: Document) {
  let regions = perDocument.get(doc)
  if (regions) return regions
  const root = doc.createElement('div')
  // Visually hidden but still in the accessibility tree. CSSOM writes on a node we own, so CSP-safe.
  Object.assign(root.style, {
    position: 'absolute',
    width: '1px',
    height: '1px',
    margin: '-1px',
    padding: '0',
    border: '0',
    overflow: 'hidden',
    clipPath: 'inset(50%)',
    whiteSpace: 'nowrap',
  })
  const polite = doc.createElement('div')
  polite.setAttribute('role', 'status')
  polite.setAttribute('aria-live', 'polite')
  polite.setAttribute('aria-atomic', 'true')
  // `alert` implies assertive and atomic; adding aria-live="assertive" makes some readers speak twice.
  const assertive = doc.createElement('div')
  assertive.setAttribute('role', 'alert')
  root.append(polite, assertive)
  doc.body.append(root)
  regions = { root, polite, assertive }
  perDocument.set(doc, regions)
  return regions
}

/**
 * Where the regions can be heard: the topmost open modal dialog (everything outside it is inert),
 * else the body. The top layer's opening order decides between several; when it isn't known, the
 * one holding focus, then the last in document order.
 */
function hostOf(doc: Document): Element {
  const modals = [...doc.querySelectorAll('dialog')].filter((dialog) => {
    try {
      return dialog.matches(':modal')
    } catch {
      return false
    }
  })
  if (!modals.length) return doc.body
  const focused = doc.activeElement?.closest('dialog') ?? null
  let top = modals.at(-1)!
  let best = stackingOrder(top)
  for (const dialog of modals) {
    const rank = stackingOrder(dialog)
    if (rank > best || (rank === best && dialog === focused)) {
      best = rank
      top = dialog
    }
  }
  return top
}

/** Keeps the regions where they can be heard. Returns whether they moved. */
function place(regions: Regions, doc: Document) {
  const parent = hostOf(doc)
  if (regions.root.parentNode === parent && regions.root.isConnected) return false
  parent.append(regions.root)
  return true
}
