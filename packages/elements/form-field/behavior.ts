import { onScopeDispose, useElement, useId, useLiveRegion, watch } from '@ui/core'
import { formatMessage } from './format'
import { guardSubmit } from './submit'
import type { FormField } from './schema'

/** The behavior: runs once per mount, in an effect scope the element owns (docs/plan.md §3.4). */
export default function behavior() {
  // Behavior only. The element class owns the host and its shadow root; this component is mounted
  // into the shadow root when the element activates. It never renders visual markup, never writes
  // `class` or `style` on author nodes and never uses Vue `emit`: events go through `dispatch`,
  // host states through `state`.
  //
  // The native control stays the form participant: validity comes from the Constraint Validation
  // API, and custom messages go back into it through setCustomValidity(), so the form blocks a
  // submit on them like on any failed constraint.
  //
  // Writes on author nodes (documented in README.md): `id` on the parts and the control when they
  // have none, `for` on a label that labels nothing, `aria-describedby`, `aria-invalid` and
  // `aria-errormessage` on the control, `hidden` on an error part the author hid, and the text of
  // the error and counter parts, which the element owns.

  /** What the field reads from its control. Native controls and form-associated elements share it. */
  // explicit: one structural type for input, select, textarea and form-associated custom elements
  type Control = HTMLElement & {
    readonly validity?: ValidityState
    readonly validationMessage?: string
    readonly willValidate?: boolean
    readonly form?: HTMLFormElement | null
    setCustomValidity?(message: string): void
    value?: unknown
    maxLength?: number
    type?: string
    name?: string
  }

  /** What triggered a check. `commit` and `report` may announce; the others update quietly. */
  type Trigger = 'mount' | 'live' | 'commit' | 'submit' | 'reset' | 'report'

  /** Validity flags, in the order their messages win. Each has a `message-*` attribute. */
  const FLAGS = ['valueMissing', 'typeMismatch', 'patternMismatch', 'tooShort', 'tooLong', 'rangeUnderflow', 'rangeOverflow', 'stepMismatch', 'badInput'] as const
  type Flag = (typeof FLAGS)[number]
  // explicit: TypeScript can't infer a capitalized template literal from string methods
  const messageOf = (flag: Flag) => `message${flag[0]!.toUpperCase()}${flag.slice(1)}` as `message${Capitalize<Flag>}`

  /** Inputs people type into commit when focus leaves them; other controls commit on `change`. */
  const TYPED = /^(?:text|email|password|search|tel|url|number|date|datetime-local|month|week|time)$/
  const NOT_CONTROLS = /^(?:hidden|submit|reset|button|image)$/
  /** Attributes that change what the control accepts. */
  const CONSTRAINTS = ['type', 'form', 'required', 'aria-required', 'disabled', 'readonly', 'maxlength', 'minlength', 'pattern', 'min', 'max', 'step', 'multiple']

  const { host, props, state, dispatch, expose, warn } = useElement<typeof FormField>()
  const live = useLiveRegion()
  const base = useId()

  let active = true
  let control: Control | null = null
  /** What people focus: the control, every radio of its group, or the input inside a form-associated element. */
  let targets: HTMLElement[] = []
  let hints: HTMLElement[] = []
  let error: HTMLElement | null = null
  let counter: HTMLElement | null = null
  let form: HTMLFormElement | null = null

  /** Like the platform's user validity: once revealed, messages follow the value live. */
  let revealed = false
  let edited = false
  /** The message last announced (or delivered by focus) since the error part started showing one. */
  let announced = ''
  /** The custom validity this element set on the control, never the author's own. */
  let ownCustom = ''
  /** A server-rendered error (`aria-invalid="true"` + the message): shown until the value changes. */
  let initialError: string | null = null
  /** The author's own error text: the message for any failed constraint without an override. */
  let fallback = ''
  let errorHidden = false
  /** 0 below the counter threshold, 1 near `maxlength`, 2 at it. */
  let limit = 0
  /** The value the last check saw. */
  let checkedValue: unknown
  let leaving = 0
  let resetting = 0
  /** A primary mouse button is down: revealing now would move what it's about to click. */
  let pressing = false
  let stopWaiting = () => {}

  const originals = new Map<HTMLElement, string>()
  const described = new WeakMap<HTMLElement, string[]>()
  const waiting = new Set<string>()
  const removers: (() => void)[] = []

  /* ------------------------------------------------------------------ helpers */

  const own = (node: Element) => node.closest(host.localName) === host
  const query = <T extends Element = HTMLElement>(selector: string) => [...host.querySelectorAll<T>(selector)].filter(own)
  const locale = () => host.closest('[lang]')?.getAttribute('lang') || undefined
  const mode = () => (props.validateOn === 'input' || props.validateOn === 'submit' ? props.validateOn : 'blur')
  const focusInside = () => host.contains(document.activeElement)

  function write(node: Element, name: string, value: string | null) {
    if (node.getAttribute(name) === value) return
    if (value === null) node.removeAttribute(name)
    else node.setAttribute(name, value)
  }

  function setText(node: HTMLElement, text: string) {
    if (node.textContent !== text) node.textContent = text
  }

  function listen(target: EventTarget, type: string, handler: (event: Event) => void, capture = false) {
    target.addEventListener(type, handler, capture)
    removers.push(() => target.removeEventListener(type, handler, capture))
  }

  function isControl(node: Element): node is Control {
    const name = node.localName
    if (name === 'input') return !NOT_CONTROLS.test((node as HTMLInputElement).type)
    // Form-associated custom elements, such as combo-box, hold their own value and validity.
    // explicit: the static flag lives on the constructor, which TypeScript types as Function
    return name === 'select' || name === 'textarea' || (node.constructor as { formAssociated?: unknown }).formAssociated === true
  }

  const fromControl = (event: Event) => {
    const path = event.composedPath()
    return !!control && (path.includes(control) || targets.some((target) => path.includes(target)))
  }

  /* ------------------------------------------------------------------ anatomy */

  function targetsOf(el: Control): HTMLElement[] {
    if (el.type === 'radio' && el.name) {
      return query<HTMLInputElement>('input[type="radio"]').filter((radio) => radio.name === el.name && radio.form === el.form)
    }
    // A form-associated element: describe what people focus inside it, such as combo-box's input.
    return [(el.localName.includes('-') && el.querySelector<HTMLElement>('input:not([type="hidden"]), select, textarea')) || el]
  }

  /** The label that names the control, or else one that labels nothing yet. */
  function labelFor(target: HTMLElement) {
    const labels = query<HTMLLabelElement>('label')
    return labels.find((node) => node.control === target || node.contains(target)) ?? labels.find((node) => !node.control)
  }

  /** The field's name for announcements: its label, or the legend of a radio group. */
  function labelText() {
    // explicit: `labels` exists on labelable elements only, which HTMLElement doesn't express
    const [first] = targets as HTMLInputElement[]
    const name = targets.length > 1 ? host.querySelector('legend') : first?.labels?.[0]
    return (name?.textContent ?? first?.ariaLabel ?? '').replace(/\s+/g, ' ').trim()
  }

  /** Adds the field's ids to `aria-describedby`, after the author's own, which stay. */
  function describe(target: HTMLElement, ids: string[]) {
    const mine = described.get(target) ?? []
    const author = (target.getAttribute('aria-describedby') ?? '').split(/\s+/).filter((id) => id && !mine.includes(id))
    const next = [...new Set([...author, ...ids])]
    described.set(target, ids.filter((id) => !author.includes(id)))
    write(target, 'aria-describedby', next.length ? next.join(' ') : null)
  }

  /** Takes back what the field wrote on a control that left it, or on unmount. */
  function release(target: HTMLElement, keepInvalid = false) {
    describe(target, [])
    write(target, 'aria-invalid', keepInvalid ? 'true' : null)
    write(target, 'aria-errormessage', null)
  }

  function wire() {
    const [first] = targets
    if (!first) return
    hints.forEach((hint, index) => (hint.id ||= `${base}-hint${index ? `-${index + 1}` : ''}`))
    if (error) error.id ||= `${base}-error`
    if (counter) counter.id ||= `${base}-counter`
    // A label that labels nothing gets `for`: clicking it focuses the control, and it names it.
    const label = targets.length === 1 && labelFor(first)
    if (label && !label.htmlFor && !label.control) label.htmlFor = first.id ||= `${base}-control`
    const ids = [...hints, error, counter].flatMap((part) => (part ? [part.id] : []))
    for (const target of targets) describe(target, ids)
  }

  /** Finds the parts again: on start, and whenever the author's markup changes. */
  function sync() {
    const previous = { control, targets, error, counter }
    control = null
    for (const node of host.querySelectorAll('*')) {
      if (own(node) && isControl(node)) {
        control = node
        break
      }
    }
    targets = control ? targetsOf(control) : []
    hints = query('[data-part="hint"]')
    error = query('[data-part="error"]')[0] ?? null
    counter = query('[data-part="counter"]')[0] ?? null

    for (const target of previous.targets) if (!targets.includes(target)) release(target)
    if (previous.control !== control && ownCustom) {
      previous.control?.setCustomValidity?.('')
      ownCustom = ''
    }
    for (const part of [previous.error, previous.counter]) {
      if (part && part !== error && part !== counter) {
        setText(part, originals.get(part) ?? '')
        originals.delete(part)
      }
    }
    for (const part of [error, counter]) if (part && !originals.has(part)) originals.set(part, part.textContent ?? '')

    const found = !previous.control && !!control
    if (found || error !== previous.error) {
      const text = (error && originals.get(error)?.trim()) || ''
      // Server-rendered errors: aria-invalid="true" on the control and the message in the error part.
      if (found && targets[0]?.getAttribute('aria-invalid') === 'true') {
        initialError = text
        revealed = true
      }
      fallback = initialError === null ? text : ''
      errorHidden = !!error?.hidden
    }

    const owner = control?.form ?? null
    if (owner !== form) {
      form?.removeEventListener('reset', onReset)
      owner?.addEventListener('reset', onReset)
      form = owner
    }

    // A custom element that isn't defined yet may turn out to be the control (combo-box).
    for (const node of host.querySelectorAll(':not(:defined)')) {
      const name = node.localName
      if (waiting.has(name)) continue
      waiting.add(name)
      customElements
        .whenDefined(name)
        .then(() => active && refresh())
        .catch(() => {})
        .finally(() => waiting.delete(name))
    }

    wire()
    state('required', [control, ...targets].some((node) => !!node && (node.hasAttribute('required') || node.ariaRequired === 'true')))
    state('disabled', !!control?.matches(':disabled'))
  }

  /* ------------------------------------------------------------------ validation */

  function messageFor(el: Control, custom: string) {
    const validity = el.validity
    // The author's own setCustomValidity() message wins over overrides and the fallback.
    if (custom || validity?.customError) return custom || el.validationMessage || ''
    const flag = validity && FLAGS.find((name) => validity[name] && props[messageOf(name)])
    return (flag && props[messageOf(flag)]) || fallback || el.validationMessage || ''
  }

  /**
   * Checks the control: clears the custom validity set last time, asks `validate` handlers, stores
   * their message as the control's custom validity, then shows or hides the message.
   */
  function run(trigger: Trigger, outside = !focusInside()) {
    const el = control
    if (!el) return true
    checkedValue = el.value
    if (ownCustom) el.setCustomValidity?.((ownCustom = ''))
    let custom = ''
    let valid = true
    let proceed = true
    if (el.willValidate !== false) {
      custom = initialError || ''
      let open = true
      const setMessage = (message: unknown) => {
        if (open) custom = message == null ? '' : String(message)
      }
      proceed = dispatch('validate', { cancelable: true, detail: { control: el as HTMLElement, validity: el.validity, setMessage } })
      open = false
      if (custom && el.setCustomValidity) el.setCustomValidity((ownCustom = custom))
      valid = el.validity?.valid !== false && !custom
    }
    if (proceed) render(valid ? '' : messageFor(el, custom), trigger, outside)
    return valid
  }

  function render(message: string, trigger: Trigger, outside: boolean) {
    const text = revealed ? message : ''
    state('invalid', !!text)
    state('valid', revealed && !message && control?.willValidate !== false)
    for (const target of targets) {
      write(target, 'aria-invalid', text ? 'true' : null)
      write(target, 'aria-errormessage', text && error ? error.id : null)
    }
    if (error) {
      setText(error, text)
      if (errorHidden) error.hidden = !text
    }
    if (!text) {
      announced = ''
      return
    }
    // Once per reveal: when the person commits a value (or asks), not on every keystroke. A failed
    // submit moves focus to the first invalid control, which reads the message, so it stays quiet.
    const speak = trigger === 'commit' || trigger === 'report' || (trigger === 'submit' && !error)
    if (speak && text !== announced) {
      const name = outside && labelText()
      live.announce(name ? `${name}: ${text}` : text)
    }
    if (speak || trigger === 'submit' || trigger === 'mount') announced = text
  }

  /** Shows "n of max" for `maxlength` and announces the limit as it nears and when it's reached. */
  function count(announce: boolean) {
    if (!counter) return
    const max = control?.maxLength ?? -1
    const value = control?.value
    let level = 0
    if (max < 0 || typeof value !== 'string') setText(counter, originals.get(counter) ?? '')
    else {
      const values = { count: value.length, max, remaining: Math.max(0, max - value.length) }
      setText(counter, formatMessage(props.labelCounter, values, locale()))
      level = value.length >= max ? 2 : max - value.length <= Math.max(1, Math.min(20, Math.ceil(max / 10))) ? 1 : 0
      if (announce && level > limit) live.announce(formatMessage(props.labelRemaining, values, locale()))
    }
    state('near-limit', level === 1)
    state('at-limit', level === 2)
    limit = level
  }

  /** What the control accepts right now: when it changes, the value is checked again. */
  const constraints = () => (control ? [...CONSTRAINTS.map((name) => control?.getAttribute(name)), control.matches(':disabled')].join('\n') : '')

  /**
   * After the markup changed: find the parts again, and check the value only when the control or
   * its constraints changed. A `validate` handler that updates a hint must not start another check.
   */
  function refresh() {
    const before = [control, constraints()]
    sync()
    if (control !== before[0] || constraints() !== before[1]) run('live')
    count(false)
  }

  /* ------------------------------------------------------------------ interaction */

  function onInput(event: Event) {
    if (!fromControl(event)) return
    edited = true
    initialError = null
    const composing = (event as InputEvent).isComposing === true
    const reveal = !revealed && mode() === 'input' && !composing
    revealed ||= reveal
    run(reveal ? 'commit' : 'live')
    count(!composing)
  }

  function onChange(event: Event) {
    if (!fromControl(event) || !control) return
    edited = true
    initialError = null
    // Typed inputs fire `change` on blur, after `input` checked the value (unless a script set it).
    if (control.localName === 'textarea' || TYPED.test(control.type ?? '')) {
      if (control.value !== checkedValue) run('live')
      return
    }
    revealed ||= mode() !== 'submit'
    run(revealed ? 'commit' : 'live')
    count(false)
  }

  function onFocusOut(event: Event) {
    const next = (event as FocusEvent).relatedTarget
    if (next instanceof Node && host.contains(next)) return
    window.clearTimeout(leaving)
    if (pressing) waitForRelease()
    else if (next) leave()
    // No related target: focus went to the page, or the window lost focus. Decide once it settles.
    else leaving = window.setTimeout(() => active && !focusInside() && leave())
  }

  /**
   * Focus left during a press (on a checkbox or a button below the field, say). A message shown now
   * would push that target down before the button comes up, and the click would miss it. Reveal
   * once the press ends: a click's target is settled by then.
   */
  function waitForRelease() {
    stopWaiting()
    const types = ['mouseup', 'pointercancel', 'dragend', 'keydown']
    const settle = () => {
      stopWaiting()
      window.clearTimeout(leaving)
      leaving = window.setTimeout(() => active && !focusInside() && leave())
    }
    for (const type of types) addEventListener(type, settle, true)
    stopWaiting = () => {
      for (const type of types) removeEventListener(type, settle, true)
      stopWaiting = () => {}
    }
  }

  function leave() {
    state('touched', true)
    if (!control) return
    revealed ||= edited && mode() === 'blur'
    if (revealed) run('commit', true)
  }

  /**
   * `invalid` fires for a submit attempt and for checkValidity() or reportValidity() on the form or
   * the control. Only a submit attempt reveals, like :user-invalid, which it sets on every control
   * of the form: a quiet check must not mark fields nobody has used yet.
   */
  function submitting(target: Element) {
    const [inner] = targets
    // A form-associated element doesn't match :user-invalid in every engine; the native input
    // people type into inside it gets the submit attempt's user validity, valid or not.
    if (target !== control || !control.localName.includes('-')) return target.matches(':user-invalid')
    return !inner || inner === control || inner.matches(':user-invalid, :user-valid')
  }

  function onInvalid(event: Event) {
    if (!fromControl(event)) return
    revealed ||= submitting(event.target as Element)
    run(revealed ? 'submit' : 'live')
  }

  function onReset(event: Event) {
    // The reset event fires before the controls get their default values back.
    window.clearTimeout(resetting)
    resetting = window.setTimeout(() => {
      // A listener that cancelled the reset kept the values, so the messages stay too.
      if (!active || event.defaultPrevented) return
      revealed = edited = false
      initialError = null
      announced = ''
      limit = 0
      state('touched', false)
      run('reset')
      count(false)
    })
  }

  /* ------------------------------------------------------------------ lifecycle */

  sync()
  run('mount')
  count(false)

  listen(host, 'input', onInput)
  listen(host, 'compositionend', onInput)
  listen(host, 'change', onChange)
  listen(host, 'focusout', onFocusOut)
  // A value set from script fires no event: catch up when focus comes back.
  listen(host, 'focusin', () => {
    if (revealed) run('live')
    count(false)
  })
  // `invalid` doesn't bubble: listen in the capture phase.
  listen(host, 'invalid', onInvalid, true)
  // Whether a primary button is down when focus leaves (see waitForRelease). A key press means
  // focus moves by keyboard, whatever happened to a button released outside the window.
  listen(window, 'mousedown', (event) => (pressing = (event as MouseEvent).button === 0), true)
  for (const type of ['mouseup', 'keydown']) listen(window, type, () => (pressing = false), true)
  // Right before the form is sent, check again: rules may depend on more than this control.
  removers.push(guardSubmit(host, (owner) => control?.form !== owner || run('live')))

  // Changes that can't move a part or the control: text (ours in the error and counter parts, or
  // a hint a handler rewrites) and the ids and `for` this element wrote.
  const irrelevant = (record: MutationRecord) => {
    const target = record.target
    if (record.type === 'childList') {
      return !!(error?.contains(target) || counter?.contains(target)) || ![...record.addedNodes, ...record.removedNodes].some((node) => node instanceof Element)
    }
    const name = record.attributeName ?? ''
    const value = (target as Element).getAttribute(name)
    // Our own description ids, or an author's rewrite that kept them.
    if (name === 'aria-describedby') return (described.get(target as HTMLElement) ?? []).every((id) => value?.split(/\s+/).includes(id))
    return /^(?:id|for)$/.test(name) && value?.startsWith(base) === true
  }
  const observer = new MutationObserver((records) => {
    if (active && !records.every(irrelevant)) refresh()
  })
  observer.observe(host, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-part', 'id', 'for', 'name', 'aria-describedby', ...CONSTRAINTS] })
  // A disabled fieldset around the field disables the control without touching it.
  for (let node = host.parentElement?.closest('fieldset'); node; node = node.parentElement?.closest('fieldset')) {
    observer.observe(node, { attributes: true, attributeFilter: ['disabled'] })
  }

  watch(
    () => FLAGS.map((flag) => props[messageOf(flag)]),
    () => run('live'),
  )
  watch(
    () => [props.labelCounter, props.labelRemaining],
    () => count(false),
  )

  // Messages animate only once the field has settled, never on first paint: an error rendered by
  // the server is already in place (before this runs, the field isn't ready either).
  let frame = requestAnimationFrame(() => {
    frame = requestAnimationFrame(() => state('ready', true))
  })

  expose({
    checkValidity: () => run('live'),
    reportValidity: () => {
      revealed = true
      return run('report')
    },
  })

  // Anatomy the schema's selectors can't check, once the document has parsed.
  if (import.meta.env.DEV) {
    const check = () => {
      if (!active) return
      const [first] = targets as HTMLInputElement[]
      if (!control) warn('needs a form control inside it: an input, select, textarea or form-associated element.')
      else if (first && !first.labels?.length && !first.ariaLabel && !first.hasAttribute('aria-labelledby')) {
        warn('the control has no label. Add a <label> inside the field.')
      }
      if (counter && !((control?.maxLength ?? -1) >= 0)) warn('the counter part needs `maxlength` on the control.')
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', check, { once: true })
    else window.setTimeout(check)
  }

  onScopeDispose(() => {
    active = false
    observer.disconnect()
    for (const remove of removers) remove()
    form?.removeEventListener('reset', onReset)
    window.clearTimeout(leaving)
    window.clearTimeout(resetting)
    stopWaiting()
    cancelAnimationFrame(frame)
    if (ownCustom) control?.setCustomValidity?.('')
    // Leave the markup as the author wrote it; a server error nobody has edited stays for the next start.
    for (const target of targets) release(target, initialError !== null)
    if (error) {
      setText(error, initialError ?? fallback)
      error.hidden = errorHidden
    }
    if (counter) setText(counter, originals.get(counter) ?? '')
  })
}
