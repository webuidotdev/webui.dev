// Scroll lock for the page behind an open layer. The CSS lock (an overscroll-contained ::backdrop,
// DESIGN.md) covers engines that honor overscroll-behavior on a container that doesn't scroll;
// Safari doesn't, so wheel and touch over the backdrop scroll the page there. This lock stops
// those wheel and touch moves, except inside the layer where something can still scroll that way.
// It never sets overflow on the root: no scrollbar jump, no lost position, sticky keeps working.
import { getCurrentScope, onScopeDispose, toValue, watch, type MaybeRefOrGetter } from '../reactivity'

/** The layers that hold a lock; scrolling inside any of them stays possible. */
const holders = new Set<() => Element | null | undefined>()
let listeners: AbortController | undefined
let touchY = 0
let touchX = 0

const OVERFLOW = /auto|scroll|overlay/

/** Whether something between `from` and `root` can still scroll by (dx, dy). */
function scrollsWithin(from: Element, root: Element, dx: number, dy: number) {
  for (let el: Element | null = from; el; el = el === root ? null : el.parentElement) {
    const style = getComputedStyle(el)
    if (dy && OVERFLOW.test(style.overflowY) && el.scrollHeight > el.clientHeight) {
      if (dy > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0) return true
    }
    if (dx && OVERFLOW.test(style.overflowX) && el.scrollWidth > el.clientWidth) {
      const left = Math.abs(el.scrollLeft)
      if (dx > 0 ? left + el.clientWidth < el.scrollWidth - 1 : left > 0) return true
    }
  }
  return false
}

function allowed(target: EventTarget | null, dx: number, dy: number) {
  if (!(target instanceof Element)) return false
  for (const holder of holders) {
    const root = holder()
    if (root?.contains(target) && scrollsWithin(target, root, dx, dy)) return true
  }
  return false
}

function listen() {
  if (listeners) return
  listeners = new AbortController()
  const { signal } = listeners
  document.addEventListener(
    'wheel',
    (event) => {
      if (event.ctrlKey) return // pinch zoom on trackpads
      if (!allowed(event.target, event.deltaX, event.deltaY)) event.preventDefault()
    },
    { passive: false, signal },
  )
  document.addEventListener(
    'touchstart',
    (event) => {
      const touch = event.touches[0]
      if (!touch) return
      touchX = touch.clientX
      touchY = touch.clientY
    },
    { passive: true, signal },
  )
  document.addEventListener(
    'touchmove',
    (event) => {
      const touch = event.touches[0]
      if (!touch || event.touches.length > 1) return // two fingers zoom
      // A finger moving up scrolls content down.
      const dx = touchX - touch.clientX
      const dy = touchY - touch.clientY
      touchX = touch.clientX
      touchY = touch.clientY
      if (event.cancelable && !allowed(event.target, dx, dy)) event.preventDefault()
    },
    { passive: false, signal },
  )
}

/**
 * Locks the page's scroll while `active` is true. `layer` is where scrolling still works (a
 * sheet's or dialog's scrolling content); several locks can be held at once.
 */
export function useScrollLock(active: MaybeRefOrGetter<boolean>, layer: () => Element | null | undefined) {
  const holder = () => layer()
  const release = () => {
    holders.delete(holder)
    if (holders.size === 0) {
      listeners?.abort()
      listeners = undefined
    }
  }
  const stop = watch(
    () => toValue(active),
    (on) => {
      if (on) {
        holders.add(holder)
        listen()
      } else release()
    },
    { immediate: true },
  )
  const dispose = () => {
    stop()
    release()
  }
  if (getCurrentScope()) onScopeDispose(dispose)
  return { stop: dispose }
}
