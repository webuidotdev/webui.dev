// Fixture helpers for browser-mode tests. Test-only: HTML strings are parsed inertly through
// a <template> (scripts don't run, custom elements stay undefined until the nodes connect),
// never through innerHTML.
//
//   const { container, element, query } = render('<sheet-view>…</sheet-view>')
//   const popover = fixture<HTMLElement>('<pop-over popover>…</pop-over>')
//
// Every rendered container is removed after each test.
import { afterEach } from 'vitest'

const mounted = new Set<HTMLElement>()

/** Parses HTML into a fragment owned by the current document. Declarative shadow roots are kept. */
export function parseHTML(html: string) {
  const template = document.createElement('template')
  if (typeof template.setHTMLUnsafe === 'function') {
    template.setHTMLUnsafe(html)
    return template.content
  }
  // Engines without HTML setters: parse inside a <template> of an inert document.
  const parsed = new DOMParser().parseFromString(`<template>${html}</template>`, 'text/html')
  const inert = parsed.querySelector('template')
  return inert ? document.importNode(inert.content, true) : document.createDocumentFragment()
}

export interface Rendered<T extends Element> {
  /** The fresh `<div data-fixture>` that holds the HTML. */
  container: HTMLElement
  /** The first element of the HTML. */
  element: T
  query: <E extends Element = HTMLElement>(selector: string) => E
  queryAll: <E extends Element = HTMLElement>(selector: string) => E[]
  unmount: () => void
}

export interface RenderOptions {
  /** Where the container goes. Default: `document.body`. */
  parent?: Element
}

/** Renders HTML into a fresh container and connects it, which upgrades defined elements. */
export function render<T extends Element = HTMLElement>(html: string, { parent = document.body }: RenderOptions = {}): Rendered<T> {
  const container = document.createElement('div')
  container.dataset.fixture = ''
  container.append(parseHTML(html))
  const element = container.firstElementChild as T | null // explicit: the caller names the element type
  if (!element) throw new Error('render() expects HTML with at least one element.')
  parent.append(container)
  mounted.add(container)

  return {
    container,
    element,
    query<E extends Element = HTMLElement>(selector: string) {
      const found = container.querySelector<E>(selector)
      if (!found) throw new Error(`No element matches ${selector} in the fixture.`)
      return found
    },
    queryAll: <E extends Element = HTMLElement>(selector: string) => [...container.querySelectorAll<E>(selector)],
    unmount() {
      container.remove()
      mounted.delete(container)
    },
  }
}

/** Renders HTML and returns its first element. */
export function fixture<T extends Element = HTMLElement>(html: string, options?: RenderOptions) {
  return render<T>(html, options).element
}

/** Removes every rendered container. Runs after each test automatically. */
export function cleanup() {
  for (const container of mounted) container.remove()
  mounted.clear()
}

afterEach(cleanup)

/** Resolves with the next `type` event on the target; rejects after `timeout` ms. */
export function oneEvent<E extends Event = Event>(target: EventTarget, type: string, { timeout = 2000 } = {}) {
  return new Promise<E>((resolve, reject) => {
    const timer = setTimeout(() => {
      target.removeEventListener(type, listener)
      reject(new Error(`No "${type}" event within ${timeout} ms.`))
    }, timeout)
    const listener = (event: Event) => {
      clearTimeout(timer)
      resolve(event as E) // explicit: the caller names the event class
    }
    target.addEventListener(type, listener, { once: true })
  })
}

/** Resolves on the next animation frame (after style and layout for the current changes). */
export function nextFrame() {
  return new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
}
