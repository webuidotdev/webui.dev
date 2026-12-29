import { afterEach, expect, test } from 'vite-plus/test'
import { cdp, server, userEvent } from 'vite-plus/test/browser'
import type { ToastRegion } from '../src/swipe/toast.ts'
import { demos } from './demos.ts'
import { stage, wait } from './stage.ts'

// What a person asks for in the settings of a phone. Only Chromium lets a test pretend.
const pretend = server.browser === 'chromium'
const send = (method: string, params?: object) =>
  (cdp() as unknown as { send(method: string, params?: object): Promise<unknown> }).send(method, params)

afterEach(async () => {
  if (!pretend) return
  await send('Emulation.setEmulatedMedia', { features: [] })
  await send('Emulation.setTouchEmulationEnabled', { enabled: false })
})

test.skipIf(!pretend)('less motion: every transition takes no time', async () => {
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  expect(matchMedia('(prefers-reduced-motion: reduce)').matches).toBe(true)
  const moving = new Set<string>()
  for (const { name, html } of demos) {
    stage(html)
    for (const element of document.querySelectorAll('main *')) {
      for (const style of [null, '::before', '::after'].map((pseudo) => getComputedStyle(element, pseudo))) {
        const { transitionDuration, animationName, animationTimeline } = style
        if (transitionDuration.split(', ').some((time) => Number.parseFloat(time) > 0))
          moving.add(`${name}: ${element.localName}`)
        // Fading is not moving.
        if (!/none|ui-breathe/.test(animationName) && animationTimeline === 'auto')
          moving.add(`${name}: ${animationName}`)
      }
    }
  }
  expect([...moving]).toEqual([])
})

test.skipIf(!pretend)('less motion: a button that scrolls is there at once', async () => {
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  const $ = stage(`<div class="reel" id="r" style="inline-size: 200px" tabindex="0" role="region" aria-label="R">
      ${'<div class="card" style="inline-size: 150px">A</div>'.repeat(9)}</div>
    <button command="--next" commandfor="r">Next</button>`)
  $('button').click()
  await new Promise(requestAnimationFrame)
  const at = $('#r').scrollLeft
  expect(at).toBeGreaterThan(100)
  await wait(100)
  expect($('#r').scrollLeft).toBe(at)
})

test.skipIf(!pretend)('touch: every target is 44 px', async () => {
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
  expect(matchMedia('(pointer: coarse)').matches).toBe(true)
  const small = new Set<string>()
  for (const { name, html } of demos) {
    stage(html)
    for (const element of document.querySelectorAll('main :is(button, a, input, select, summary):not([aria-busy])')) {
      if (!element.checkVisibility() || element.closest('p')) continue
      element.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' })
      // The label around a control is its target too.
      // Two knobs share a line, and a press anywhere on it moves the nearer one.
      const line = element.closest('fieldset.range')
      const target = line ?? element.closest('label') ?? element
      const box = (line ? element : target).getBoundingClientRect()
      // The outermost action of a row is longer than what you see of it, for a swipe all the way.
      const row = element.closest('swipe-actions')?.getBoundingClientRect() ?? box
      const [left, right] = [Math.max(box.left, row.left), Math.min(box.right, row.right)]
      const [x, y] = [(left + right) / 2, box.y + box.height / 2]
      const answers = ([dx, dy]: number[]) => target.contains(document.elementFromPoint(x + dx!, y + dy!))
      if (
        ![
          [0, 0],
          [0, -21],
          [0, 21],
          [-21, 0],
          [21, 0],
        ].every(answers)
      )
        small.add(`${name}: ${element.outerHTML.slice(0, 90)}`)
    }
  }
  expect([...small]).toEqual([])
})

test.skipIf(!pretend)('touch: a message that a finger has touched still goes away by itself', async () => {
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
  expect(matchMedia('(hover: hover)').matches).toBe(false)
  const $ = stage(`<toast-region id="t" aria-label="News" style="--toast-duration: 0.6s">
    <template><p></p></template></toast-region>`)
  const gone = $<ToastRegion>('#t').show('Saved')
  // A phone leaves `:hover` where the finger was, until it touches something else.
  await userEvent.hover($('[part="card"]'))
  expect($('#t').matches(':hover')).toBe(true)
  expect(await gone).toBe('')
})

test.skipIf(!pretend)('forced colors: what is chosen still looks chosen', async () => {
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }] })
  expect(matchMedia('(forced-colors: active)').matches).toBe(true)
  const $ = stage(`<button aria-pressed="true">A</button><button id="b" aria-pressed="false">B</button>
    <label class="chip"><input type="checkbox" checked>C</label><label class="chip" id="d"><input type="checkbox">D</label>
    <nav class="bar"><a href="#" aria-current="page">E</a><a href="#" id="f">F</a></nav>`)
  const color = (selector: string) => getComputedStyle($(selector)).backgroundColor
  expect(color('button')).not.toBe(color('#b'))
  expect(color('.chip')).not.toBe(color('#d'))
  expect(color('a')).not.toBe(color('#f'))
})
