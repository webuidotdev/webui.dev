// Browser-mode tests (Vitest + Playwright: Chromium, Firefox, WebKit, plus the polyfill project).
import { beforeAll, describe, expect, test } from 'vitest'
import { userEvent } from 'vitest/browser'
import { expectNoA11yViolations } from '@ui/test/axe'
import { fixture, oneEvent, render } from '@ui/test/fixture'
import type { OtpField } from './schema'

type Otp = InstanceType<typeof OtpField>

describe('before definition', () => {
  test('keeps properties set before upgrade', async () => {
    const element = fixture('<otp-field><input aria-label="Code" name="code"></otp-field>')
    Object.assign(element, { length: 4 })
    await import('./define')
    expect((element as Otp).length).toBe(4)
    await expect.poll(() => element.querySelector('input')!.maxLength).toBe(4)
  })
})

describe('otp-field', () => {
  beforeAll(async () => {
    await import('./define')
  })

  function setup(attributes = '') {
    const rendered = render(`<form><label for="code">Code</label><otp-field ${attributes}><input id="code" name="code"></otp-field></form>`)
    const otp = rendered.query<Otp>('otp-field')
    return { otp, input: otp.querySelector('input')!, form: rendered.query<HTMLFormElement>('form') }
  }

  test('makes the input a one-time-code field for the right keypad', async () => {
    const { input } = setup()
    await expect.poll(() => input.getAttribute('autocomplete')).toBe('one-time-code')
    expect([input.inputMode, input.maxLength, input.pattern, input.dir, input.spellcheck]).toEqual(['numeric', 6, '\\d{6}', 'ltr', false])
  })

  test('keeps only digits, reports completion once, and publishes the fill for the skin', async () => {
    const { otp, input } = setup()
    const complete = oneEvent<CustomEvent>(otp, 'complete')
    await userEvent.type(input, '12a 3')
    expect(input.value).toBe('123')
    expect(getComputedStyle(otp).getPropertyValue('--otp-filled').trim()).toBe('3')
    await userEvent.type(input, '-456')
    expect((await complete).detail).toEqual({ code: '123456' })
    expect(otp.matches(':state(complete)')).toBe(true)
    await userEvent.keyboard('{Backspace}')
    expect(otp.matches(':state(complete)')).toBe(false)
  })

  test('a pasted code loses its spaces and dashes; alphanumeric codes are upper-cased', async () => {
    const { otp, input } = setup('length="8" characters="alphanumeric"')
    input.focus()
    input.value = 'ab12-cd 34'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    expect(input.value).toBe('AB12CD34')
    expect(otp.matches(':state(complete)')).toBe(true)
    expect(input.inputMode).toBe('text')
  })

  test('autosubmit submits the form once the code is complete; the input carries the value', async () => {
    const { input, form } = setup('length="4" autosubmit')
    let submitted: string | null = null
    form.addEventListener('submit', (event) => {
      event.preventDefault()
      submitted = new FormData(form).get('code') as string
    })
    await userEvent.type(input, '9876')
    expect(submitted).toBe('9876')
  })

  test('has no accessibility violations', async () => {
    const { form } = setup()
    await expectNoA11yViolations(form)
  })
})
