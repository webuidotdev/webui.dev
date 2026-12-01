import { runSetup } from '../../../src/context'
import { effectScope } from '../../../src/reactivity'

const stops: (() => void)[] = []

/** Runs a controller in a detached effect scope, as a `<script setup>` would. Stopped by `cleanup()`. */
export function inScope<T>(setup: () => T) {
  const scope = effectScope(true)
  const result = scope.run(setup) as T
  const stop = () => scope.stop()
  stops.push(stop)
  return { result, stop }
}

/**
 * Runs a controller as the element class runs a behavior, for controllers that call `useId()`:
 * in a detached effect scope, with a mount current (ids `probe-1-<i>`). Stopped by `cleanup()`.
 */
export function inApp<T>(setup: () => T) {
  let ids = 0
  const scope = effectScope(true)
  // explicit: these controllers read only ids from the mount, never the element context
  const mounting = { context: {} as never, nextId: () => `probe-1-${ids++}` }
  const result = scope.run(() => runSetup(mounting, setup)) as T
  const stop = () => scope.stop()
  stops.push(stop)
  return { result, stop }
}

/** Stops every scope, and empties the document. Call from `afterEach`. */
export function cleanup() {
  for (const stop of stops.splice(0)) stop()
  document.body.replaceChildren()
  document.head.querySelectorAll('style[data-test]').forEach((style) => style.remove())
}

/** Builds an element tree from a tag, attributes and children. Test fixtures only. */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attributes: Record<string, string | boolean> = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag)
  for (const [name, value] of Object.entries(attributes)) {
    if (value === true) element.setAttribute(name, '')
    else if (value !== false) element.setAttribute(name, value)
  }
  element.append(...children)
  return element
}

/** Adds test CSS to the document. Removed by `cleanup()`. */
export function css(text: string) {
  const style = document.createElement('style')
  style.dataset.test = ''
  style.textContent = text
  document.head.append(style)
  return style
}

export const frame = () => new Promise<number>((resolve) => requestAnimationFrame(resolve))

export const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/** Writes styles the way an element writes its `:host` rule, here straight onto the test node. */
export function styleWriter(element: HTMLElement) {
  const calls = new Map<string, string | null>()
  const setStyle = (property: string, value: string | null) => {
    calls.set(property, value)
    if (value === null) element.style.removeProperty(property)
    else element.style.setProperty(property, value)
  }
  return { calls, setStyle }
}
