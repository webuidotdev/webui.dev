import { expect, test } from 'vite-plus/test'
import { userEvent } from 'vite-plus/test/browser'
import { next, stage, until, wait } from '../../test/stage.ts'
import type { PinchZoom } from './zoom.ts'

const zoom = () => {
  const $ = stage(`<pinch-zoom id="z" aria-label="Map" style="inline-size: 300px; block-size: 200px">
      <div style="block-size: 200px">Map</div></pinch-zoom>
    <button command="--zoom-in" commandfor="z">+</button>`)
  const element = $<PinchZoom>('#z')
  return { $, element, view: element.shadowRoot!.firstElementChild as HTMLElement }
}

test('Ctrl and the wheel zoom in, and the place under the cursor stays', async () => {
  const { element, view } = zoom()
  const { left, top } = view.getBoundingClientRect()
  view.dispatchEvent(
    new WheelEvent('wheel', { ctrlKey: true, deltaY: -150, clientX: left + 240, clientY: top + 50, cancelable: true }),
  )
  expect(element.zoom).toBeCloseTo(Math.E, 1)
  // 240 px from the left at 1 is 240 × zoom now, and it is still under the cursor.
  expect(view.scrollLeft).toBeCloseTo(240 * element.zoom - 240, -1)
  expect(view.scrollTop).toBeCloseTo(50 * element.zoom - 50, -1)
})

test('two fingers apart zoom in, together zoom out to 1', async () => {
  const { element, view } = zoom()
  const { left, top } = view.getBoundingClientRect()
  const touch = (type: string, apart: number) => {
    const touches = apart
      ? [150 - apart / 2, 150 + apart / 2].map((x) => ({ clientX: left + x, clientY: top + 100 }))
      : []
    // Safari can't construct touches from script, so the event carries plain ones.
    view.dispatchEvent(Object.assign(new Event(type, { bubbles: true, cancelable: true }), { touches }))
  }
  touch('touchstart', 60)
  touch('touchmove', 180)
  touch('touchend', 0)
  expect(element.zoom).toBe(3)
  touch('touchstart', 180)
  touch('touchmove', 40)
  touch('touchend', 0)
  expect(element.zoom).toBe(1)
  expect(element.matches(':state(zoomed)')).toBe(false)
})

test('the keyboard and a button do the same', async () => {
  const { $, element, view } = zoom()
  view.focus()
  const changed = next('zoomchange')
  await userEvent.keyboard('+')
  expect((await changed).detail.zoom).toBeCloseTo(1.6)
  $('button').click()
  await until(() => element.zoom > 2.5)
  view.focus()
  await userEvent.keyboard('0')
  await until(() => element.zoom === 1)
})

test('a double tap goes in and back, and never past max', async () => {
  const { element, view } = zoom()
  element.max = 2
  const twice = () => {
    for (let i = 0; i < 2; i++) view.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 50, clientY: 50 }))
  }
  twice()
  await until(() => element.zoom === 2)
  await wait(20)
  twice()
  await until(() => element.zoom === 1)
})

test('the attribute sets it', () => {
  const { element, view } = zoom()
  element.setAttribute('zoom', '2')
  expect(view.scrollWidth).toBe(600)
})
