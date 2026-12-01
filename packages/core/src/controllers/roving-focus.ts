import { computed, shallowRef, toValue, watch, watchEffect, type MaybeRefOrGetter } from '../reactivity'
/** Which arrow keys move focus: left/right, up/down, or all four. */
export type RovingOrientation = 'horizontal' | 'vertical' | 'both'

export interface RovingFocusOptions {
  /** Default `both`. */
  orientation?: MaybeRefOrGetter<RovingOrientation | undefined>
  /** Wrap from the last item to the first and back. Default `true`. */
  loop?: MaybeRefOrGetter<boolean | undefined>
  /** Swap left and right. Default: read from the container's `direction` on each key press. */
  rtl?: MaybeRefOrGetter<boolean | undefined>
  /** Home and End jump to the first and last item. Default `true`. */
  homeEnd?: MaybeRefOrGetter<boolean | undefined>
  /** Items arrow keys pass over. Natively disabled and hidden items are always passed over. */
  skip?: (item: HTMLElement) => boolean
  /**
   * Also handle keys while the container itself has focus (a menu a pointer opened, with nothing
   * highlighted yet, as APG asks): the arrow toward the end and Home focus the first reachable item,
   * the arrow toward the start and End the last. Default `false`.
   */
  containerKeys?: MaybeRefOrGetter<boolean | undefined>
  /** Called when focus lands on another item, by keyboard, pointer or `focus()`. */
  onFocusChange?: (index: number, item: HTMLElement) => void
}

/**
 * One tab stop for a group of items (toolbar, tab list, radio group, menu): the active item has
 * `tabindex="0"`, every other one `tabindex="-1"`, and arrow keys, Home and End move between them.
 *
 * - Keys are handled only when an item itself has focus, so text fields inside items keep their arrows.
 *   With no item in the pressed direction the event is left alone, so the page can still scroll.
 *   `containerKeys` also handles them while the container itself has focus.
 * - The first tab stop is the focused item, else the one marked `aria-current`, `aria-selected` or
 *   `aria-checked`, else the first enabled one. Removed items hand the tab stop to their neighbour.
 * - 🔮 Native `focusgroup`: when the engine supports it and the container has a `focusgroup`
 *   attribute, the browser handles the keys and the tab stop; the controller only tracks `active`.
 *
 * @returns `active` (index of the tab stop, writable) and `focus(index)`.
 */
