import { attribute, either, read } from '../build/attribute.ts'
import { first } from '../build/polyfill.ts'
import type { ToastRegion } from '../swipe/toast.ts'

/** What the `actionend` event says about a request. */
export interface ActionResult {
  ok: boolean
  undone?: boolean
  response?: Response
  error?: unknown
}

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement

const mine = first('input/form')
const on = <K extends keyof DocumentEventMap>(type: K, run: (event: DocumentEventMap[K]) => void, capture = false) => {
  if (mine) document.addEventListener(type, run, capture)
}
const emit = (form: Element, type: string, detail: object) =>
  form.dispatchEvent(new CustomEvent(type, { bubbles: true, detail }))

/* ── async, optimistic, undo ───────────────────────────────────────────────────────────────── */

on('submit', (event) => {
  const form = event.target as HTMLFormElement
  if (event.defaultPrevented || !form.matches(['async', 'optimistic', 'undo'].map(either).join())) return
  event.preventDefault()
  // A second Enter while the first one is on its way.
  if (form.ariaBusy !== 'true') void send(form, event.submitter as HTMLButtonElement | null)
})

async function send(form: HTMLFormElement, button: HTMLButtonElement | null) {
  const body = new FormData(form, button)
  const before = new FormData(form)
  // Read from the attributes: a field called "action" or "method" hides the property of the form.
  const say = (name: string) => button?.getAttribute(`form${name}`) ?? form.getAttribute(name)
  const url = say('action') ?? ''
  const method = say('method')?.toLowerCase() ?? 'get'
  const row = read(form, 'optimistic') === 'remove' ? (button ?? form).closest<HTMLElement>('li, tr, article') : null
  const end = (result: ActionResult) => {
    if (row && !result.ok) row.hidden = false
    form.ariaBusy = button && !row ? (button.ariaBusy = null) : null
    emit(form, 'actionend', result)
    // Last, or the event would not reach the document.
    if (row && result.ok) row.remove()
  }

  if (row) row.hidden = true
  emit(form, 'actionstart', { body })

  // With `undo` the request waits until the toast goes away, which it also does when the person leaves the page.
  const message = read(form, 'undo')
  if (message && (await document.querySelector<ToastRegion>('toast-region')?.show(message, 'undo')) === 'undo') {
    return end({ ok: false, undone: true })
  }
  // Busy is a request on its way, not a question that waits for an answer.
  if (!row) form.ariaBusy = button ? (button.ariaBusy = 'true') : 'true'
  let said: { errors?: Errors | null } | undefined
  try {
    const get = method === 'get'
    // The request outlives the page. Browsers refuse that to a large one, such as a photo.
    const size = [...body.values()].reduce(
      (sum, value) => sum + (typeof value === 'string' ? value.length : value.size),
      0,
    )
    const query = new URLSearchParams(
      [...body].map(([name, value]) => [name, typeof value === 'string' ? value : value.name]),
    )
    const response = await fetch(get ? `${url}?${query}` : url, get ? {} : { method, body, keepalive: size < 20_000 })
    // It can be read only once, and the page may want to read it too.
    const copy = response.ok ? undefined : response.clone()
    end({ ok: response.ok, response })
    said = await copy?.json().catch(() => undefined)
  } catch (error) {
    end({ ok: false, error })
  }
  if (said?.errors) blame(form, before, said.errors)
}

type Errors = Record<string, string | string[]>

