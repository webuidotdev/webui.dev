import { computed, useElement, useId, useStrings, watch } from '@ui/core'
import * as en from '@ui/core/strings/en/number-field'
import { formatNumber, parseNumber, snap } from './number'
import type { NumberField } from './schema'

/** Repeat while a step button is held: after this delay, then every interval (ms). */
const HOLD_DELAY = 400
const HOLD_INTERVAL = 60
/** Pixels of scrub per step. */
const SCRUB_PX = 4

/**
 * The spinbutton: the input shows the value formatted for the page language and accepts it typed
 * the same way; the host submits it in canonical form. Arrows, Page Up/Down, Home/End, the buttons
 * and the scrub handle step it; typed text commits on blur or Enter.
 */
export default function behavior() {
  const { host, props, state, setValue, setFormValue, setValidity, on, onCommand, onFormReset, onFormDisabled, warn } = useElement<typeof NumberField>()
  const t = useStrings({ increase: en.increase, decrease: en.decrease })
  const inputId = useId()

  const input = () => host.querySelector('input')
  const part = (name: string) => host.querySelector<HTMLElement>(`[data-part="${name}"]`)

  const options = computed<Intl.NumberFormatOptions>(() => {
    if (!props.format) return {}
    try {
      return JSON.parse(props.format) as Intl.NumberFormatOptions
    } catch {
      warn(`format is not valid JSON: ${props.format}`)
      return {}
    }
  })
  const number = computed(() => (props.value === '' ? Number.NaN : Number(props.value)))
  const display = (value: number) => (Number.isNaN(value) ? '' : formatNumber(value, t.lang, options.value, props.step))

  /** The text people typed and haven't committed: the value doesn't overwrite it meanwhile. */
  let editing = false
  /** The default from the `value` attribute, for form reset. */
  const initial = host.getAttribute('value') ?? ''

  // The input: a text spinbutton with the language's keypad, named by the author's <label>.
  watch(
    () => [input(), number.value, props.min, props.max, t.lang, options.value] as const,
    ([field, value, min, max]) => {
      if (!field) return
      if (field.type === 'number') {
        warn('the input is a text field (type="number" can neither show nor read localized numbers); it was switched')
        field.type = 'text'
      }
      if (field.name) warn(`name="${field.name}" belongs on <number-field>, which submits the canonical value; the input submits the formatted text too`)
      field.id ||= inputId
      field.setAttribute('role', 'spinbutton')
      if (!field.hasAttribute('autocomplete')) field.setAttribute('autocomplete', 'off')
      // iOS numeric and decimal keypads have no minus key: a field that can go below zero (no
      // `min`, or a negative one) gets the text keyboard. (`null >= 0` is true, hence the check.)
      const negative = !(typeof min === 'number' && Number.isFinite(min) && min >= 0)
      field.inputMode = negative ? 'text' : props.step % 1 === 0 && !options.value.style ? 'numeric' : 'decimal'
      if (Number.isFinite(min)) field.setAttribute('aria-valuemin', String(min))
      else field.removeAttribute('aria-valuemin')
      if (Number.isFinite(max)) field.setAttribute('aria-valuemax', String(max))
      else field.removeAttribute('aria-valuemax')
      if (Number.isNaN(value)) {
        field.removeAttribute('aria-valuenow')
        field.removeAttribute('aria-valuetext')
      } else {
        field.setAttribute('aria-valuenow', String(value))
        field.setAttribute('aria-valuetext', display(value))
      }
      if (!editing) field.value = display(value)
    },
    { immediate: true },
  )

  // Buttons: out of the tab order (the arrows do the same), named in the page language.
  watch(
    () => [part('increment'), part('decrement'), t('increase'), t('decrease'), number.value, props.min, props.max] as const,
    ([increment, decrement, more, less, value, min, max]) => {
      const field = input()
      for (const [button, name, limit] of [[increment, more, value >= max], [decrement, less, value <= min]] as const) {
        if (!button) continue
        if (button instanceof HTMLButtonElement && !button.hasAttribute('type')) button.type = 'button'
        button.tabIndex = -1
        // A button that shows only a sign (−, +) or an icon is named in the page language.
        if (!/[\p{L}\p{N}]/u.test(button.textContent ?? '') || button.dataset.named === 'auto') {
          button.setAttribute('aria-label', name)
          button.dataset.named = 'auto'
        }
        if (field) button.setAttribute('aria-controls', field.id)
        if (button instanceof HTMLButtonElement) button.disabled = limit || host.matches(':disabled')
      }
      state('at-min', value <= min)
      state('at-max', value >= max)
    },
    { immediate: true },
  )

  // Form value and validity, anchored to the input.
  watch(
    () => [props.value, props.required, number.value, props.min, props.max] as const,
    ([value, required, current, min, max]) => {
      setFormValue(value === '' ? null : value)
      const field = input() ?? undefined
      if (required && value === '') setValidity({ valueMissing: true }, field?.validationMessage || ' ', field)
      else if (current < min) setValidity({ rangeUnderflow: true }, display(min), field)
      else if (current > max) setValidity({ rangeOverflow: true }, display(max), field)
      else setValidity({})
    },
    // Synchronous, as a native field's value reaches FormData the moment it changes.
    { immediate: true, flush: 'sync' },
  )

  /** True while the element dispatches its own input and change events. */
  let dispatching = false
  function announceChange(kind: 'input' | 'change') {
    dispatching = true
    try {
      input()?.dispatchEvent(new Event(kind, { bubbles: true }))
    } finally {
      dispatching = false
    }
  }

  /** Sets the value from a number (NaN clears it), snapped and clamped. Returns whether it changed. */
  function commit(next: number, events = true) {
    const value = Number.isNaN(next) ? '' : String(snap(next, props.min, props.max, props.step))
    const changed = value !== props.value
    setValue(value)
    editing = false
    const field = input()
    if (field) field.value = display(number.value)
    if (changed && events) {
      announceChange('input')
      announceChange('change')
    }
    return changed
  }

  function stepBy(steps: number) {
    if (host.matches(':disabled') || input()?.readOnly) return
    const base = Number.isNaN(number.value) ? (Number.isFinite(props.min) ? props.min : 0) - (steps > 0 ? props.step : -props.step) : number.value
    commit(base + steps * props.step)
  }

  /** Typed text: valid numbers commit, anything else stays for the person to fix (a bad input). */
  function commitText() {
    const field = input()
    if (!field || !editing) return
    const text = field.value.trim()
    if (text === '') return commit(Number.NaN)
    const parsed = parseNumber(text, t.lang, options.value)
    if (Number.isNaN(parsed)) {
      setValidity({ badInput: true }, field.validationMessage || ' ', field)
      return
    }
    commit(parsed)
  }

  on('input', (event) => {
    if (event.target === input() && !dispatching) editing = true
  })
  on('focusout', (event) => {
    if (event.target === input()) commitText()
  })

  on('keydown', (event) => {
    const field = input()
    if (event.target !== field || event.altKey || event.ctrlKey || event.metaKey) return
    const large = event.shiftKey ? props.largeStep : 1
    switch (event.key) {
      case 'ArrowUp':
        stepBy(large)
        break
      case 'ArrowDown':
        stepBy(-large)
        break
      case 'PageUp':
        stepBy(props.largeStep)
        break
      case 'PageDown':
        stepBy(-props.largeStep)
        break
      case 'Home':
        if (!Number.isFinite(props.min)) return
        commit(props.min)
        break
      case 'End':
        if (!Number.isFinite(props.max)) return
        commit(props.max)
        break
      case 'Enter':
        // Commit what was typed; the form still submits on Enter.
        commitText()
        return
      default:
        return
    }
    event.preventDefault()
  })

  // Step buttons: a press steps once; holding repeats.
  let holdTimer = 0
  const stopHold = () => {
    window.clearTimeout(holdTimer)
    window.clearInterval(holdTimer)
  }
  on('pointerdown', (event) => {
    const button = (event.target as Element).closest?.('[data-part="increment"], [data-part="decrement"]')
    if (!button || !host.contains(button) || event.button !== 0 || (button as HTMLButtonElement).disabled) return
    const steps = button.getAttribute('data-part') === 'increment' ? 1 : -1
    // Keep focus in the input, where the value is read out.
    event.preventDefault()
    input()?.focus({ preventScroll: true })
    stepBy(steps)
    stopHold()
    holdTimer = window.setTimeout(() => {
      holdTimer = window.setInterval(() => stepBy(steps), HOLD_INTERVAL)
    }, HOLD_DELAY)
    const end = () => {
      stopHold()
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
    }
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  })
  // A click without a pointer (keyboard on a focused button, assistive technology) steps once.
  on('click', (event) => {
    const button = (event.target as Element).closest?.('[data-part="increment"], [data-part="decrement"]')
    if (!button || !host.contains(button) || event.detail !== 0) return
    stepBy(button.getAttribute('data-part') === 'increment' ? 1 : -1)
  })

  // Scrub: drag sideways, a step every few pixels (mirrored in right-to-left).
  let scrub: { id: number; x: number; start: number } | undefined
  on('pointerdown', (event) => {
    const handle = part('scrub')
    if (!handle || !(event.target instanceof Node) || !handle.contains(event.target) || event.button !== 0 || host.matches(':disabled')) return
    event.preventDefault()
    try {
      handle.setPointerCapture(event.pointerId)
    } catch {
      // The pointer is already gone.
    }
    scrub = { id: event.pointerId, x: event.clientX, start: Number.isNaN(number.value) ? 0 : number.value }
    state('scrubbing', true)
  })
  on('pointermove', (event) => {
    if (event.pointerId !== scrub?.id) return
    const direction = getComputedStyle(host).direction === 'rtl' ? -1 : 1
    const steps = Math.trunc(((event.clientX - scrub.x) * direction) / SCRUB_PX)
    const next = snap(scrub.start + steps * props.step * (event.shiftKey ? props.largeStep : 1), props.min, props.max, props.step)
    if (String(next) === props.value) return
    setValue(String(next))
    announceChange('input')
  })
  const endScrub = (event: PointerEvent) => {
    if (event.pointerId !== scrub?.id) return
    scrub = undefined
    state('scrubbing', false)
    announceChange('change')
  }
  on('pointerup', endScrub)
  on('pointercancel', endScrub)

  onCommand('--increment', (event) => stepBy(Number(event.source?.getAttribute('data-steps')) || 1))
  onCommand('--decrement', (event) => stepBy(-(Number(event.source?.getAttribute('data-steps')) || 1)))

  onFormReset(() => {
    editing = false
    setValue(initial, { dirty: false })
  })
  onFormDisabled((disabled) => {
    const field = input()
    if (field) field.disabled = disabled
    for (const name of ['increment', 'decrement']) {
      const button = part(name)
      if (button instanceof HTMLButtonElement) button.disabled = disabled
    }
  })

  // An initial value is normalized (snapped, clamped) without counting as a change.
  if (props.value !== '' && !Number.isNaN(number.value)) {
    const normalized = String(snap(number.value, props.min, props.max, props.step))
    if (normalized !== props.value) setValue(normalized, { dirty: false })
  }
}
