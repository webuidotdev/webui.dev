import { attribute } from '../build/attribute.ts'
import { follow } from '../build/gesture.ts'

/**
 * `<ol drag-sort>`: drag an item by its `part="handle"`, or press the arrow keys on the handle.
 * A button does it without dragging: `<button command="--move-up" commandfor="item">`.
 * The item itself moves with moveBefore(), so inputs and videos inside keep their state.
 * After a move the list fires `reorder` with `{ item, from, to }`.
 */
attribute('drag-sort', (list, _value, signal) => {
  const items = () => [...list.children] as HTMLElement[]
  const across = () => getComputedStyle(list).display.includes('flex') && getComputedStyle(list).flexDirection === 'row'
  const handleOf = (event: Event) => (event.target as Element).closest<HTMLElement>('[part~="handle"]')
  const itemOf = (handle: Element) => items().find((item) => item.contains(handle))!

  function move(item: HTMLElement, to: number, lifted?: DOMRect) {
    const from = items().indexOf(item)
    to = Math.max(0, Math.min(to, items().length - 1))
    const before = new Map(
      items().map((each) => [each, each === item && lifted ? lifted : each.getBoundingClientRect()]),
    )
    item.style.translate = ''
    if (to !== from) {
      const next = items()[to > from ? to + 1 : to] ?? null
      if ('moveBefore' in list) list.moveBefore(item, next)
      else (list as HTMLElement).insertBefore(item, next)
    }
    // Every item travels from where it was to where it is.
    const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 200
    for (const [each, old] of before) {
      const now = each.getBoundingClientRect()
      if (old.x === now.x && old.y === now.y) continue
      each.animate({ translate: [`${old.x - now.x}px ${old.y - now.y}px`, '0 0'] }, { duration, easing: 'ease-out' })
    }
    if (to === from) return
    document.ariaNotify?.(`${to + 1} / ${items().length}`)
    list.dispatchEvent(new CustomEvent('reorder', { bubbles: true, detail: { item, from, to } }))
  }

  list.addEventListener(
    'keydown',
    (event) => {
      const handle = handleOf(event)
      const back = across() ? (list.matches(':dir(rtl)') ? 'ArrowRight' : 'ArrowLeft') : 'ArrowUp'
      const forth = across() ? (list.matches(':dir(rtl)') ? 'ArrowLeft' : 'ArrowRight') : 'ArrowDown'
      if (!handle || ![back, forth].includes(event.key)) return
      event.preventDefault()
      const item = itemOf(handle)
      move(item, items().indexOf(item) + (event.key === back ? -1 : 1))
      handle.focus()
      // A framework may put the row in again when it renders the new order.
      requestAnimationFrame(() => document.activeElement === document.body && handle.focus())
    },
    { signal },
  )

  // The event doesn't bubble from the item, so it is caught on its way there.
  list.addEventListener(
    'command',
    ({ command, target, source }) => {
      const by = { '--move-up': -1, '--move-down': 1 }[command]
      if (!by || (target as Element).parentElement !== list) return
      move(target as HTMLElement, items().indexOf(target as HTMLElement) + by)
      ;(source as HTMLElement | null)?.focus()
    },
    { capture: true, signal },
  )

  list.addEventListener(
    'pointerdown',
    (press) => {
      const handle = handleOf(press)
      if (!handle || press.button || list.hasAttribute('sorting')) return
      const item = itemOf(handle)
      const from = items().indexOf(item)
      let to = from

      handle.setPointerCapture(press.pointerId)
      list.setAttribute('sorting', '')
      item.setAttribute('lifted', '')

      const finish = (target: number) => {
        const lifted = item.getBoundingClientRect()
        for (const each of items()) each.style.translate = ''
        list.removeAttribute('sorting')
        item.removeAttribute('lifted')
        move(item, target, lifted)
      }

      follow(
        press,
        {
          move(event) {
            const row = across()
            const by = row ? event.clientX - press.clientX : event.clientY - press.clientY
            item.style.translate = row ? `${by}px` : `0 ${by}px`

            // Compare layout positions: they don't change while neighbors slide.
            const middle = (each: HTMLElement) =>
              row ? each.offsetLeft + each.offsetWidth / 2 : each.offsetTop + each.offsetHeight / 2
            const reverse = row && list.matches(':dir(rtl)')
            const size = row ? item.offsetWidth : item.offsetHeight
            // A neighbor makes room once the item covers half of it.
            const way = reverse ? -1 : 1
            const at = (middle(item) + by) * way
            to = items().filter(
              (each, i) => i !== from && middle(each) * way < at + (i > from ? size : -size) / 2,
            ).length

            items().forEach((each, i) => {
              if (each === item) return
              const shift = i > from && i <= to ? -size : i < from && i >= to ? size : 0
              each.style.translate = shift ? (row ? `${shift * way}px` : `0 ${shift}px`) : ''
            })
            item.scrollIntoView({ block: 'nearest', inline: 'nearest' })
          },
          end: () => finish(to),
          cancel: () => finish(from),
        },
        signal,
      )
    },
    { signal },
  )
})

declare global {
  interface HTMLElementEventMap {
    reorder: CustomEvent<{ item: HTMLElement; from: number; to: number }>
  }
}
