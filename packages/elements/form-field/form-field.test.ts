// Browser-mode tests (Vitest + Playwright: Chromium, Firefox, WebKit, plus the polyfill project).
// Tests never import skins: behavior and accessibility work without CSS.
// Most interaction is dispatched (focus, input, change, blur); a few tests use real typing and Tab.
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { page, userEvent } from 'vitest/browser'
import { expectNoA11yViolations } from '@ui/test/axe'
import { fixture, oneEvent, render } from '@ui/test/fixture'
import { formatMessage } from './format'
import type { FormField } from './schema'

type Field = InstanceType<typeof FormField>
type Detail = { control: HTMLElement; validity: ValidityState | undefined; setMessage(message: string): void }

const email = `
  <form>
    <form-field>
      <label>Email</label>
      <small data-part="hint">We'll send a confirmation link.</small>
      <input name="email" type="email" required autocomplete="email">
      <small data-part="error"></small>
    </form-field>
    <button>Create account</button>
  </form>
`

/** Renders the markup and waits until every form-field in it has started. */
async function setup(html: string) {
  const rendered = render(html)
  const fields = rendered.queryAll<Field>('form-field')
  // A method call on a field whose code is still loading resolves once it has mounted.
  for (const field of fields) await field.checkValidity()
  const field = fields[0]!
  const control = field.querySelector<HTMLInputElement>('input, select, textarea')!
  const error = field.querySelector<HTMLElement>('[data-part="error"]')
  return { ...rendered, field, fields, control, error }
}

const fire = (target: EventTarget, type: string) => target.dispatchEvent(new Event(type, { bubbles: true }))

/** Types a value the way a person would, as far as events go. */
function edit(control: HTMLInputElement | HTMLTextAreaElement, value: string) {
  control.focus()
  control.value = value
  fire(control, 'input')
}

/** Focus leaves the field: a real blur, so `relatedTarget` is empty and the field checks focus afterwards. */
function leave(control: HTMLElement) {
  control.blur()
}

const shown = (field: Field) => field.matches(':state(invalid)')

const quiet = (ms = 350) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Records what the polite live region says during each test. The region clears before every
 * message, so a repeated message is recorded again.
 */
function listenToAnnouncements() {
  const heard: string[] = []
  let observer: MutationObserver | undefined
  beforeEach(async () => {
    // Let messages queued by the previous test land first.
    await quiet(200)
    heard.length = 0
    let last = document.querySelector('[role="status"]')?.textContent ?? ''
    observer = new MutationObserver(() => {
      const text = document.querySelector('[role="status"]')?.textContent ?? ''
      if (text && text !== last) heard.push(text)
      last = text
    })
    observer.observe(document.body, { subtree: true, childList: true, characterData: true })
  })
  afterEach(() => observer?.disconnect())
  return heard
}

// Runs first: the element is still undefined here, so this checks the upgrade path.
describe('before definition', () => {
  test('keeps properties set before upgrade', async () => {
    const field = fixture<Field>(`
      <form-field>
        <label>Name</label>
        <input name="name" required>
        <small data-part="error"></small>
      </form-field>
    `)
    Object.assign(field, { validateOn: 'input', messageValueMissing: 'Enter your full name' })

    await import('./define')
    await field.checkValidity()

    expect(customElements.get('form-field')).toBeDefined()
    expect(field.validateOn).toBe('input')
    expect(field.messageValueMissing).toBe('Enter your full name')
    const control = field.querySelector('input')!
    edit(control, 'A')
    edit(control, '')
    await expect.element(field.querySelector<HTMLElement>('[data-part="error"]')!).toHaveTextContent('Enter your full name')
  })
})

