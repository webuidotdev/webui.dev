import type { DispatchInit } from './types'

/**
 * Event names owned by the platform. They must be dispatched with their native class and flags
 * (for example a non-bubbling `ToggleEvent`), never as a `CustomEvent`.
 * `select` and `search` are deliberately absent: the element contract uses them as custom names.
 */
const NATIVE_EVENTS = new Set([
  'toggle',
  'beforetoggle',
  'input',
  'beforeinput',
  'change',
  'cancel',
  'close',
  'command',
  'interest',
  'loseinterest',
  'invalid',
  'submit',
  'reset',
  'click',
  'focus',
  'blur',
  'focusin',
  'focusout',
  'keydown',
  'keyup',
  'pointerdown',
  'pointerup',
  'pointermove',
  'pointerenter',
  'pointerleave',
  'scroll',
  'scrollend',
  'beforematch',
  'load',
  'error',
])

export const isNativeEvent = (type: string) => NATIVE_EVENTS.has(type)

/**
 * Events queued before activation and replayed to `on()` / `onCommand()` after mount.
 * `command` and `beforetoggle` also wake every lazy element; `interest` wakes `activate: 'interest'`.
 */
export const ROUTED_EVENTS = ['command', 'beforetoggle', 'toggle', 'interest', 'loseinterest'] as const

export const isRoutedEvent = (type: string): type is (typeof ROUTED_EVENTS)[number] =>
  (ROUTED_EVENTS as readonly string[]).includes(type)

/** Builds and dispatches an event on the host following the element contract. */
export function dispatchOn<T>(host: HTMLElement, tag: string, type: string, init: DispatchInit<T> = {}) {
  if (init.event) {
    if (init.event.type !== type) {
      throw new TypeError(`[${tag}] dispatch("${type}") got an event of type "${init.event.type}"`)
    }
    return host.dispatchEvent(init.event)
  }
  if (isNativeEvent(type)) {
    throw new TypeError(
      `[${tag}] "${type}" is a native event name: pass the native event with native flags, dispatch("${type}", { event })`,
    )
  }
  const event = new CustomEvent(type, {
    detail: init.detail,
    bubbles: init.bubbles ?? true,
    composed: init.composed ?? true,
    cancelable: init.cancelable ?? false,
  })
  return host.dispatchEvent(event)
}
