// Browser-mode tests (Vitest + Playwright: Chromium, Firefox, WebKit, plus the polyfill project).
// Pointer input is dispatched at computed positions; keyboard input is the native inputs' own.
import { beforeAll, describe, expect, test } from 'vitest'
import { userEvent } from 'vitest/browser'
import { expectNoA11yViolations } from '@ui/test/axe'
import { fixture, render } from '@ui/test/fixture'
import type { RangeSlider } from './schema'

type Slider = InstanceType<typeof RangeSlider>

describe('before definition', () => {
  test('keeps properties set before upgrade', async () => {
    const element = fixture('<range-slider><input type="range" aria-label="Volume"></range-slider>')
    Object.assign(element, { max: 10 })
    await import('./define')
    expect((element as Slider).max).toBe(10)
    await expect.poll(() => element.querySelector('input')!.max).toBe('10')
  })
})

describe('range-slider', () => {
  beforeAll(async () => {
    await import('./define')
  })

  function setup(attributes = 'min="0" max="100" gap="10"', dir = 'ltr', lang = 'en') {
    const rendered = render(`
      <form dir="${dir}" lang="${lang}" style="inline-size: 400px">
        <range-slider ${attributes}>
          <input type="range" name="low" value="20">
          <input type="range" name="high" value="80">
        </range-slider>
      </form>`)
    const slider = rendered.query<Slider>('range-slider')
    const [low, high] = slider.querySelectorAll('input')
    return { slider, low: low!, high: high!, form: rendered.query<HTMLFormElement>('form') }
  }

  function press(slider: Slider, at: number, type = 'pointerdown') {
    const box = slider.querySelector('input')!.getBoundingClientRect()
    slider.dispatchEvent(new PointerEvent(type, { bubbles: true, isPrimary: true, pointerId: 1, button: 0, clientX: box.left + box.width * at, clientY: box.top + box.height / 2 }))
  }

  test('shares the bounds, names unnamed thumbs, and publishes the filled part', async () => {
    const { slider, low, high } = setup()
    await expect.poll(() => [low.min, low.max, high.step]).toEqual(['0', '100', '1'])
    expect([low.getAttribute('aria-label'), high.getAttribute('aria-label')]).toEqual(['Minimum', 'Maximum'])
    expect(getComputedStyle(slider).getPropertyValue('--range-start').trim()).toBe('20.000%')
    expect(getComputedStyle(slider).getPropertyValue('--range-end').trim()).toBe('80.000%')
  })

  test('values beyond the default 0–100 survive the bounds arriving after parsing', async () => {
    const { low, high } = setup('min="0" max="500" step="10" gap="20"')
    await expect.poll(() => [low.value, high.value]).toEqual(['20', '80'])
    const rendered = render('<range-slider max="500"><input type="range" aria-label="Price" value="400"></range-slider>')
    await expect.poll(() => rendered.query<HTMLInputElement>('input').value).toBe('400')
  })

  test('keyboard moves stop at the gap, so the thumbs never cross', async () => {
    const { low, high } = setup('min="0" max="100" gap="10"')
    high.valueAsNumber = 35
    high.dispatchEvent(new Event('input', { bubbles: true }))
    low.focus()
    await userEvent.keyboard('{ArrowRight}'.repeat(20))
    expect(low.valueAsNumber).toBe(25)
    expect(high.valueAsNumber).toBe(35)
  })

  test('a press on the track moves the nearest thumb there and drags it, firing input and change', async () => {
    const { slider, low, high } = setup('min="0" max="100" step="1" gap="0"')
    const events: string[] = []
    high.addEventListener('input', () => events.push(`input:${high.value}`))
    high.addEventListener('change', () => events.push(`change:${high.value}`))
    press(slider, 0.7)
    expect(document.activeElement).toBe(high)
    press(slider, 0.9, 'pointermove')
    press(slider, 0.9, 'pointerup')
    expect(low.valueAsNumber).toBe(20)
    expect(high.valueAsNumber).toBeCloseTo(90, -1)
    expect(events.at(-1)).toMatch(/^change:/)
    expect(slider.matches(':state(dragging)')).toBe(false)
  })

  test('right-to-left mirrors the pointer, and the inputs submit with the form', async () => {
    const { slider, low, form } = setup('min="0" max="100" gap="0"', 'rtl', 'ar')
    press(slider, 0.95)
    press(slider, 0.95, 'pointerup')
    expect(low.valueAsNumber).toBeLessThanOrEqual(6)
    const data = new FormData(form)
    expect([data.get('low'), data.get('high')]).toEqual([low.value, '80'])
    await expect.poll(() => low.getAttribute('aria-label')).toBe('الحد الأدنى')
  })

  test('vertical runs bottom to top', async () => {
    const rendered = render('<range-slider orientation="vertical" style="block-size: 200px"><input type="range" aria-label="Level" value="50"></range-slider>')
    const slider = rendered.query<Slider>('range-slider')
    const input = slider.querySelector('input')!
    await expect.poll(() => slider.matches(':state(vertical)')).toBe(true)
    const box = input.getBoundingClientRect()
    slider.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, isPrimary: true, pointerId: 2, button: 0, clientX: box.left + box.width / 2, clientY: box.bottom - box.height * 0.1 }))
    slider.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, isPrimary: true, pointerId: 2, button: 0 }))
    expect(input.valueAsNumber).toBeLessThan(20)
  })

  test('has no accessibility violations', async () => {
    const { form } = setup()
    await expectNoA11yViolations(form)
  })
})
