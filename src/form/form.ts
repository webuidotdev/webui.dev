import type { ToastRegion } from '../toast-region/toast-region.ts'

/** What the `actionend` event says about a request. */
export interface ActionResult {
  ok: boolean
  undone?: boolean
  response?: Response
  error?: unknown
}

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement

const on = <K extends keyof DocumentEventMap>(type: K, run: (event: DocumentEventMap[K]) => void, capture = false) =>
  globalThis.document?.addEventListener(type, run, capture)
const emit = (form: Element, type: string, detail: object) =>
  form.dispatchEvent(new CustomEvent(type, { bubbles: true, detail }))

/* ── async, optimistic, undo ───────────────────────────────────────────────────────────────── */

on('submit', (event) => {
  const form = event.target as HTMLFormElement
  if (event.defaultPrevented || !form.matches('[async], [optimistic], [undo]')) return
  event.preventDefault()
  void send(form, event.submitter as HTMLButtonElement | null)
})

async function send(form: HTMLFormElement, button: HTMLButtonElement | null) {
  const body = new FormData(form, button)
  const url = button?.hasAttribute('formaction') ? button.formAction : form.action
  const method = button?.formMethod || form.method
  const row =
    form.getAttribute('optimistic') === 'remove' ? (button ?? form).closest<HTMLElement>('li, tr, article') : null
  const end = (result: ActionResult) => {
    if (row && result.ok) row.remove()
    else if (row) row.hidden = false
    form.ariaBusy = button && !row ? (button.ariaBusy = null) : null
    emit(form, 'actionend', result)
  }

  if (row) row.hidden = true
  else form.ariaBusy = button ? (button.ariaBusy = 'true') : 'true'
  emit(form, 'actionstart', { body })

  // With `undo` the request waits until the toast goes away.
  const message = form.getAttribute('undo')
  if (message && (await document.querySelector<ToastRegion>('toast-region')?.show(message, 'undo')) === 'undo') {
    return end({ ok: false, undone: true })
  }
  try {
    const get = method === 'get'
    const query = new URLSearchParams(
      [...body].map(([name, value]) => [name, typeof value === 'string' ? value : value.name]),
    )
    const response = await fetch(get ? `${url}?${query}` : url, get ? {} : { method, body, keepalive: true })
    end({ ok: response.ok, response })
  } catch (error) {
    end({ ok: false, error })
  }
}

/* ── autosave: a draft on this device ──────────────────────────────────────────────────────── */

const key = (form: HTMLFormElement) => `autosave:${location.pathname}:${form.id || form.getAttribute('name')}`
const drafts = (form: HTMLFormElement) =>
  ([...form.elements] as Field[]).filter(
    ({ name, type, autocomplete }) =>
      name &&
      !/password|file|hidden|submit|button|reset|image/.test(type) &&
      !/off|password|one-time-code|^cc-/.test(autocomplete),
  )
const checkable = (field: Field): field is HTMLInputElement => field.type === 'checkbox' || field.type === 'radio'
const mark = (form: HTMLFormElement, state: string) => {
  form.setAttribute('autosave', state)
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
  if (!form?.hasAttribute('autosave') || !drafts(form).includes(target as Field)) return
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

const restore = () => {
  for (const form of document.querySelectorAll<HTMLFormElement>('form[autosave]')) {
    const draft = JSON.parse(storage()?.getItem(key(form)) ?? 'null') as (string | boolean)[] | null
    if (draft?.length !== drafts(form).length) continue
    drafts(form).forEach((field, i) => {
      if (checkable(field)) field.checked = Boolean(draft[i])
      else field.value = String(draft[i])
    })
    mark(form, 'restored')
  }
}
if (globalThis.document?.readyState === 'complete') restore()
else on('readystatechange', () => document.readyState === 'complete' && restore())

const forget = (form: HTMLFormElement) => {
  if (!form.hasAttribute('autosave')) return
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

/* ── <output for="id"> shows the value of its control ──────────────────────────────────────── */

on('input', ({ target }) => {
  const { id, value } = target as Field
  if (id)
    document
      .querySelectorAll<HTMLOutputElement>(`output[for~="${CSS.escape(id)}"]`)
      .forEach((output) => (output.value = value))
})
