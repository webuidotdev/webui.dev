// The FLIP behind `webui.dev/transitions` morphs in engines without view transitions: the target
// grows out of the source's box and fades in, on the default spring. Loaded only there.

/** A duration token in milliseconds (`750ms`, `0.75s`), or `fallback`. */
function milliseconds(value: string, fallback: number) {
  const number = Number.parseFloat(value)
  if (!Number.isFinite(number)) return fallback
  return value.trim().endsWith('ms') ? number : number * 1000
}

/** Animates `target` from the box `first` to where it is now. Undefined when either box is empty. */
export function growFrom(first: DOMRectReadOnly, target: Element): Animation | undefined {
  if (typeof target.animate !== 'function') return undefined
  const last = target.getBoundingClientRect()
  if (!first.width || !first.height || !last.width || !last.height) return undefined
  const style = getComputedStyle(target)
  const duration = milliseconds(style.getPropertyValue('--spring-default-duration'), 400)
  const easing = style.getPropertyValue('--spring-default').trim() || 'cubic-bezier(0.23, 1, 0.32, 1)'
  const start = `translate(${first.left - last.left}px, ${first.top - last.top}px) scale(${first.width / last.width}, ${first.height / last.height})`
  return target.animate(
    [
      { transformOrigin: 'top left', transform: start, opacity: 0 },
      { transformOrigin: 'top left', transform: 'none', opacity: 1 },
    ],
    { duration, easing },
  )
}