export function useRovingFocus(
  container: MaybeRefOrGetter<HTMLElement | null | undefined>,
  items: MaybeRefOrGetter<readonly HTMLElement[]>,
  options: RovingFocusOptions = {},
) {
  // explicit: no tab stop before the first sync
  const current = shallowRef<HTMLElement | null>(null)
  // explicit: the item that last received focus, so onFocusChange fires once per move
  let focused: HTMLElement | null = null
  let lastIndex = -1

  const native = () => 'focusgroup' in HTMLElement.prototype && !!toValue(container)?.hasAttribute('focusgroup')
  const focusable = (item: HTMLElement) => !item.matches(':disabled') && !options.skip?.(item)
  const reachable = (item: HTMLElement) =>
    focusable(item) && !item.hidden && !item.closest('[inert]') && item.checkVisibility?.() !== false

  const active = computed({
    get: () => (current.value ? toValue(items).indexOf(current.value) : -1),
    set: (index) => {
      current.value = toValue(items)[index] ?? null
    },
  })

  const sync = () => {
    const list = toValue(items)
    let stop = current.value && list.includes(current.value) && focusable(current.value) ? current.value : undefined
    stop ??= lastIndex >= 0 ? nearest(list, lastIndex, focusable) : firstStop(list, focusable)
    current.value = stop ?? null
    if (stop) lastIndex = list.indexOf(stop)
    if (native()) return
    for (const item of list) {
      const tabindex = item === stop ? '0' : '-1'
      if (item.getAttribute('tabindex') !== tabindex) item.setAttribute('tabindex', tabindex)
    }
  }

  const focus = (index: number) => {
    const item = toValue(items)[index]
    if (!item) return
    current.value = item
    item.focus({ preventScroll: true })
    item.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }

  /** The next reachable index from `from` in `direction`, or `undefined` at an edge without looping. */
  const step = (list: readonly HTMLElement[], from: number, direction: 1 | -1) => {
    const loop = toValue(options.loop) ?? true
    for (let offset = 1; offset <= list.length; offset++) {
      let index = from + direction * offset
      if (loop) index = (index + list.length) % list.length
      else if (index < 0 || index >= list.length) return undefined
      const item = list[index]
      if (item && reachable(item)) return index
    }
    return undefined
  }

  const onKeydown = (event: KeyboardEvent) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    if (event.isComposing || native()) return
    const list = toValue(items)
    // `target` is retargeted to the item when focus sits inside an item's shadow root.
    const index = list.indexOf(event.target as HTMLElement)
    const orientation = toValue(options.orientation) ?? 'both'
    const horizontal = orientation !== 'vertical'
    const vertical = orientation !== 'horizontal'
    const homeEnd = toValue(options.homeEnd) ?? true
    const node = toValue(container)
    if (index < 0) {
      if (!node || event.target !== node || !toValue(options.containerKeys)) return
      const rtl = toValue(options.rtl) ?? getComputedStyle(node).direction === 'rtl'
      const toEnd = (vertical && event.key === 'ArrowDown') || (horizontal && event.key === (rtl ? 'ArrowLeft' : 'ArrowRight'))
      const toStart = (vertical && event.key === 'ArrowUp') || (horizontal && event.key === (rtl ? 'ArrowRight' : 'ArrowLeft'))
      const next = toEnd || (homeEnd && event.key === 'Home') ? list.findIndex(reachable) : toStart || (homeEnd && event.key === 'End') ? list.findLastIndex(reachable) : -1
      if (next < 0) return
      event.preventDefault()
      focus(next)
      return
    }
    const rtl = toValue(options.rtl) ?? getComputedStyle(node ?? list[index]!).direction === 'rtl'
    const targetOf = (key: string) => {
      switch (key) {
        case 'ArrowRight':
          return horizontal ? step(list, index, rtl ? -1 : 1) : undefined
        case 'ArrowLeft':
          return horizontal ? step(list, index, rtl ? 1 : -1) : undefined
        case 'ArrowDown':
          return vertical ? step(list, index, 1) : undefined
        case 'ArrowUp':
          return vertical ? step(list, index, -1) : undefined
        case 'Home':
          return homeEnd ? list.findIndex(reachable) : undefined
        case 'End':
          return homeEnd ? list.findLastIndex(reachable) : undefined
        default:
          return undefined
      }
    }
    const next = targetOf(event.key)
    // Not a navigation key, or no item that way: let the browser handle it (scrolling, for example).
    if (next === undefined || next < 0 || next === index) return
    event.preventDefault()
    focus(next)
  }

  const onFocusin = (event: FocusEvent) => {
    const list = toValue(items)
    const index = list.indexOf(event.target as HTMLElement)
    const item = list[index]
    if (!item) return
    current.value = item
    lastIndex = index
    if (item === focused) return
    focused = item
    options.onFocusChange?.(index, item)
  }

  // Tracks the item list (including in-place changes), the tab stop and the container.
  watchEffect(sync)

  watch(
    () => toValue(container),
    (node, _, onCleanup) => {
      if (!node) return
      node.addEventListener('keydown', onKeydown)
      node.addEventListener('focusin', onFocusin)
      onCleanup(() => {
        node.removeEventListener('keydown', onKeydown)
        node.removeEventListener('focusin', onFocusin)
      })
    },
    { immediate: true },
  )

  return {
    /** Index of the item that holds the tab stop, `-1` when there is none. Setting it moves the tab stop without focusing. */
    active,
    /** Moves the tab stop to `index` and focuses that item. */
    focus,
  }
}

function firstStop(list: readonly HTMLElement[], focusable: (item: HTMLElement) => boolean) {
  const candidates = list.filter(focusable)
  const marked = candidates.find(
    (item) =>
      (item.hasAttribute('aria-current') && item.getAttribute('aria-current') !== 'false') ||
      item.getAttribute('aria-selected') === 'true' ||
      item.getAttribute('aria-checked') === 'true',
  )
  return candidates.find((item) => item === document.activeElement) ?? marked ?? candidates[0]
}

/** The focusable item closest to where the tab stop was, for when that item left the list. */
function nearest(list: readonly HTMLElement[], index: number, focusable: (item: HTMLElement) => boolean) {
  const start = Math.min(index, list.length - 1)
  for (let offset = 0; offset < list.length; offset++) {
    for (const candidate of [list[start + offset], list[start - offset]]) {
      if (candidate && focusable(candidate)) return candidate
    }
  }
  return undefined
}
