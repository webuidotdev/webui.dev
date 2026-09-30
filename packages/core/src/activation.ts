// Shared schedulers for lazy activation. Dormant elements register a wake callback; each scheduler is
// one listener or observer for all elements, so 1,000 dormant elements cost almost nothing.
import type { ActivationPolicy } from './types'

export type Wake = () => void

/** Whether an event received before mount wakes an element with this policy. */
export function wakes(policy: ActivationPolicy, type: string) {
  if (type === 'command' || type === 'beforetoggle') return true
  return type === 'interest' && policy === 'interest'
}

/* ------------------------------------------------------------------- idle */

interface Deadline {
  readonly didTimeout: boolean
  timeRemaining(): number
}

const idleQueue = new Set<Wake>()
let idleScheduled = false

function requestIdle(callback: (deadline: Deadline) => void) {
  if (typeof requestIdleCallback === 'function') {
    requestIdleCallback(callback, { timeout: 200 })
    return
  }
  // No requestIdleCallback (WebKit): run after the current work with a 10 ms budget per slice.
  setTimeout(() => {
    const end = performance.now() + 10
    callback({ didTimeout: false, timeRemaining: () => Math.max(0, end - performance.now()) })
  }, 1)
}

function flushIdle(deadline: Deadline) {
  idleScheduled = false
  for (const wake of idleQueue) {
    idleQueue.delete(wake)
    wake()
    if (!deadline.didTimeout && deadline.timeRemaining() <= 0) break
  }
  if (idleQueue.size) scheduleIdle()
}

function scheduleIdle() {
  if (idleScheduled) return
  idleScheduled = true
  requestIdle(flushIdle)
}

export function whenIdle(wake: Wake) {
  idleQueue.add(wake)
  scheduleIdle()
}

export function cancelIdle(wake: Wake) {
  idleQueue.delete(wake)
}

/* ---------------------------------------------------------------- visible */

const visibleTargets = new Map<Element, Wake>()
let visibleObserver: IntersectionObserver | undefined
let visibleFocus = false

// Focus inside a dormant element wakes it even far from the viewport (a script focus with
// `preventScroll`, or a skip link): the element must handle the focus it holds.
function seekFocus(event: Event) {
  for (const node of event.composedPath()) {
    if (node instanceof Element) visibleTargets.get(node)?.()
  }
}

export function whenVisible(element: Element, wake: Wake) {
  if (!visibleFocus && typeof document !== 'undefined') {
    visibleFocus = true
    document.addEventListener('focusin', seekFocus, { capture: true, passive: true })
  }
  visibleObserver ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        const target = visibleTargets.get(entry.target)
        cancelVisible(entry.target)
        target?.()
      }
    },
    { rootMargin: '200px' },
  )
  visibleTargets.set(element, wake)
  visibleObserver.observe(element)
}

export function cancelVisible(element: Element) {
  if (visibleTargets.delete(element)) visibleObserver?.unobserve(element)
}

/* --------------------------------------------------------------- interest */

const interestTargets = new Map<Element, Wake>()
let interestListening = false
const INVOKER = '[commandfor],[interestfor],[popovertarget]'
const INTEREST_EVENTS = ['pointerover', 'pointerdown', 'focusin'] as const

type Invoker = Element & {
  commandForElement?: Element | null
  interestForElement?: Element | null
  popoverTargetElement?: Element | null
}

function byId(invoker: Element, attribute: string) {
  const id = invoker.getAttribute(attribute)
  if (!id) return null
  const root = invoker.getRootNode() as Document | ShadowRoot
  return typeof root.getElementById === 'function' ? root.getElementById(id) : null
}

function wakeTarget(target: Element | null | undefined) {
  if (target) interestTargets.get(target)?.()
}

// Pointer or focus over a dormant element, or over an invoker that targets one, wakes it. A press
// counts too: a pointer already resting on an invoker at load sends no pointerover, and the press
// comes 50 ms or more before its click.
function seekInterest(event: Event) {
  const path = event.composedPath()
  for (const node of path) {
    if (node instanceof Element) interestTargets.get(node)?.()
  }
  const origin = path[0]
  const invoker = origin instanceof Element ? (origin.closest(INVOKER) as Invoker | null) : null
  if (!invoker) return
  wakeTarget(invoker.commandForElement ?? byId(invoker, 'commandfor'))
  wakeTarget(invoker.interestForElement ?? byId(invoker, 'interestfor'))
  wakeTarget(invoker.popoverTargetElement ?? byId(invoker, 'popovertarget'))
}

export function whenInterested(element: Element, wake: Wake) {
  interestTargets.set(element, wake)
  if (interestListening) return
  interestListening = true
  for (const type of INTEREST_EVENTS) document.addEventListener(type, seekInterest, { capture: true, passive: true })
}

export function cancelInterest(element: Element) {
  if (!interestTargets.delete(element) || interestTargets.size || !interestListening) return
  interestListening = false
  for (const type of INTEREST_EVENTS) document.removeEventListener(type, seekInterest, { capture: true })
}
