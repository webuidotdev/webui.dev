import { bottomOf, drag, glide } from '../build/gesture.ts'
import { first } from '../build/polyfill.ts'
import { commands } from '../press/command.ts'
import { nameByHeading } from '../press/dialog.ts'

/**
 * `<dialog class="drawer">` or `<div popover class="drawer">`. The browser opens, scrolls, snaps and
 * closes it. What is left for a script: start at the first stop, close what was pulled away, and let
 * a mouse pull like a finger.
 */

/** Only where CSS has made it one. On a wide screen the same element is a plain dialog. */
const isDrawer = (element: EventTarget | null): element is HTMLElement =>
  element instanceof HTMLElement &&
  element.matches('.drawer:is([open], :popover-open)') &&
  getComputedStyle(element).contain === 'strict'
const isSide = (drawer: Element) => drawer.matches('.start, .end')
const place = (drawer: Element) => (isSide(drawer) ? drawer.scrollLeft : drawer.scrollTop)
/** The empty way above the panel. */
const way = (drawer: Element) => Number.parseFloat(getComputedStyle(drawer, '::before').blockSize)

/** Its stops are written in CSS, and the browser snaps only to elements, so each gets a small one. */
const marks = (drawer: Element) => [...drawer.querySelectorAll<HTMLElement>(':scope > [part="stop"]')]
const written = new WeakMap<Element, string>()
function mark(drawer: Element) {
  const text = isSide(drawer) ? '' : getComputedStyle(drawer).getPropertyValue('--drawer-stop').trim()
  if ((written.get(drawer) ?? '') === text) return
  written.set(drawer, text)
  for (const stop of marks(drawer)) stop.remove()
  // Spaces inside calc() don't part anything.
  for (const height of text.match(/(?:[^\s(]|\([^)]*\))+/g) ?? []) {
    const stop = document.createElement('i')
    stop.setAttribute('part', 'stop')
    stop.style.insetBlockStart = height
    drawer.prepend(stop)
  }
}

/** Where it may rest, as scroll offsets: away first, then every stop. */
function stops(drawer: HTMLElement) {
  const { scrollWidth, clientWidth, clientHeight } = drawer
  const across = (drawer.matches(':dir(rtl)') ? -1 : 1) * (scrollWidth - clientWidth)
  if (drawer.matches('.start')) return [across, 0]
  if (drawer.matches('.end')) return [0, across]
  const end = bottomOf(drawer)
  const full = Math.min(end, clientHeight)
  const between = marks(drawer)
    .map((stop) => stop.offsetTop)
    .filter((stop) => stop > 0 && stop < full - 8)
  // Long content scrolls on above the last stop, and stays where it was left.
  const now = Math.min(end, drawer.scrollTop)
  return [0, ...between.toSorted((a, b) => a - b), full, ...(now > full ? [now] : [])]
}
const closes = (drawer: Element, by: string) => drawer.getAttribute('closedby') === by

function close(drawer: HTMLElement) {
  if (!(drawer instanceof HTMLDialogElement) || drawer.popover) return drawer.hidePopover()
  drawer.requestClose()
  // Someone listens to `cancel` and wants to keep it.
  if (drawer.open) glide(drawer, stops(drawer)[1]!)
}

/** Those that have come in. One that has not can't have been pulled away yet. */
const inside = new WeakSet<Element>()
const ready = new WeakSet<Element>()

function enter(drawer: HTMLElement) {
  if (!ready.has(drawer)) drag(drawer, () => stops(drawer).slice(closes(drawer, 'none') ? 1 : 0))
  ready.add(drawer)
  mark(drawer)
  glide(drawer, stops(drawer)[1]!, { jump: true })
  inside.add(drawer)
}

/** From one stop to the next, and from the last one back to the first. */
function next(drawer: HTMLElement) {
  const [, ...open] = stops(drawer)
  glide(drawer, open.find((stop) => stop > place(drawer) + 2) ?? open[0]!)
}

if (first('swipe/drawer')) {
  const on = <K extends keyof DocumentEventMap>(type: K, run: (event: DocumentEventMap[K]) => void) =>
    document.addEventListener(type, run, true)

  on('beforetoggle', ({ target }) => {
    if (!(target instanceof HTMLElement) || !target.matches('.drawer')) return
    // Safari ties the backdrop to the scroll only of a drawer that it has laid out before it opens.
    if (target instanceof HTMLDialogElement) target.getBoundingClientRect()
    if (!target.matches('[popover]:not([focusgroup])')) return
    target.role ??= 'dialog'
    nameByHeading(target)
  })
  on('toggle', ({ target }) => {
    inside.delete(target as Element)
    if (isDrawer(target)) enter(target)
  })
  // Without snapping it is still in the hand or on its way.
  on('scrollend', ({ target }) => {
    if (inside.has(target as Element) && isDrawer(target) && !target.style.scrollSnapType) {
      if (Math.abs(place(target) - stops(target)[0]!) < 2) close(target)
    }
  })
  on('click', ({ target, clientX, clientY, detail }) => {
    // A key presses a button inside, not the drawer.
    if (!detail || !isDrawer(target)) return
    const { top, left, right } = target.getBoundingClientRect()
    // Beside the panel is the page. For the browser it is a part of the dialog.
    const beside = () => closes(target, 'any') && close(target)
    if (isSide(target)) {
      const x = (target.matches(':dir(rtl)') ? right - clientX : clientX - left) + Math.abs(target.scrollLeft)
      const panel = target.scrollWidth - target.clientWidth
      return (target.matches('.start') ? x > panel : x < target.clientWidth) && beside()
    }
    const y = clientY - top + target.scrollTop - way(target)
    if (y < 0) beside()
    else if (y < 32) next(target)
  })

  // The window has another width, or the script came late: what is open may have become a drawer.
  const look = () => {
    for (const drawer of document.querySelectorAll('.drawer:is([open], :popover-open)')) {
      if (!isDrawer(drawer)) inside.delete(drawer)
      else if (!inside.has(drawer)) enter(drawer)
    }
  }
  addEventListener('resize', look)
  look()
}

commands.set('--next-stop', (drawer) => isDrawer(drawer) && next(drawer))