describe('form-field', () => {
  beforeAll(async () => {
    await import('./define')
  })

  describe('properties and attributes', () => {
    test('reads validate-on and the message attributes into properties', async () => {
      const { field } = await setup(`
        <form-field validate-on="submit" message-type-mismatch="Enter an email address like name@example.com">
          <label>Email</label><input type="email"><small data-part="error"></small>
        </form-field>
      `)
      expect(field.validateOn).toBe('submit')
      expect(field.messageTypeMismatch).toBe('Enter an email address like name@example.com')

      field.setAttribute('validate-on', 'input')
      expect(field.validateOn).toBe('input')
      field.removeAttribute('validate-on')
      expect(field.validateOn).toBe('blur')

      // String props don't reflect, like most input properties.
      field.messageValueMissing = 'Enter your email'
      expect(field.hasAttribute('message-value-missing')).toBe(false)
      expect(field.labelCounter).toBe('{count} of {max}')
    })
  })

  describe('wiring', () => {
    test('fills in ids, the label and aria-describedby', async () => {
      const { field, control, error } = await setup(email)
      const label = field.querySelector('label')!
      const hint = field.querySelector<HTMLElement>('[data-part="hint"]')!

      expect(control.id).toMatch(/^form-field-\d+-\d+-control$/)
      expect(label.htmlFor).toBe(control.id)
      expect(hint.id).toMatch(/-hint$/)
      expect(error!.id).toMatch(/-error$/)
      expect(control.getAttribute('aria-describedby')).toBe(`${hint.id} ${error!.id}`)
      await expect.element(control).toHaveAccessibleName('Email')
      await expect.element(control).toHaveAccessibleDescription("We'll send a confirmation link.")
      expect(control.hasAttribute('aria-invalid')).toBe(false)
    })

    test("keeps the author's ids, label and descriptions", async () => {
      const { control } = await setup(`
        <p id="terms">By signing up you accept the terms.</p>
        <form-field>
          <label for="own-email">Email</label>
          <input id="own-email" type="email" aria-describedby="terms">
          <small id="own-hint" data-part="hint">Work address</small>
          <small data-part="error"></small>
          <small data-part="hint">We never share it.</small>
        </form-field>
      `)
      const [, second] = [...document.querySelectorAll<HTMLElement>('[data-part="hint"]')]
      const error = document.querySelector<HTMLElement>('[data-part="error"]')!
      expect(control.id).toBe('own-email')
      expect(control.getAttribute('aria-describedby')).toBe(`terms own-hint ${second!.id} ${error.id}`)
      expect(second!.id).toMatch(/-hint-2$/)
    })

    test('adds the counter to the description, after the hint and error', async () => {
      const { control, field } = await setup(`
        <form-field>
          <label>Bio</label>
          <textarea maxlength="160"></textarea>
          <small data-part="hint">Shown on your profile.</small>
          <small data-part="error"></small>
          <small data-part="counter"></small>
        </form-field>
      `)
      const ids = ['hint', 'error', 'counter'].map((part) => field.querySelector(`[data-part="${part}"]`)!.id)
      expect(control.getAttribute('aria-describedby')).toBe(ids.join(' '))
      await expect.element(control).toHaveAccessibleDescription('Shown on your profile. 0 of 160')
    })

    test('follows parts the author adds and removes later', async () => {
      const { field, control } = await setup(`
        <form-field><label>Name</label><input required><small data-part="error"></small></form-field>
      `)
      const hint = document.createElement('small')
      hint.dataset.part = 'hint'
      hint.textContent = 'As on your passport.'
      field.insertBefore(hint, control)
      const described = () => control.getAttribute('aria-describedby')?.split(' ') ?? []
      await expect.poll(() => !!hint.id && described().includes(hint.id)).toBe(true)
      await expect.element(control).toHaveAccessibleDescription('As on your passport.')

      hint.remove()
      await expect.poll(() => described().includes(hint.id)).toBe(false)
    })

    test('restores its descriptions when a framework rewrites aria-describedby', async () => {
      const { field, control, error } = await setup(email)
      const hint = field.querySelector<HTMLElement>('[data-part="hint"]')!
      control.setAttribute('aria-describedby', 'shipping-note')
      await expect.poll(() => control.getAttribute('aria-describedby')).toBe(`shipping-note ${hint.id} ${error!.id}`)
      control.removeAttribute('aria-describedby')
      await expect.poll(() => control.getAttribute('aria-describedby')).toBe(`${hint.id} ${error!.id}`)
    })

    test('finds a control rendered after the field started', async () => {
      const { field } = await setup(`<form-field><label>City</label><small data-part="error"></small></form-field>`)
      const input = document.createElement('input')
      input.required = true
      field.querySelector('label')!.after(input)
      const error = field.querySelector('[data-part="error"]')!
      await expect.poll(() => !!error.id && input.getAttribute('aria-describedby') === error.id).toBe(true)
      expect(field.matches(':state(required)')).toBe(true)
      await expect.element(input).toHaveAccessibleName('City')
    })
  })

  describe('validation timing', () => {
    test('shows nothing before interaction, even when the control is invalid', async () => {
      const { field, control, error } = await setup(email)
      expect(control.validity.valueMissing).toBe(true)
      expect(shown(field)).toBe(false)
      expect(error!.textContent).toBe('')
      expect(control.hasAttribute('aria-invalid')).toBe(false)

      // Visiting the field without typing is not an interaction.
      control.focus()
      leave(control)
      await expect.poll(() => field.matches(':state(touched)')).toBe(true)
      expect(shown(field)).toBe(false)
    })

    test('reveals the message on blur after an edit, updates it live and clears it', async () => {
      const { field, control, error } = await setup(email)

      edit(control, 'ada')
      expect(shown(field)).toBe(false)
      leave(control)

      await expect.poll(() => shown(field)).toBe(true)
      expect(error!.textContent).toBe(control.validationMessage)
      expect(control.getAttribute('aria-invalid')).toBe('true')
      await expect.element(control).toHaveAccessibleErrorMessage(control.validationMessage)

      // Live after the first reveal: the message follows the value.
      edit(control, '')
      expect(error!.textContent).toBe(control.validationMessage)
      expect(control.validity.valueMissing).toBe(true)

      edit(control, 'ada@example.com')
      expect(shown(field)).toBe(false)
      expect(field.matches(':state(valid)')).toBe(true)
      expect(error!.textContent).toBe('')
      expect(control.hasAttribute('aria-invalid')).toBe(false)
      expect(control.hasAttribute('aria-errormessage')).toBe(false)

      edit(control, 'ada@')
      expect(shown(field)).toBe(true)
    })

    test('reveals while typing with validate-on="input"', async () => {
      const { field, control, error } = await setup(`
        <form-field validate-on="input" message-too-short="Use 12 or more characters">
          <label>Password</label>
          <input type="password" minlength="12" required>
          <small data-part="error"></small>
        </form-field>
      `)
      // minlength only applies to what a person types, so this one types for real.
      await userEvent.click(control)
      await userEvent.keyboard('hunter2')
      expect(control.validity.tooShort).toBe(true)
      expect(shown(field)).toBe(true)
      expect(error!.textContent).toBe('Use 12 or more characters')
      await userEvent.keyboard('-correct-horse')
      expect(shown(field)).toBe(false)
    })

    test('waits for the end of an IME composition with validate-on="input"', async () => {
      const { field, control } = await setup(`
        <form-field validate-on="input">
          <label>Name</label><input type="email"><small data-part="error"></small>
        </form-field>
      `)
      control.focus()
      control.value = 'に'
      control.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true }))
      expect(shown(field)).toBe(false)
      control.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: 'に' }))
      expect(shown(field)).toBe(true)
    })

    test('reveals only on submit with validate-on="submit"', async () => {
      const { field, control, container } = await setup(`
        <form>
          <form-field validate-on="submit"><label>Email</label><input type="email" required><small data-part="error"></small></form-field>
          <button>Send</button>
        </form>
      `)
      edit(control, 'ada')
      leave(control)
      await quiet(50)
      expect(shown(field)).toBe(false)

      container.querySelector('form')!.requestSubmit()
      expect(shown(field)).toBe(true)
      // After the first reveal, it's live.
      edit(control, 'ada@example.com')
      expect(shown(field)).toBe(false)
    })

    test('reveals every invalid field on a failed submit; the browser focuses the first', async () => {
      const { fields, container } = await setup(`
        <form>
          <form-field><label>Name</label><input required><small data-part="error"></small></form-field>
          <form-field><label>Email</label><input type="email" required><small data-part="error"></small></form-field>
          <form-field><label>Company</label><input><small data-part="error"></small></form-field>
          <button>Send</button>
        </form>
      `)
      const submitted = vi.fn((event: Event) => event.preventDefault())
      const form = container.querySelector('form')!
      form.addEventListener('submit', submitted)
      form.requestSubmit()

      expect(submitted).not.toHaveBeenCalled()
      expect(fields.map(shown)).toEqual([true, true, false])
      await expect.poll(() => document.activeElement).toBe(fields[0]!.querySelector('input'))
      // Firefox keeps its validation bubble up until the field loses focus, over later tests' clicks.
      fields[0]!.querySelector('input')!.blur()
    })

    test("checkValidity() on the form or the control checks quietly: nobody's used these fields yet", async () => {
      const { fields, container } = await setup(`
        <form>
          <form-field><label>Name</label><input required><small data-part="error"></small></form-field>
          <form-field><label>Email</label><input type="email" required><small data-part="error"></small></form-field>
          <button>Send</button>
        </form>
      `)
      const form = container.querySelector('form')!
      // A common idiom: enable something once the whole form is valid.
      form.addEventListener('input', () => form.checkValidity())
      expect(form.checkValidity()).toBe(false)
      expect(fields[1]!.querySelector('input')!.checkValidity()).toBe(false)
      edit(fields[0]!.querySelector('input')!, 'A')
      expect(fields.map(shown)).toEqual([false, false])
      expect(fields[1]!.querySelector('input')!.hasAttribute('aria-invalid')).toBe(false)
      expect(document.activeElement).toBe(fields[0]!.querySelector('input'))

      // A submit attempt still reveals every invalid field. (No browser bubble: in Firefox it can
      // swallow the next test's first click.)
      form.addEventListener('invalid', (event) => event.preventDefault(), true)
      form.addEventListener('submit', (event) => event.preventDefault())
      form.requestSubmit()
      expect(fields.map(shown)).toEqual([false, true])
    })

    test('reveals on change for selects and checkboxes', async () => {
      const { fields } = await setup(`
        <form-field>
          <label>Size</label>
          <select required><option value="">Choose a size</option><option>Small</option><option>Large</option></select>
          <small data-part="error"></small>
        </form-field>
        <form-field>
          <label><input type="checkbox" required checked> I accept the terms</label>
          <small data-part="error"></small>
        </form-field>
      `)
      const [sizeField, termsField] = fields as [Field, Field]
      const select = sizeField.querySelector('select')!
      select.value = 'Small'
      fire(select, 'change')
      expect(sizeField.matches(':state(valid)')).toBe(true)
      select.value = ''
      fire(select, 'change')
      expect(shown(sizeField)).toBe(true)

      const checkbox = termsField.querySelector('input')!
      checkbox.click()
      expect(checkbox.checked).toBe(false)
      expect(shown(termsField)).toBe(true)
      expect(checkbox.getAttribute('aria-invalid')).toBe('true')
    })

    test('ignores the window losing focus while the field keeps it', async () => {
      const { field, control } = await setup(email)
      edit(control, 'ada')
      // What switching apps looks like: focusout without a related target, focus stays put.
      control.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null }))
      await quiet(50)
      expect(document.activeElement).toBe(control)
      expect(shown(field)).toBe(false)
    })

    test('treats the field as one unit: moving focus inside it is not leaving', async () => {
      const { field, control } = await setup(`
        <form-field>
          <label>Email</label>
          <input type="email" required>
          <button type="button">Paste from clipboard</button>
          <small data-part="error"></small>
        </form-field>
      `)
      edit(control, 'abc')
      field.querySelector('button')!.focus()
      await quiet(50)
      expect(shown(field)).toBe(false)
      field.querySelector('button')!.blur()
      await expect.poll(() => shown(field)).toBe(true)
    })

    test('with real typing and Tab', async () => {
      const { field, control } = await setup(`
        <form>
          <form-field><label>Email</label><input type="email" required><small data-part="error"></small></form-field>
          <form-field><label>Name</label><input required><small data-part="error"></small></form-field>
        </form>
      `)
      await userEvent.click(control)
      await userEvent.keyboard('ada')
      expect(shown(field)).toBe(false)
      await userEvent.tab()
      await expect.poll(() => shown(field)).toBe(true)
      await expect.element(page.getByRole('textbox', { name: 'Email' })).toHaveAttribute('aria-invalid', 'true')

      await userEvent.click(control)
      await userEvent.keyboard('@example.com')
      await expect.poll(() => shown(field)).toBe(false)
    })

    test('resets with its form', async () => {
      const { field, control, error, container } = await setup(email)
      edit(control, 'ada')
      leave(control)
      await expect.poll(() => shown(field)).toBe(true)

      container.querySelector('form')!.reset()
      await expect.poll(() => shown(field)).toBe(false)
      expect(error!.textContent).toBe('')
      expect(field.matches(':state(touched)')).toBe(false)
      expect(control.hasAttribute('aria-invalid')).toBe(false)

      // Pristine again: an edit alone doesn't reveal.
      edit(control, 'x')
      expect(shown(field)).toBe(false)
    })

    test('keeps its message when a listener cancels the reset', async () => {
      const { field, control, container } = await setup(email)
      const form = container.querySelector('form')!
      edit(control, '')
      leave(control)
      await expect.poll(() => shown(field)).toBe(true)
      form.addEventListener('reset', (event) => event.preventDefault())
      form.reset()
      await quiet(50)
      expect(shown(field)).toBe(true)
      expect(field.matches(':state(touched)')).toBe(true)
      expect(control.getAttribute('aria-invalid')).toBe('true')
    })

    test('reveals after a press ends, so a click just below the field lands', async () => {
      // Test-only layout: the error takes room once it has text, like the skin does.
      const sheet = new CSSStyleSheet()
      sheet.replaceSync('[data-part="error"] { display: block; } [data-part="error"]:empty { display: none; }')
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
      try {
        const { fields, control } = await setup(`
          <form>
            <form-field><label>Email</label><input type="email" required><small data-part="error"></small></form-field>
            <form-field><label><input type="checkbox" name="news"> Send me news</label><small data-part="error"></small></form-field>
            <button type="button">Next</button>
          </form>
        `)
        const [emailField, newsField] = fields as [Field, Field]
        const checkbox = newsField.querySelector('input')!
        const button = newsField.parentElement!.querySelector<HTMLButtonElement>('button[type="button"]')!
        const clicked = vi.fn()
        button.addEventListener('click', clicked)

        await userEvent.click(control)
        await userEvent.keyboard('x')
        await userEvent.click(newsField.querySelector('label')!)
        await expect.poll(() => shown(emailField)).toBe(true)
        expect(checkbox.checked).toBe(true)

        // Pristine again, then the same with a button.
        control.form!.reset()
        await expect.poll(() => shown(emailField)).toBe(false)
        await userEvent.click(control)
        await userEvent.keyboard('y')
        await userEvent.click(button)
        await expect.poll(() => shown(emailField)).toBe(true)
        expect(clicked).toHaveBeenCalledTimes(1)
      } finally {
        document.adoptedStyleSheets = document.adoptedStyleSheets.filter((item) => item !== sheet)
      }
    })
  })

  describe('messages', () => {
    test('uses the message attributes for each failed constraint', async () => {
      const { field, control, error } = await setup(`
        <form-field
          message-value-missing="Enter your email address"
          message-type-mismatch="Enter an email address like name@example.com">
          <label>Email</label><input type="email" required><small data-part="error"></small>
        </form-field>
      `)
      await field.reportValidity()
      expect(error!.textContent).toBe('Enter your email address')
      edit(control, 'ada')
      expect(error!.textContent).toBe('Enter an email address like name@example.com')

      field.messageTypeMismatch = 'Use the address you sign in with'
      await expect.element(error!).toHaveTextContent('Use the address you sign in with')
    })

    test("falls back to the author's own error text, then the browser's message", async () => {
      const { fields } = await setup(`
        <form-field><label>Code</label><input required pattern="[0-9]{6}"><small data-part="error">Enter the 6-digit code from the email</small></form-field>
        <form-field message-pattern-mismatch="Use digits only"><label>Code</label><input required pattern="[0-9]{6}"><small data-part="error">Enter the 6-digit code</small></form-field>
      `)
      const [first, second] = fields as [Field, Field]
      const firstError = first.querySelector('[data-part="error"]')!
      // Hidden until revealed: the element owns the text of the error part.
      expect(firstError.textContent).toBe('')
      await first.reportValidity()
      expect(firstError.textContent).toBe('Enter the 6-digit code from the email')

      const input = second.querySelector('input')!
      edit(input, 'abc')
      await second.reportValidity()
      expect(second.querySelector('[data-part="error"]')!.textContent).toBe('Use digits only')
      edit(input, '')
      expect(second.querySelector('[data-part="error"]')!.textContent).toBe('Enter the 6-digit code')
    })

    test("shows the author's own setCustomValidity() message", async () => {
      const { field, control, error } = await setup(email)
      control.value = 'ada@example.com'
      control.setCustomValidity('This address is on the block list')
      await field.reportValidity()
      expect(error!.textContent).toBe('This address is on the block list')
      // The author's custom validity is theirs: the element never clears it.
      edit(control, 'ada@example.org')
      expect(control.validity.customError).toBe(true)
    })
  })

  describe('validate event', () => {
    test('bubbles, is composed and cancelable, and carries the control and its validity', async () => {
      const { field, control, container } = await setup(email)
      const validated = oneEvent<CustomEvent<Detail>>(container, 'validate')
      edit(control, 'ada')
      const event = await validated
      expect(event).toBeInstanceOf(CustomEvent)
      expect(event.bubbles).toBe(true)
      expect(event.composed).toBe(true)
      expect(event.cancelable).toBe(true)
      expect(event.target).toBe(field)
      expect(event.detail.control).toBe(control)
      expect(event.detail.validity).toBe(control.validity)
      expect(typeof event.detail.setMessage).toBe('function')
    })

    test('setMessage() reports a custom error that blocks the submit', async () => {
      const { field, container } = await setup(`
        <form>
          <form-field><label>Username</label><input name="username" required><small data-part="error"></small></form-field>
          <button>Sign up</button>
        </form>
      `)
      const taken = new Set(['ada', 'grace'])
      field.addEventListener('validate', (event) => {
        const { control, setMessage } = (event as CustomEvent<Detail>).detail
        const value = (control as HTMLInputElement).value.trim().toLowerCase()
        if (taken.has(value)) setMessage('That username is taken. Try another.')
      })
      const control = field.querySelector('input')!
      edit(control, 'Ada')
      expect(control.validity.customError).toBe(true)
      expect(control.validationMessage).toBe('That username is taken. Try another.')

      const submitted = vi.fn((event: Event) => event.preventDefault())
      container.querySelector('form')!.addEventListener('submit', submitted)
      container.querySelector('form')!.requestSubmit()
      expect(submitted).not.toHaveBeenCalled()
      expect(field.querySelector('[data-part="error"]')!.textContent).toBe('That username is taken. Try another.')

      edit(control, 'ada-lovelace')
      expect(control.validity.valid).toBe(true)
      expect(shown(field)).toBe(false)
      container.querySelector('form')!.requestSubmit()
      expect(submitted).toHaveBeenCalledOnce()
    })

    test('setMessage() replaces the message of a failed constraint', async () => {
      const { field, control, error } = await setup(email)
      field.addEventListener('validate', (event) => {
        const { validity, setMessage } = (event as CustomEvent<Detail>).detail
        if (validity?.typeMismatch) setMessage('Check the address for typos')
      })
      edit(control, 'ada')
      await field.reportValidity()
      expect(error!.textContent).toBe('Check the address for typos')
    })

    test('canceling it leaves the message on screen as it is', async () => {
      const { field, control, error } = await setup(email)
      edit(control, 'ada')
      await field.reportValidity()
      const message = error!.textContent
      expect(message).not.toBe('')

      const hold = (event: Event) => event.preventDefault()
      field.addEventListener('validate', hold)
      edit(control, 'ada@example.com')
      expect(error!.textContent).toBe(message)
      expect(shown(field)).toBe(true)

      field.removeEventListener('validate', hold)
      await field.checkValidity()
      expect(shown(field)).toBe(false)
    })

    test('a handler that updates the hint runs once per check, never in a loop', async () => {
      const { field, control } = await setup(`
        <form-field>
          <label>Username</label>
          <input required>
          <small data-part="hint">Your page: example.com/<span data-preview>you</span></small>
          <ul data-part="hint"><li data-rule="length">3 or more characters</li></ul>
          <small data-part="error"></small>
        </form-field>
      `)
      const preview = field.querySelector('[data-preview]')!
      const rule = field.querySelector<HTMLElement>('[data-rule]')!
      let checks = 0
      field.addEventListener('validate', (event) => {
        checks++
        const value = ((event as CustomEvent<Detail>).detail.control as HTMLInputElement).value
        preview.textContent = value || 'you'
        rule.dataset.met = String(value.length >= 3)
        // Rebuilding elements inside a hint is a markup change the field looks at, once.
        rule.replaceChildren(document.createElement('span'), '3 or more characters')
      })
      edit(control, 'ada')
      await quiet(100)
      expect(checks).toBe(1)
      expect(preview.textContent).toBe('ada')
    })

    test('checks again right before the form is sent, so a listener added later still blocks it', async () => {
      const { field, control, container } = await setup(`
        <form>
          <form-field><label>Username</label><input name="username" value="ada"><small data-part="error"></small></form-field>
          <button>Sign up</button>
        </form>
      `)
      const form = container.querySelector('form')!
      const submitted = vi.fn((event: Event) => event.preventDefault())
      form.addEventListener('submit', submitted)
      const taken = (event: Event) => (event as CustomEvent<Detail>).detail.setMessage('ada is taken')
      field.addEventListener('validate', taken)

      form.requestSubmit()
      expect(submitted).not.toHaveBeenCalled()
      await expect.poll(() => shown(field)).toBe(true)
      expect(field.querySelector('[data-part="error"]')!.textContent).toBe('ada is taken')
      await expect.poll(() => document.activeElement).toBe(control)
      expect(submitted).not.toHaveBeenCalled()

      // Once the rule passes (and the field has checked again), the form is sent.
      field.removeEventListener('validate', taken)
      await field.checkValidity()
      form.requestSubmit()
      expect(submitted).toHaveBeenCalledTimes(1)

      // novalidate forms are the author's to check, as with native constraints.
      field.addEventListener('validate', taken)
      form.noValidate = true
      form.requestSubmit()
      expect(submitted).toHaveBeenCalledTimes(2)
    })

    test('setMessage() only works during the event', async () => {
      const { field, control } = await setup(email)
      let later: ((message: string) => void) | undefined
      field.addEventListener('validate', (event) => (later = (event as CustomEvent<Detail>).detail.setMessage), { once: true })
      edit(control, 'ada@example.com')
      later?.('Too late')
      expect(control.validity.valid).toBe(true)
    })
  })

  describe('aria-invalid', () => {
    test('is set on the control only while the message shows', async () => {
      const { field, control } = await setup(email)
      expect(control.hasAttribute('aria-invalid')).toBe(false)
      await field.reportValidity()
      expect(control.getAttribute('aria-invalid')).toBe('true')
      edit(control, 'ada@example.com')
      expect(control.hasAttribute('aria-invalid')).toBe(false)
    })

    test('shows errors rendered by the server until the value changes', async () => {
      const { field, control, error, container } = await setup(`
        <form>
          <form-field>
            <label>Email</label>
            <input type="email" required value="ada@example.com" aria-invalid="true">
            <small data-part="error">This email is already registered. Sign in instead.</small>
          </form-field>
          <button>Create account</button>
        </form>
      `)
      expect(shown(field)).toBe(true)
      expect(error!.textContent).toBe('This email is already registered. Sign in instead.')
      expect(control.getAttribute('aria-errormessage')).toBe(error!.id)
      // It blocks the same value from being sent again.
      expect(control.validity.customError).toBe(true)
      expect(container.querySelector('form')!.checkValidity()).toBe(false)

      edit(control, 'ada@example.org')
      expect(control.validity.valid).toBe(true)
      expect(shown(field)).toBe(false)
      // Revealed already: the field is live now.
      edit(control, '')
      expect(shown(field)).toBe(true)
    })
  })

  describe('announcements', () => {
    const heard = listenToAnnouncements()

    test('announces a revealed message once, with the field name once focus has moved on', async () => {
      const { control } = await setup(email)
      edit(control, 'ada')
      leave(control)
      const expected = `Email: ${control.validationMessage}`
      await expect.poll(() => heard).toContain(expected)

      // Live updates of the same message, and leaving again, stay quiet.
      edit(control, 'ada')
      leave(control)
      edit(control, 'ada2')
      leave(control)
      await quiet()
      expect(heard.filter((text) => text === expected)).toHaveLength(1)

      // Fixed, then broken again and committed: a new reveal, announced again.
      edit(control, 'ada@example.com')
      edit(control, 'ada')
      leave(control)
      await quiet()
      expect(heard.filter((text) => text === expected)).toHaveLength(2)
    })

    test('stays quiet on a failed submit: focus moves to the first invalid field', async () => {
      const { container } = await setup(email)
      container.querySelector('form')!.requestSubmit()
      await quiet()
      expect(heard).toEqual([])
    })

    test('stays quiet when a click on submit leaves an edited field', async () => {
      const { fields, container } = await setup(`
        <form>
          <form-field><label>Name</label><input required><small data-part="error"></small></form-field>
          <form-field><label>Email</label><input type="email" required><small data-part="error"></small></form-field>
          <button>Send</button>
        </form>
      `)
      const input = fields[1]!.querySelector('input')!
      await userEvent.click(input)
      await userEvent.keyboard('ab')
      await userEvent.click(container.querySelector('button')!)
      await expect.poll(() => fields.map(shown)).toEqual([true, true])
      await quiet()
      expect(heard).toEqual([])
    })

    test('announces without the name while focus is in the field', async () => {
      const { control } = await setup(`
        <form-field validate-on="input" message-type-mismatch="Enter an email address like name@example.com">
          <label>Email</label><input type="email"><small data-part="error"></small>
        </form-field>
      `)
      edit(control, 'a')
      await expect.poll(() => heard).toContain('Enter an email address like name@example.com')
    })

    test('only announces when the error part is missing, and warns in development', async () => {
      const warning = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const { field, control, container } = await setup(`
        <form><form-field><label>Name</label><input required></form-field><button>Send</button></form>
      `)
      await expect.poll(() => warning.mock.calls.some(([message]) => String(message).includes('error'))).toBe(true)
      warning.mockRestore()

      container.querySelector('form')!.requestSubmit()
      expect(control.getAttribute('aria-invalid')).toBe('true')
      expect(control.hasAttribute('aria-errormessage')).toBe(false)
      expect(shown(field)).toBe(true)
      await expect.poll(() => heard).toContain(`Name: ${control.validationMessage}`)
    })
  })

  describe('counter', () => {
    const heard = listenToAnnouncements()

    test('shows "n of max" and announces the limit as it nears and when reached', async () => {
      const { field, control } = await setup(`
        <form-field>
          <label>Message</label>
          <textarea maxlength="20"></textarea>
          <small data-part="error"></small>
          <small data-part="counter"></small>
        </form-field>
      `)
      const counter = field.querySelector('[data-part="counter"]')!
      expect(counter.textContent).toBe('0 of 20')

      edit(control, 'Hello')
      expect(counter.textContent).toBe('5 of 20')
      expect(field.matches(':state(near-limit)')).toBe(false)

      edit(control, 'Hello there, friend')
      expect(counter.textContent).toBe('19 of 20')
      expect(field.matches(':state(near-limit)')).toBe(true)
      await expect.poll(() => heard).toContain('1 character left')

      edit(control, 'Hello there, friends')
      expect(field.matches(':state(at-limit)')).toBe(true)
      expect(field.matches(':state(near-limit)')).toBe(false)
      await expect.poll(() => heard).toContain('0 characters left')

      // Deleting goes quietly; the threshold counts again once crossed anew.
      edit(control, 'Hello')
      expect(field.matches(':state(at-limit)')).toBe(false)
      await quiet()
      expect(heard).toEqual(['1 character left', '0 characters left'])
    })

    test('counts in UTF-16 code units, like maxlength', async () => {
      const { field, control } = await setup(`
        <form-field><label>Status</label><input maxlength="10"><small data-part="error"></small><small data-part="counter"></small></form-field>
      `)
      edit(control, 'Hi 👋')
      expect(field.querySelector('[data-part="counter"]')!.textContent).toBe('5 of 10')
    })

    test('formats numbers and plurals for the language of the page', async () => {
      const { field, control } = await setup(`
        <div lang="uk">
          <form-field
            label-counter="{count} з {max}"
            label-remaining="{remaining, plural, one {Залишився # символ} few {Залишилося # символи} many {Залишилося # символів} other {Залишилося # символу}}">
            <label>Відгук</label>
            <textarea maxlength="2000"></textarea>
            <small data-part="error"></small>
            <small data-part="counter"></small>
          </form-field>
        </div>
      `)
      const counter = field.querySelector('[data-part="counter"]')!
      const grouped = new Intl.NumberFormat('uk').format(2000)
      expect(counter.textContent).toBe(`0 з ${grouped}`)
      edit(control, 'x'.repeat(1997))
      await expect.poll(() => heard).toContain('Залишилося 3 символи')
      expect(counter.textContent).toBe(`${new Intl.NumberFormat('uk').format(1997)} з ${grouped}`)
    })

    test('updates after a value set from script once focus comes back, and after a reset', async () => {
      const { field, control, container } = await setup(`
        <form>
          <form-field><label>Title</label><input maxlength="40" value="Draft"><small data-part="error"></small><small data-part="counter"></small></form-field>
        </form>
      `)
      const counter = field.querySelector('[data-part="counter"]')!
      expect(counter.textContent).toBe('5 of 40')
      control.value = 'A longer title'
      control.focus()
      expect(counter.textContent).toBe('14 of 40')
      container.querySelector('form')!.reset()
      await expect.poll(() => counter.textContent).toBe('5 of 40')
    })

    test('the message formatter follows ICU plural rules', () => {
      const rule = '{n, plural, =0 {No characters left} one {# character left} other {# characters left}}'
      expect(formatMessage(rule, { n: 0 }, 'en')).toBe('No characters left')
      expect(formatMessage(rule, { n: 1 }, 'en')).toBe('1 character left')
      expect(formatMessage(rule, { n: 1500 }, 'en')).toBe('1,500 characters left')
      expect(formatMessage('{count} of {max}', { count: 12, max: 280 }, 'ar-EG')).toBe(
        `${new Intl.NumberFormat('ar-EG').format(12)} of ${new Intl.NumberFormat('ar-EG').format(280)}`,
      )
      expect(formatMessage('{missing} stays', { n: 1 })).toBe('{missing} stays')
      expect(formatMessage('{n, select, other {x}} stays', { n: 1 })).toBe('{n, select, other {x}} stays')
      expect(formatMessage('{n, plural, one {{n} file} other {{n} files}}', { n: 3 }, 'en')).toBe('3 files')
      expect(formatMessage('{n, plural, one {# символ} few {# символи} many {# символів} other {# символу}}', { n: 22 }, 'uk')).toBe('22 символи')
      expect(formatMessage('{n}', { n: 5 }, 'not a language!')).toBe('5')
    })
  })

  describe('states', () => {
    test('required, disabled and touched follow the control', async () => {
      const { field, control, container } = await setup(`
        <form><fieldset><legend>Account</legend>
          <form-field><label>Email</label><input type="email" required><small data-part="error"></small></form-field>
        </fieldset></form>
      `)
      expect(field.matches(':state(required)')).toBe(true)
      control.required = false
      await expect.poll(() => field.matches(':state(required)')).toBe(false)

      expect(field.matches(':state(disabled)')).toBe(false)
      container.querySelector('fieldset')!.disabled = true
      await expect.poll(() => field.matches(':state(disabled)')).toBe(true)
      control.required = true
      // A disabled control isn't validated, so nothing shows.
      expect(await field.reportValidity()).toBe(true)
      expect(shown(field)).toBe(false)

      container.querySelector('fieldset')!.disabled = false
      await expect.poll(() => field.matches(':state(disabled)')).toBe(false)
      control.focus()
      leave(control)
      await expect.poll(() => field.matches(':state(touched)')).toBe(true)
    })

    test('is ready only after the first frames, so errors already on the page never animate in', async () => {
      const field = fixture<Field>('<form-field><label>Name</label><input><small data-part="error"></small></form-field>')
      await field.checkValidity()
      expect(field.matches(':state(ready)')).toBe(false)
      await expect.poll(() => field.matches(':state(ready)')).toBe(true)
    })
  })

  describe('methods', () => {
    test('checkValidity() checks quietly; reportValidity() reveals without moving focus', async () => {
      const { field, control, error } = await setup(email)
      const outside = document.createElement('button')
      document.body.append(outside)
      outside.focus()

      expect(await field.checkValidity()).toBe(false)
      expect(shown(field)).toBe(false)

      expect(await field.reportValidity()).toBe(false)
      expect(shown(field)).toBe(true)
      expect(error!.textContent).toBe(control.validationMessage)
      expect(document.activeElement).toBe(outside)
      outside.remove()

      control.value = 'ada@example.com'
      expect(await field.checkValidity()).toBe(true)
      expect(shown(field)).toBe(false)
    })
  })

  describe('controls', () => {
    test('works with a textarea', async () => {
      const { field, control } = await setup(`
        <form-field message-value-missing="Tell us what happened">
          <label>What happened?</label>
          <textarea required maxlength="500"></textarea>
          <small data-part="error"></small>
          <small data-part="counter"></small>
        </form-field>
      `)
      expect(control.localName).toBe('textarea')
      edit(control, 'It broke')
      edit(control, '')
      leave(control)
      await expect.poll(() => field.querySelector('[data-part="error"]')!.textContent).toBe('Tell us what happened')
      await expect.element(page.getByRole('textbox', { name: 'What happened?' })).toHaveAttribute('aria-invalid', 'true')
    })

    test('finds the select inside select-picker', async () => {
      const { field, control } = await setup(`
        <form-field message-value-missing="Choose a country">
          <label>Country</label>
          <select-picker>
            <select name="country" required>
              <option value="">Choose a country</option>
              <option value="ua">Ukraine</option>
              <option value="pt">Portugal</option>
            </select>
          </select-picker>
          <small data-part="error"></small>
        </form-field>
      `)
      expect(control.localName).toBe('select')
      expect(field.querySelector('label')!.htmlFor).toBe(control.id)
      await expect.element(control).toHaveAccessibleName('Country')
      ;(control as unknown as HTMLSelectElement).value = 'ua'
      fire(control, 'change')
      ;(control as unknown as HTMLSelectElement).value = ''
      fire(control, 'change')
      expect(field.querySelector('[data-part="error"]')!.textContent).toBe('Choose a country')
      expect(control.getAttribute('aria-invalid')).toBe('true')
    })

    test('works with select-picker defined', async () => {
      const definitions = import.meta.glob('../select-picker/define.ts')
      const load = definitions['../select-picker/define.ts']
      // select-picker ships in this wave; until its folder has a define.ts there is nothing to load.
      if (!load) return
      await load()
      const { field, control } = await setup(`
        <form-field message-value-missing="Choose a country">
          <label>Country</label>
          <select-picker>
            <select name="country" required><option value="">Choose a country</option><option value="ua">Ukraine</option></select>
          </select-picker>
          <small data-part="error"></small>
        </form-field>
      `)
      await field.reportValidity()
      expect(control.getAttribute('aria-invalid')).toBe('true')
      expect(field.querySelector('[data-part="error"]')!.textContent).toBe('Choose a country')
    })

    test('uses the validity of a form-associated element and wires the input inside it', async () => {
      class TestPicker extends HTMLElement {
        static formAssociated = true
        readonly internals = this.attachInternals()
        get validity() {
          return this.internals.validity
        }
        get validationMessage() {
          return this.internals.validationMessage
        }
        get willValidate() {
          return this.internals.willValidate
        }
        get form() {
          return this.internals.form
        }
        connectedCallback() {
          const input = this.querySelector('input')!
          const update = () => {
            if (input.value) this.internals.setValidity({})
            else this.internals.setValidity({ valueMissing: true }, 'Pick a city', input)
            this.internals.setFormValue(input.value)
          }
          input.addEventListener('input', update)
          update()
        }
      }
      if (!customElements.get('test-picker')) customElements.define('test-picker', TestPicker)

      const { field, container } = await setup(`
        <form>
          <form-field>
            <label for="city">City</label>
            <test-picker required><input id="city" role="combobox" aria-expanded="false"></test-picker>
            <small data-part="error"></small>
          </form-field>
          <button>Send</button>
        </form>
      `)
      const input = container.querySelector<HTMLInputElement>('#city')!
      expect(field.matches(':state(required)')).toBe(true)
      expect(input.getAttribute('aria-describedby')).toBe(field.querySelector('[data-part="error"]')!.id)

      container.querySelector('form')!.requestSubmit()
      expect(shown(field)).toBe(true)
      expect(field.querySelector('[data-part="error"]')!.textContent).toBe('Pick a city')
      expect(input.getAttribute('aria-invalid')).toBe('true')
      expect(container.querySelector('test-picker')!.hasAttribute('aria-invalid')).toBe(false)

      edit(input, 'Lviv')
      expect(shown(field)).toBe(false)
    })

    test('describes every radio of a group and reveals the group on submit', async () => {
      const { field, container } = await setup(`
        <form>
          <form-field message-value-missing="Choose a plan">
            <fieldset>
              <legend>Plan</legend>
              <label><input type="radio" name="plan" value="free" required> Free</label>
              <label><input type="radio" name="plan" value="pro"> Pro</label>
            </fieldset>
            <small data-part="error"></small>
          </form-field>
          <button>Continue</button>
        </form>
      `)
      const radios = [...container.querySelectorAll<HTMLInputElement>('input[type="radio"]')]
      const error = field.querySelector('[data-part="error"]')!
      for (const radio of radios) expect(radio.getAttribute('aria-describedby')).toBe(error.id)
      // The wrapping labels stay as they are.
      expect(container.querySelectorAll('label[for]')).toHaveLength(0)

      container.querySelector('form')!.requestSubmit()
      expect(error.textContent).toBe('Choose a plan')
      for (const radio of radios) expect(radio.getAttribute('aria-invalid')).toBe('true')

      radios[1]!.click()
      expect(shown(field)).toBe(false)
      for (const radio of radios) expect(radio.hasAttribute('aria-invalid')).toBe(false)
    })
  })

  describe('lifecycle', () => {
    test('keeps its state across a move within the same task', async () => {
      const { field, control, container } = await setup(email)
      await field.reportValidity()
      field.remove()
      container.append(field)
      await quiet(20)
      expect(shown(field)).toBe(true)
      expect(control.getAttribute('aria-invalid')).toBe('true')
    })

    test('gives the markup back when removed, and wires it again when inserted', async () => {
      const { field, control, error, container } = await setup(`
        <form-field>
          <label>Code</label>
          <input required aria-describedby="help">
          <small data-part="error">Enter the code from the email</small>
          <small data-part="counter">Up to 6 digits</small>
        </form-field>
        <p id="help">Check your spam folder.</p>
      `)
      control.maxLength = 6
      await field.reportValidity()
      expect(error!.textContent).toBe('Enter the code from the email')

      field.remove()
      await quiet(20)
      expect(control.getAttribute('aria-describedby')).toBe('help')
      expect(control.hasAttribute('aria-invalid')).toBe(false)
      expect(control.hasAttribute('aria-errormessage')).toBe(false)
      expect(error!.textContent).toBe('Enter the code from the email')
      expect(field.querySelector('[data-part="counter"]')!.textContent).toBe('Up to 6 digits')

      container.prepend(field)
      await field.checkValidity()
      expect(control.getAttribute('aria-describedby')).toBe(`help ${error!.id} ${field.querySelector('[data-part="counter"]')!.id}`)
      expect(shown(field)).toBe(false)
      expect(error!.textContent).toBe('')
      expect(field.querySelector('[data-part="counter"]')!.textContent).toBe('0 of 6')
    })
  })

  describe('the validated-form pattern', () => {
    test('lists the messages in a summary that takes focus, links to each field and shows a busy button', async () => {
      const { default: html } = await import('../../../registry/items/validated-form/validated-form.html?raw')
      const { container, fields } = await setup(html)
      // The recipe enhances the forms on the page when it loads (a plain script, loaded untyped).
      const [recipe] = Object.values(import.meta.glob('../../../registry/items/validated-form/validated-form.js'))
      await recipe!()
      const form = container.querySelector('form')!
      const summary = container.querySelector<HTMLElement>('.error-summary')!

      // A quiet check while typing (to enable something, say) is no failed submit.
      form.addEventListener('input', () => form.checkValidity())
      const name = container.querySelector<HTMLInputElement>('#account-name')!
      edit(name, 'A')
      await quiet(50)
      expect(summary.hidden).toBe(true)
      expect(document.activeElement).toBe(name)
      expect(fields.some(shown)).toBe(false)
      edit(name, '')

      form.requestSubmit()
      await expect.poll(() => summary.hidden).toBe(false)
      expect(document.activeElement).toBe(summary)
      expect(fields.every(shown)).toBe(true)
      const links = [...summary.querySelectorAll('a')]
      expect(links.map((link) => link.textContent)).toEqual([
        'Enter your full name',
        'Enter your email address',
        'Choose a password',
        'Accept the terms to create your account',
      ])
      await expect.element(summary).toHaveAccessibleName('There is a problem')
      await expectNoA11yViolations(container)

      links[1]!.click()
      expect(document.activeElement).toBe(container.querySelector('#account-email'))

      // A valid submit hides the summary; the button shows the spinner while the form is sent.
      edit(container.querySelector<HTMLInputElement>('#account-name')!, 'Ada Lovelace')
      edit(container.querySelector<HTMLInputElement>('#account-email')!, 'ada@example.com')
      edit(container.querySelector<HTMLInputElement>('#account-password')!, 'correct horse battery staple')
      container.querySelector<HTMLInputElement>('#account-terms')!.click()
      // `method="dialog"` outside a dialog submits nowhere, so the test page stays put.
      form.setAttribute('method', 'dialog')
      const button = container.querySelector<HTMLButtonElement>('button[type="submit"]')!
      form.requestSubmit(button)
      expect(summary.hidden).toBe(true)
      await expect.poll(() => button.getAttribute('aria-busy')).toBe('true')
      expect(button.disabled).toBe(false)
    })
  })

  describe('accessibility', () => {
    test('has no violations when pristine, invalid and valid', async () => {
      const { container, field, control } = await setup(`
        <form>
          <form-field>
            <label>Email</label>
            <small data-part="hint">We'll send a confirmation link.</small>
            <input type="email" name="email" required autocomplete="email">
            <small data-part="error"></small>
          </form-field>
          <form-field>
            <label>Message</label>
            <textarea name="message" maxlength="280"></textarea>
            <small data-part="error"></small>
            <small data-part="counter"></small>
          </form-field>
          <form-field>
            <label>Plan</label>
            <select name="plan" required><option value="">Choose a plan</option><option>Pro</option></select>
            <small data-part="error"></small>
          </form-field>
          <button>Send</button>
        </form>
      `)
      await expectNoA11yViolations(container)

      container.querySelector('form')!.requestSubmit()
      expect(shown(field)).toBe(true)
      await expectNoA11yViolations(container)

      edit(control, 'ada@example.com')
      await expectNoA11yViolations(container)
    })
  })
})
