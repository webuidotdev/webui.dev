// Browser-mode tests (Vitest + Playwright: Chromium, Firefox, WebKit, plus the polyfill project).
import { beforeAll, describe, expect, test } from 'vitest'
import { userEvent } from 'vitest/browser'
import { expectNoA11yViolations } from '@ui/test/axe'
import { fixture, render } from '@ui/test/fixture'
import { formatNumber, parseNumber, snap } from './number'
import type { NumberField } from './schema'

type Field = InstanceType<typeof NumberField>

describe('notation', () => {
  test('reads numbers in each language’s own notation', () => {
    expect(parseNumber('1,234.5', 'en')).toBe(1234.5)
    expect(parseNumber('1 234,5', 'fr')).toBe(1234.5)
    expect(parseNumber('1.234,5', 'de')).toBe(1234.5)
    expect(parseNumber('١٢٫٥', 'ar-EG')).toBe(12.5)
    expect(parseNumber('−3', 'en')).toBe(-3)
    expect(parseNumber('12 %', 'fr', { style: 'percent' })).toBe(0.12)
    expect(parseNumber('€1,050.00', 'en', { style: 'currency', currency: 'EUR' })).toBe(1050)
    expect(parseNumber('abc', 'en')).toBeNaN()
  })

  test('formats for the language, and snaps to the step grid from min', () => {
    expect(formatNumber(1234.5, 'en', {}, 0.1)).toBe('1,234.5')
    expect(formatNumber(1234.5, 'de', {}, 0.1)).toBe('1.234,5')
    expect(snap(7.3, 0, 10, 0.5)).toBe(7.5)
    expect(snap(12, 1, 10, 3)).toBe(10)
    expect(snap(0.1 + 0.2, 0, 1, 0.1)).toBe(0.3)
  })
})

describe('before definition', () => {
  test('keeps properties set before upgrade', async () => {
    const element = fixture('<number-field><input aria-label="Amount"></number-field>')
    Object.assign(element, { max: 5, value: '3' })
    await import('./define')
    expect((element as Field).max).toBe(5)
    expect((element as Field).value).toBe('3')
  })
})

describe('number-field', () => {
  beforeAll(async () => {
    await import('./define')
  })

  function setup(attributes = 'min="1" max="10" value="5"', lang = 'en') {
    const rendered = render(`
      <form lang="${lang}">
        <label for="qty">Quantity</label>
        <number-field name="qty" ${attributes}>
          <button data-part="decrement">−</button>
          <input id="qty">
          <button data-part="increment">+</button>
        </number-field>
      </form>`)
    const field = rendered.query<Field>('number-field')
    const input = field.querySelector('input')!
    const [decrement, increment] = field.querySelectorAll('button')
    const form = rendered.query<HTMLFormElement>('form')
    const submitted = () => new FormData(form).get('qty')
    return { field, input, decrement: decrement!, increment: increment!, form, submitted }
  }

  test('turns the input into a labelled text spinbutton with the value’s ARIA', async () => {
    const { input, increment, decrement } = setup()
    await expect.poll(() => input.getAttribute('role')).toBe('spinbutton')
    expect(input.type).toBe('text')
    expect(input.inputMode).toBe('numeric')
    expect([input.getAttribute('aria-valuemin'), input.getAttribute('aria-valuemax'), input.getAttribute('aria-valuenow')]).toEqual(['1', '10', '5'])
    expect(input.value).toBe('5')
    expect([increment.tabIndex, decrement.tabIndex]).toEqual([-1, -1])
    expect([increment.getAttribute('aria-label'), decrement.getAttribute('aria-label')]).toEqual(['Increase', 'Decrease'])
    expect(increment.getAttribute('aria-controls')).toBe('qty')
  })

  test('arrows, Page keys, Home and End step and clamp, firing input and change', async () => {
    const { field, input, submitted } = setup()
    const changes: string[] = []
    input.addEventListener('change', () => changes.push(field.value))
    input.focus()
    await userEvent.keyboard('{ArrowUp}{ArrowUp}')
    expect(field.value).toBe('7')
    await userEvent.keyboard('{PageUp}')
    expect(field.value).toBe('10')
    expect(field.matches(':state(at-max)')).toBe(true)
    await userEvent.keyboard('{Home}')
    expect(field.value).toBe('1')
    await userEvent.keyboard('{ArrowDown}')
    expect(field.value).toBe('1')
    expect(changes).toEqual(['6', '7', '10', '1'])
    expect(submitted()).toBe('1')
  })

  test('buttons step and disable at the limits', async () => {
    const { field, increment, decrement } = setup('min="1" max="3" value="2"')
    await userEvent.click(increment)
    expect(field.value).toBe('3')
    expect(increment.disabled).toBe(true)
    await userEvent.click(decrement)
    await userEvent.click(decrement)
    expect(field.value).toBe('1')
    expect(decrement.disabled).toBe(true)
  })

  test('typed text in the page’s notation commits on blur, formatted back; text without a number is a bad input', async () => {
    const { field, input, submitted } = setup('step="0.1" value="1"', 'de')
    await userEvent.clear(input)
    await userEvent.type(input, '1.234,56')
    input.blur()
    expect(field.value).toBe('1234.6')
    expect(input.value).toBe('1.234,6')
    expect(submitted()).toBe('1234.6')
    await userEvent.clear(input)
    await userEvent.type(input, 'viel')
    input.blur()
    expect(field.matches(':invalid')).toBe(true)
    expect(field.value).toBe('1234.6')
  })

  test('required and range validity, form reset and an empty value', async () => {
    const { field, input, form, submitted } = setup('min="1" max="10" required')
    expect(field.matches(':invalid')).toBe(true)
    expect(submitted()).toBeNull()
    input.focus()
    await userEvent.keyboard('{ArrowUp}')
    expect(field.value).toBe('1')
    expect(field.matches(':valid')).toBe(true)
    form.reset()
    await expect.poll(() => field.value).toBe('')
    expect(input.value).toBe('')
  })

  test('formats with Intl options in the page language', async () => {
    const { input } = setup('min="0" step="0.01" value="1234.5" format=\'{"style":"currency","currency":"EUR"}\'', 'fr')
    await expect.poll(() => input.value.replace(/\s/g, ' ')).toBe('1 234,50 €')
    expect(input.getAttribute('aria-valuetext')?.replace(/\s/g, ' ')).toBe('1 234,50 €')
    expect(input.inputMode).toBe('decimal')
  })

  test('gives fields that can go below zero the text keyboard, which has a minus key', async () => {
    const { input } = setup('min="-10" max="10" value="0"')
    await expect.poll(() => input.getAttribute('role')).toBe('spinbutton')
    expect(input.inputMode).toBe('text')
  })

  test('has no accessibility violations', async () => {
    const { form } = setup()
    await expectNoA11yViolations(form)
  })
})