/** `{"errors": {"email": "Taken"}}` goes to the fields with these names, as an error of the browser does. */
function blame(form: HTMLFormElement, before: FormData, errors: Errors) {
  // What the person has changed since then is not what the server speaks about.
  const now = new FormData(form)
  const same = (name: string) => JSON.stringify(now.getAll(name)) === JSON.stringify(before.getAll(name))
  const fields = ([...form.elements] as Field[]).filter(({ name }) => Object.hasOwn(errors, name) && same(name))
  if (!fields.length) return
  const over = new AbortController()
  const clear = (some: Field[]) => {
    for (const field of some) {
      field.setCustomValidity('')
      validate(field)
    }
  }
  const until = { signal: over.signal, capture: true }
  for (const field of fields) field.setCustomValidity([errors[field.name]].flat()[0] ?? '')
  document.addEventListener(
    'input',
    ({ target }) => {
      const { name } = target as Field
      if ((target as Field).form === form) clear(fields.filter((field) => field.name === name))
    },
    until,
  )
  // Sending again asks the server again. Enter in a field is a click on this button, too.
  document.addEventListener(
    'click',
    ({ target }) => {
      const button = (target as Element).closest('button, input') as HTMLButtonElement | null
      if (button?.form !== form || !/submit|image/.test(button.type)) return
      clear(fields)
      over.abort()
    },
    until,
  )
  form.reportValidity()
}

/* ── autosave: a draft on this device ──────────────────────────────────────────────────────── */

const key = (form: HTMLFormElement) => {
  const names = ['id', 'name', 'action'].map((name) => form.getAttribute(name))
  return `autosave:${location.pathname}:${names.find(Boolean) ?? ''}`
}
const drafts = (form: HTMLFormElement) =>
  ([...form.elements] as Field[]).filter(
    (field) =>
      field.name &&
      !/password|file|hidden|submit|button|reset|image/.test(field.type) &&
      // Not the property: in Firefox it says nothing about a card or a code.
      !/off|password|one-time-code|\bcc-/i.test(field.getAttribute('autocomplete') ?? ''),
  )
const checkable = (field: Field): field is HTMLInputElement => field.type === 'checkbox' || field.type === 'radio'
const mark = (form: HTMLFormElement, state: string) => {
  form.setAttribute(form.hasAttribute('autosave') ? 'autosave' : 'data-autosave', state)
  emit(form, 'autosave', { state })
}

/** Nothing where a private window or a sandboxed frame has no storage. */
const storage = () => {
  try {
    return localStorage
  } catch {
    return
  }
}

const timers = new WeakMap<HTMLFormElement, ReturnType<typeof setTimeout>>()
on('input', ({ target }) => {
  const { form } = target as Field
  if (!form?.matches(either('autosave')) || !drafts(form).includes(target as Field)) return
  clearTimeout(timers.get(form))
  timers.set(
    form,
    setTimeout(() => {
      const store = storage()
      if (!store) return
      const draft = drafts(form).map((field) => (checkable(field) ? field.checked : field.value))
      store.setItem(key(form), JSON.stringify(draft))
      mark(form, 'saved')
    }, 300),
  )
})

// The attribute says how it went, so only an empty one is a form that has just arrived.
attribute('autosave', (form, state, signal) => {
  if (!['', 'true'].includes(state) || !(form instanceof HTMLFormElement)) return
  const restore = () => {
    const draft = JSON.parse(storage()?.getItem(key(form)) ?? 'null') as (string | boolean)[] | null
    if (draft?.length !== drafts(form).length) return
    drafts(form).forEach((field, i) => {
      if (checkable(field)) field.checked = Boolean(draft[i])
      else field.value = String(draft[i])
    })
    mark(form, 'restored')
  }
  // Until the page has loaded, the browser may still put back values of its own.
  if (document.readyState === 'complete') restore()
  else addEventListener('load', restore, { signal })
})

const forget = (form: HTMLFormElement) => {
  if (!form.matches(either('autosave'))) return
  clearTimeout(timers.get(form))
  storage()?.removeItem(key(form))
  mark(form, '')
}
on('reset', ({ target }) => forget(target as HTMLFormElement))
on('actionend' as 'submit', (event) => {
  if ((event as unknown as CustomEvent<ActionResult>).detail.ok) forget(event.target as HTMLFormElement)
})

/* ── errors: the browser's own message, in your element ────────────────────────────────────── */

