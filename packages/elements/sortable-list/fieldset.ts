// `formDisabledCallback` runs on the element class, which has no reactive state of its own: it
// records the fieldset's disabled state here, and the mounted component follows it. No DOM or Vue
// import, so the manifest generator can still load the schema in Node.

const disabled = new WeakMap<Element, boolean>()
const listeners = new WeakMap<Element, (disabled: boolean) => void>()

/** Called by the element when a disabled fieldset ancestor turns on or off. */
export function setFieldsetDisabled(host: Element, value: boolean) {
  disabled.set(host, value)
  listeners.get(host)?.(value)
}

/** Follows the fieldset state of `host`; returns the current value and a remover. */
export function watchFieldsetDisabled(host: Element, listener: (disabled: boolean) => void) {
  listeners.set(host, listener)
  return {
    initial: disabled.get(host) ?? false,
    stop: () => {
      if (listeners.get(host) === listener) listeners.delete(host)
    },
  }
}
