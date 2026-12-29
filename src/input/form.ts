import { attribute } from '../build/attribute.ts'
import { first } from '../build/polyfill.ts'
import type { SwipeToast } from '../swipe/toast.ts'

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
  if (event.defaultPrevented || !form.matches('[async], [optimistic], [undo]')) return
  event.preventDefault()
  void send(form, event.submitter as HTMLButtonElement | null)
})

async function send(form: HTMLFormElement, button: HTMLButtonElement | null) {
  const body = new FormData(form, button)
  // Read from the attributes: a field called "action" or "method" hides the property of the form.
  const say = (name: string) => button?.getAttribute(`form${name}`) ?? form.getAttribute(name)
  const url = say('action') ?? ''
  const method = say('method')?.toLowerCase() ?? 'get'
  const row =
    form.getAttribute('optimistic') === 'remove' ? (button ?? form).closest<HTMLElement>('li, tr, article') : null
  const end = (result: ActionResult) => {
    if (row && !result.ok) row.hidden = false
    form.ariaBusy = button && !row ? (button.ariaBusy = null) : null
    emit(form, 'actionend', result)
    // Last, or the event would not reach the document.
    if (row && result.ok) row.remove()
  }

  if (row) row.hidden = true
  else form.ariaBusy = button ? (button.ariaBusy = 'true') : 'true'
  emit(form, 'actionstart', { body })

  // With `undo` the request waits until the toast goes away, which it also does when the person leaves the page.
  const message = form.getAttribute('undo')
  if (message && (await document.querySelector<SwipeToast>('swipe-toast')?.show(message, 'undo')) === 'undo') {
    return end({ ok: false, undone: true })
  }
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
    end({ ok: response.ok, response })
    if (!response.ok) await blame(form, response)
  } catch (error) {
    end({ ok: false, error })
  }
}

/** `{"errors": {"email": "Taken"}}` from the server goes to the fields with these names, as the browser's own errors do. */
async function blame(form: HTMLFormElement, response: Response) {
  const said = (await response
    .clone()
    .json()
    .catch(() => null)) as { errors?: Record<string, string | string[]> } | null
  const fields = ([...form.elements] as Field[]).filter((field) => said?.errors?.[field.name])
  const forget = new AbortController()
  const clear = (field: Field) => field.setCustomValidity('')
  for (const field of fields) {
    field.setCustomValidity(String([said!.errors![field.name]].flat()[0]))
    field.addEventListener('input', () => clear(field), { signal: forget.signal, capture: true })
  }
  // Sending again asks the server again. Enter in a field is a click on this button too.
  form.addEventListener(
    'click',
    ({ target }) => {
      if (!(target as Element).closest('button, input[type="submit"]')) return
      fields.forEach(clear)
      forget.abort()
    },
    { signal: forget.signal, capture: true },
  )
  if (fields.length) form.reportValidity()
}

/* ── autosave: a draft on this device ──────────────────────────────────────────────────────── */

const key = (form: HTMLFormElement) => {
  const names = ['id', 'name', 'action'].map((name) => form.getAttribute(name))
  return `autosave:${location.pathname}:${names.find(Boolean) ?? ''}`
}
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

// The attribute says how it went, so only an empty one is a form that has just arrived.
attribute('autosave', (form, state, signal) => {
  if (state || !(form instanceof HTMLFormElement)) return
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

/* ── <input class="code">: people copy "123 456" and "123-456" ─────────────────────────────── */

on('beforeinput', (event) => {
  const field = event.target as HTMLInputElement
  const { data } = event as InputEvent
  if (!data || !field.matches?.('input.code')) return
  const clean = data.normalize('NFKC').replace(field.inputMode === 'numeric' ? /\D/g : /[\s\p{P}]/gu, '')
  if (clean === data) return
  event.preventDefault()
  // Typed for the person, so Ctrl+Z, `maxlength` and `input` work as they do.
  if (clean) document.execCommand('insertText', false, clean)
})
on('input', ({ target }) => {
  const field = target as HTMLInputElement
  if (field.matches('input.code[autosubmit]') && field.value.length === field.maxLength) field.form?.requestSubmit()
})

/* ── <input type="checkbox" all="name">: one for all of that name ──────────────────────────── */

attribute('all', (element, name, signal) => {
  const all = element as HTMLInputElement
  const boxes = () =>
    ([...(all.form ?? document).querySelectorAll('input[type="checkbox"]:enabled')] as HTMLInputElement[]).filter(
      (box) => box.name === name,
    )
  const count = () => {
    const [on, of] = [boxes().filter((box) => box.checked).length, boxes().length]
    all.checked = on > 0 && on === of
    all.indeterminate = on > 0 && on < of
  }
  const listen = (type: string) =>
    document.addEventListener(
      type,
      ({ target }) => {
        if (target === all) {
          // Every click counts anew, so what was asked for is kept aside.
          const to = all.checked
          for (const box of boxes()) if (box.checked !== to) box.click()
        }
        if (type === 'reset') setTimeout(count)
        else if ((target as Field).name === name) count()
      },
      { signal },
    )
  listen('change')
  listen('reset')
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