// `aria-errormessage="id"` names the element. Text you wrote there stays; an empty one gets the
// browser's message, already in the user's language.
const written = new WeakMap<Element, boolean>()
const validate = (field: Field) => {
  const error = document.getElementById(field.getAttribute?.('aria-errormessage') ?? '')
  if (!error) return
  const invalid = field.matches(':user-invalid')
  if (!written.has(error)) written.set(error, error.textContent.trim() !== '')
  if (!written.get(error)) error.textContent = invalid ? field.validationMessage : ''
  field.ariaInvalid = invalid ? 'true' : null
  // Listed only while it shows: a screen reader reads a description even when it is hidden.
  const others = (field.getAttribute('aria-describedby') ?? '').split(' ').filter((id) => id && id !== error.id)
  const ids = invalid ? [...others, error.id] : others
  if (ids.length) field.setAttribute('aria-describedby', ids.join(' '))
  else field.removeAttribute('aria-describedby')
}
on('change', ({ target }) => requestAnimationFrame(() => validate(target as Field)))
on('focusout', ({ target }) => requestAnimationFrame(() => validate(target as Field)), true)
on('input', ({ target }) => (target as Field).ariaInvalid === 'true' && validate(target as Field))
on(
  'invalid',
  (event) => {
    const field = event.target as Field
    if (!field.hasAttribute('aria-errormessage')) return
    // Your element shows the message, so the browser's bubble doesn't. Focus still goes to the first one.
    event.preventDefault()
    requestAnimationFrame(() => validate(field))
    if (field.form?.querySelector(':invalid:not(fieldset)') === field) field.focus()
  },
  true,
)

/* ── <input class="code">: people copy "123 456" and "123-456" ─────────────────────────────── */

on('beforeinput', (event) => {
  const field = event.target as HTMLInputElement
  const { data, cancelable } = event as InputEvent
  if (!data || !cancelable || !field.matches?.('input.code')) return
  const clean = data.normalize('NFKC').replace(field.inputMode === 'numeric' ? /\D/g : /[\s\p{P}]/gu, '')
  if (clean === data) return
  event.preventDefault()
  // Typed for the person, so Ctrl+Z, `maxlength` and `input` work as they do.
  if (clean) document.execCommand('insertText', false, clean)
})

/* ── autosubmit: a field that is full sends its form, without a button ─────────────────────── */

on('input', ({ target }) => {
  const field = target as HTMLInputElement
  const { form, value, maxLength } = field
  if (!form || value.length !== maxLength || read(field, 'autosubmit') === null || form.matches(':invalid')) return
  const go = () => form.requestSubmit()
  // Corrected while the first one was on its way: that one gets its answer first.
  if (form.ariaBusy) form.addEventListener('actionend', go, { once: true })
  else go()
})

/* ── <input type="checkbox" all="name">: one box for all with that name ────────────────────── */

attribute('all', (element, name, signal) => {
  const all = element as HTMLInputElement
  const place = all.form ?? document
  const boxes = () =>
    [...place.querySelectorAll<HTMLInputElement>('input[type="checkbox"]:enabled')].filter((box) => box.name === name)
  const count = () => {
    const each = boxes()
    const on = each.filter((box) => box.checked).length
    all.checked = on > 0 && on === each.length
    all.indeterminate = on > 0 && on < each.length
  }
  let busy = false
  place.addEventListener(
    'change',
    ({ target }) => {
      if (target === all) {
        busy = true
        // A press on each, so whoever listens to one box hears it.
        for (const box of boxes()) if (box.checked !== all.checked) box.click()
        busy = false
      }
      if (!busy) count()
    },
    { signal },
  )
  place.addEventListener('reset', () => setTimeout(count), { signal })
  // Rows come and go.
  const watch = new MutationObserver(count)
  watch.observe(place, { childList: true, subtree: true })
  signal.addEventListener('abort', () => watch.disconnect())
  count()
})

/* ── <output for="id"> shows the value of its control ──────────────────────────────────────── */

on('input', ({ target }) => {
  const { id, value } = target as Field
  if (id)
    document
      .querySelectorAll<HTMLOutputElement>(`output[for~="${CSS.escape(id)}"]`)
      .forEach((output) => (output.value = value))
})

declare global {
  interface HTMLElementEventMap {
    actionstart: CustomEvent<{ body: FormData }>
    actionend: CustomEvent<ActionResult>
    autosave: CustomEvent<{ state: '' | 'saved' | 'restored' }>
  }
}
