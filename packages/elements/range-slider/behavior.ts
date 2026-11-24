import { shallowRef, useElement, useStrings, watch } from '@ui/core'
import * as en from '@ui/core/strings/en/range-slider'
import type { RangeSlider } from './schema'

/**
 * Native range inputs keep the keyboard, assistive technology and forms. The element gives them
 * one track: shared bounds, thumbs that never cross, pointer input anywhere on the track for the
 * nearest thumb, and the filled part as --range-start and --range-end.
 */
export default function behavior() {
  const { host, props, state, setVar, on, slotted, warn } = useElement<typeof RangeSlider>()
  const t = useStrings({ rangeMin: en.rangeMin, rangeMax: en.rangeMax })
  const children = slotted()
  const thumbs = () => children.value.filter((node): node is HTMLInputElement => node instanceof HTMLInputElement && node.type === 'range')
  /** Bumped by every value change, so the fill follows. */
  const version = shallowRef(0)

  const vertical = () => props.orientation === 'vertical'
  const span = () => Math.max(props.max - props.min, Number.EPSILON)
  const fraction = (value: number) => Math.min(Math.max((value - props.min) / span(), 0), 1)

  /** Inputs already given their bounds once. */
  const seen = new WeakSet<HTMLInputElement>()

  // Shared bounds, and names for unnamed thumbs of a range.
  watch(
    () => [thumbs(), props.min, props.max, props.step, t('rangeMin'), t('rangeMax')] as const,
    ([inputs, min, max, step, lower, upper]) => {
      if (!inputs.length) return
      for (const [i, input] of inputs.entries()) {
        input.min = String(min)
        input.max = String(max)
        input.step = String(step)
        // The parser clamped the value to the default bounds (0–100) before these existed, and new
        // bounds don't re-read the attribute: apply it again, once.
        if (!seen.has(input)) {
          seen.add(input)
          const authored = input.getAttribute('value')
          if (authored !== null && input.value !== authored) input.value = authored
        }
        const named = input.hasAttribute('aria-labelledby') || input.labels?.length || (input.hasAttribute('aria-label') && input.dataset.named !== 'auto')
        if (inputs.length === 2 && !named) {
          input.setAttribute('aria-label', i === 0 ? lower : upper)
          input.dataset.named = 'auto'
        }
      }
      if (inputs.length > 2) warn('more than two thumbs: each needs its own label (aria-label or <label>)')
      settle(inputs)
    },
    { immediate: true },
  )

  watch(
    () => vertical(),
    (isVertical) => state('vertical', isVertical),
    { immediate: true },
  )

  // The filled part: from the lowest thumb to the highest, or from the start to a single thumb.
  watch(
    () => [thumbs(), version.value, props.min, props.max] as const,
    ([inputs]) => {
      const values = inputs.map((input) => fraction(input.valueAsNumber))
      const start = values.length > 1 ? Math.min(...values) : 0
      const end = values.length ? Math.max(...values) : 0
      setVar('--range-start', `${(start * 100).toFixed(3)}%`)
      setVar('--range-end', `${(end * 100).toFixed(3)}%`)
    },
    { immediate: true },
  )

  /** Keeps every thumb at least `gap` from its neighbours, moving the one that changed back. */
  function settle(inputs: HTMLInputElement[], moved?: HTMLInputElement) {
    const gap = Math.max(props.gap, 0)
    const index = moved ? inputs.indexOf(moved) : -1
    for (let i = 1; i < inputs.length; i++) {
      const below = inputs[i - 1]!
      const above = inputs[i]!
      if (above.valueAsNumber - below.valueAsNumber >= gap) continue
      if (i === index) above.valueAsNumber = below.valueAsNumber + gap
      else below.valueAsNumber = above.valueAsNumber - gap
    }
    version.value++
  }

  on('input', (event) => {
    const input = event.target
    if (input instanceof HTMLInputElement && thumbs().includes(input)) settle(thumbs(), input)
  })

  /* ---------------------------------------------------------------- pointer */

  /** The value under a pointer: along the track, mirrored in right-to-left, bottom up when vertical. */
  function valueAt(event: PointerEvent) {
    const track = (thumbs()[0] ?? host).getBoundingClientRect()
    let position: number
    if (vertical()) position = (track.bottom - event.clientY) / track.height
    else {
      position = (event.clientX - track.left) / track.width
      if (getComputedStyle(host).direction === 'rtl') position = 1 - position
    }
    return props.min + Math.min(Math.max(position, 0), 1) * span()
  }

  function setFromPointer(input: HTMLInputElement, event: PointerEvent) {
    const before = input.value
    input.valueAsNumber = valueAt(event)
    settle(thumbs(), input)
    if (input.value !== before) input.dispatchEvent(new Event('input', { bubbles: true }))
  }

  let drag: { id: number; input: HTMLInputElement; start: string } | undefined
  on('pointerdown', (event) => {
    const inputs = thumbs().filter((input) => !input.disabled)
    if (!inputs.length || event.button !== 0 || !event.isPrimary) return
    const value = valueAt(event)
    // The nearest thumb; between two at the same place, the one that can move that way.
    let nearest = inputs[0]!
    for (const input of inputs) {
      const distance = Math.abs(input.valueAsNumber - value)
      const best = Math.abs(nearest.valueAsNumber - value)
      if (distance < best || (distance === best && value > input.valueAsNumber)) nearest = input
    }
    event.preventDefault()
    nearest.focus({ preventScroll: true })
    drag = { id: event.pointerId, input: nearest, start: nearest.value }
    try {
      host.setPointerCapture(event.pointerId)
    } catch {
      // The pointer is already gone.
    }
    state('dragging', true)
    setFromPointer(nearest, event)
  })
  on('pointermove', (event) => {
    if (event.pointerId === drag?.id) setFromPointer(drag.input, event)
  })
  const end = (event: PointerEvent) => {
    if (event.pointerId !== drag?.id) return
    const { input, start } = drag
    drag = undefined
    state('dragging', false)
    if (input.value !== start) input.dispatchEvent(new Event('change', { bubbles: true }))
  }
  on('pointerup', end)
  on('pointercancel', end)
}
