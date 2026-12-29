import '../src/index.css'
import '../src/index.ts'
import { beforeEach } from 'vite-plus/test'
import { ready } from '../src/build/polyfill.ts'

await ready

document.body.className = 'ui'
beforeEach(() => {
  document.body.replaceChildren()
  document.documentElement.removeAttribute('dir')
  localStorage.clear()
})

/** Puts markup on the page and gives back a way to find things in it. */
export function stage(html: string) {
  document.body.innerHTML = html
  return <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!
}

/** The next event of this type, wherever it happens. */
export const next = <T extends Event = CustomEvent>(type: string, target: EventTarget = document) =>
  new Promise<T>((resolve) =>
    target.addEventListener(type, (event) => resolve(event as T), { once: true, capture: true }),
  )

export const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Resolves when the condition holds, so a test never sleeps longer than it must.
 * The limit is generous: a browser that has just started may draw its first frames seconds late.
 */
export async function until(condition: () => unknown, limit = 10_000) {
  const end = performance.now() + limit
  while (!condition()) {
    if (performance.now() > end) throw new Error(`Never happened: ${String(condition)}`)
    await new Promise(requestAnimationFrame)
  }
}

/** A mouse or pen drag from the middle of an element, in steps, as pointer events. */
export async function drag(element: Element, x: number, y: number, { drop = true, pointerType = 'mouse' } = {}) {
  const box = element.getBoundingClientRect()
  const start = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  const send = (type: string, share: number) =>
    element.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        composed: true,
        cancelable: true,
        pointerType,
        clientX: start.x + x * share,
        clientY: start.y + y * share,
      }),
    )
  send('pointerdown', 0)
  for (let step = 1; step <= 6; step++) {
    send('pointermove', step / 6)
    await new Promise(requestAnimationFrame)
  }
  // Holding still before letting go: a drag, not a throw.
  await wait(60)
  send('pointermove', 1)
  if (drop) send('pointerup', 1)
}

/** One pointer event in the middle of an element, or beside it. */
export function point(type: string, element: Element, { x = 0, y = 0, pointerType = 'touch' } = {}) {
  const box = element.getBoundingClientRect()
  const clientX = box.x + box.width / 2 + x
  const clientY = box.y + box.height / 2 + y
  element.dispatchEvent(
    new PointerEvent(type, { bubbles: true, composed: true, cancelable: true, pointerType, clientX, clientY }),
  )
}

/** What a finger hits in the middle of an element. */
export function hit(element: Element) {
  const { x, y, width, height } = element.getBoundingClientRect()
  return document.elementFromPoint(x + width / 2, y + height / 2)
}
