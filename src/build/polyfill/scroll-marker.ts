/**
 * `scroll-marker-group`, `::scroll-marker` and `::scroll-button()` of a `.reel`, as real buttons
 * beside it, with the roles of the specification. `scrollsnapchange` comes with them.
 * https://drafts.csswg.org/css-overflow-5/#scroll-markers
 */
export default function install() {
  const live = new Map<HTMLElement, { kind: string; over: AbortController }>()
  const kindOf = (reel: Element) => ['tabs', 'dots', 'arrows'].filter((name) => reel.classList.contains(name)).join()

  const sync = () => {
    for (const [reel, { kind, over }] of live) {
      if (reel.isConnected && reel.matches('.reel') && kindOf(reel) === kind) continue
      over.abort()
      live.delete(reel)
    }
    for (const reel of document.querySelectorAll<HTMLElement>('.reel')) {
      const kind = kindOf(reel)
      if (!kind || live.has(reel)) continue
      const over = new AbortController()
      live.set(reel, { kind, over })
      control(reel, over.signal)
    }
  }
  new MutationObserver(sync).observe(document, { subtree: true, childList: true, attributeFilter: ['class'] })
  sync()
}

let count = 0

function control(reel: HTMLElement, signal: AbortSignal) {
  const has = (name: string) => reel.classList.contains(name)
  const tabs = has('tabs')
  // Firefox stops at every scroller on the way of Tab. Beside tabs this one has nothing to say.
  const quiet = tabs && !reel.hasAttribute('tabindex')
  const items = () => [...reel.children] as HTMLElement[]
  const behavior = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth')
  const rtl = () => reel.matches(':dir(rtl)')
  const button = (className: string) => Object.assign(document.createElement('button'), { type: 'button', className })

  /** How far each item is from its place, in px. The way we have promised to go counts as gone. */
  const offsets = () => {
    const { left, right } = reel.getBoundingClientRect()
    const { paddingInlineStart } = getComputedStyle(reel)
    const inset = Number.parseFloat(paddingInlineStart)
    return items().map((item) => {
      const box = item.getBoundingClientRect()
      return rtl() ? right - inset - box.right : box.left - left - inset
    })
  }
  const atEnd = () => Math.abs(reel.scrollLeft) >= reel.scrollWidth - reel.clientWidth - 1
  const nearest = (all = offsets()) => {
    if (!tabs && atEnd()) return all.length - 1
    return all.reduce((best, each, i) => (Math.abs(each) < Math.abs(all[best]!) ? i : best), 0)
  }
  const go = (index: number) => {
    const by = offsets()[index]
    if (by === undefined) return
    target = index
    if (Math.abs(by) < 1) return settle()
    // Safari would stop at every item on the way.
    reel.style.scrollSnapType = 'none'
    reel.scrollBy({ left: rtl() ? -by : by, behavior: behavior() })
  }
  /** Where a press has sent it, until it gets there. */
  let target: number | undefined
  let current = -1

  const group = (tabs || has('dots')) && document.createElement('div')
  const arrows = has('arrows') ? [button('reel-arrow back'), button('reel-arrow forward')] : []

  const name = () => {
    if (!group) return
    group.replaceChildren(
      ...items().map((item, i) => {
        const marker = button('')
        const label = item.ariaLabel ?? String(i + 1)
        if (tabs) {
          marker.textContent = label
          marker.role = 'tab'
          marker.ariaControlsElements = [item]
          item.role ??= item.localName === 'div' ? 'tabpanel' : null
        } else marker.ariaLabel = label
        marker.addEventListener('click', () => go(i))
        if (tabs) marker.addEventListener('focus', () => i !== (target ?? current) && go(i))
        return marker
      }),
    )
    current = -1
    show()
  }

  const show = () => {
    const all = offsets()
    const index = target ?? nearest(all)
    if (group) {
      const step = all.length > 1 ? Math.abs(all[1]! - all[0]!) || 1 : 1
      const markers = [...group.children] as HTMLElement[]
      markers.forEach((marker, i) => {
        if (tabs) marker.style.setProperty('--away', String(Math.max(-1, Math.min(1, all[i]! / step))))
        if (current === index) return
        const on = i === index
        if (tabs) {
          marker.ariaSelected = String(on)
          marker.toggleAttribute('focusgroupstart', on)
        } else marker.toggleAttribute('aria-current', on)
        if (on) {
          const left = marker.offsetLeft - group.offsetLeft - (group.clientWidth - marker.offsetWidth) / 2
          group.scrollTo({ left, behavior: behavior() })
        }
      })
    }
    if (current !== index && target !== undefined) shut(index)
    current = index
    if (arrows.length) {
      const off = [Math.abs(reel.scrollLeft) < 1, atEnd()]
      // A disabled button drops the focus, so the other one takes it.
      arrows.forEach((arrow, i) => {
        const focused = off[i] && document.activeElement === arrow
        arrows[1 - i]!.disabled = off[1 - i]!
        if (focused) arrows[1 - i]!.focus({ preventScroll: true })
        arrow.disabled = off[i]!
      })
    }
  }

  /** Closed panels are not there for the keyboard and for a screen reader. Tab goes from the tabs into
   * the open one, and to the panel itself when there is nothing to press in it. */
  const stops = new Set<HTMLElement>()
  const shut = (open: number) =>
    tabs &&
    items().forEach((item, i) => {
      item.inert = i !== open
      if (stops.delete(item)) item.removeAttribute('tabindex')
      if (item.matches('[tabindex]') || item.querySelector('a[href], button, input, select, textarea, [tabindex]'))
        return
      stops.add(item)
      item.tabIndex = 0
    })

  let settled: number | undefined
  const settle = () => {
    target = undefined
    reel.style.scrollSnapType = ''
    show()
    shut(current)
    if (settled !== undefined && settled !== current)
      reel.dispatchEvent(Object.assign(new Event('scrollsnapchange'), { snapTargetInline: items()[current] }))
    settled = current
  }

  if (group) {
    group.className = tabs ? 'reel-tabs' : 'reel-dots'
    group.role = tabs ? 'tablist' : 'navigation'
    group.ariaLabel = reel.ariaLabel
    if (tabs) group.setAttribute('focusgroup', 'tablist nomemory')
    if (quiet) reel.tabIndex = -1
    if (tabs) reel.before(group)
    else reel.after(group)
  }
  if (arrows.length) {
    const anchor = `--reel-${++count}`
    reel.style.setProperty('anchor-name', anchor)
    arrows.forEach((arrow, i) => {
      arrow.textContent = (i === 1) === rtl() ? '←' : '→'
      // A string in CSS comes with its quotes.
      arrow.ariaLabel =
        getComputedStyle(reel)
          .getPropertyValue(i ? '--forward' : '--back')
          .slice(1, -1) || null
      arrow.style.setProperty('position-anchor', anchor)
      arrow.addEventListener('click', () => {
        const by = (i ? 1 : -1) * (rtl() ? -1 : 1) * reel.clientWidth * 0.85
        reel.scrollBy({ left: by, behavior: behavior() })
      })
    })
    reel.before(...arrows)
  }

  name()
  settle()
  reel.addEventListener('scroll', show, { signal, passive: true })
  reel.addEventListener('scrollend', settle, { signal })
  // A finger takes over from a press.
  reel.addEventListener('touchmove', () => target !== undefined && settle(), { signal, passive: true })
  const changed = new MutationObserver(() => (name(), settle()))
  changed.observe(reel, { childList: true, subtree: false })
  const resized = new ResizeObserver(show)
  resized.observe(reel)
  signal.addEventListener('abort', () => {
    changed.disconnect()
    resized.disconnect()
    if (group) group.remove()
    arrows.forEach((arrow) => arrow.remove())
    if (quiet) reel.removeAttribute('tabindex')
    if (tabs)
      for (const item of items()) {
        item.inert = false
        if (item.role === 'tabpanel') item.role = null
        if (stops.delete(item)) item.removeAttribute('tabindex')
      }
  })
}
