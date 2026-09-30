// Browser-mode tests: Chromium, Firefox and WebKit, in the native and the polyfill projects.
// Tests never import the skin: behavior and accessibility must work without CSS. Hover needs
// trusted input (the platform's interest invokers, :hover and the polyfill all react to real
// pointer moves), so it goes through userEvent; timing is read from event timestamps.
import { beforeAll, describe, expect, test, vi } from 'vitest'
import { cdp, server, userEvent } from 'vitest/browser'
import { formatShortcut } from '@ui/core'
import { expectNoA11yViolations } from '@ui/test/axe'
import { fixture, nextFrame, render } from '@ui/test/fixture'
import { longPress } from '@ui/test/gestures'
import type { HintPopover } from './schema'

const isOpen = (element: Element) => element.matches(':popover-open')
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** Resolves with the time of the next `type` event on `target`. */
function when(target: EventTarget, type: string, timeout = 4000) {
  return new Promise<number>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`No ${type} within ${timeout} ms`)), timeout)
    target.addEventListener(
      type,
      () => {
        clearTimeout(timer)
        resolve(performance.now())
      },
      { once: true },
    )
  })
}

/** A formatting toolbar well away from the viewport edges, and a place for the pointer to rest. */
const toolbar = `
  <div data-stage style="display: flex; gap: 8px; align-items: start; padding: 160px 240px 120px">
    <button type="button" id="before">Before</button>
    <button type="button" id="bold" interestfor="bold-hint" aria-keyshortcuts="Meta+B">Bold</button>
    <button type="button" id="italic" interestfor="italic-hint" aria-keyshortcuts="Meta+I">Italic</button>
    <button type="button" id="strike" interestfor="strike-hint" disabled>Strike</button>
  </div>
  <p data-rest style="margin: 0 0 0 16px; inline-size: 120px">Rest here</p>
  <hint-popover id="bold-hint" delay="800">Bold text</hint-popover>
  <hint-popover id="italic-hint" delay="800">Italic text</hint-popover>
  <hint-popover id="strike-hint" delay="200">Strike through</hint-popover>
`

/** Lets the delay group of earlier tests expire (a hint closed less than 300 ms ago makes the next instant). */
const settle = () => sleep(350)

/** Moves the pointer to a spot outside every trigger and hint. */
async function rest(container: HTMLElement) {
  const spot = container.querySelector('[data-rest]')
  if (!spot) throw new Error('The fixture needs a [data-rest] element.')
  await userEvent.hover(spot as HTMLElement, { position: { x: 4, y: 4 } })
}

/** Moves the pointer to the page's corner, before a fixture renders under it. */
async function park() {
  await userEvent.hover(document.body, { position: { x: 1, y: 1 }, force: true })
}

/** Tab, or Option+Tab in WebKit, where Tab alone skips buttons unless Full Keyboard Access is on. */
async function tab({ shift = false } = {}) {
  const key = server.browser === 'webkit' ? '{Alt>}{Tab}{/Alt}' : '{Tab}'
  await userEvent.keyboard(shift ? `{Shift>}${key}{/Shift}` : key)
}

/** Keyboard focus on `target`: focus the control before it, then Tab. */
async function tabTo(before: HTMLElement, target: HTMLElement) {
  before.focus()
  await tab()
  expect(document.activeElement).toBe(target)
}

// Runs first: the element is still undefined here, so this checks the upgrade path.
describe('before definition', () => {
  test('keeps properties set before upgrade and makes itself a hint popover', async () => {
    const element = fixture(`<hint-popover id="early" delay="900">Early</hint-popover>`)
    Object.assign(element, { placement: 'inline-end', delay: 200, closeDelay: 40, offset: '12px' })

    await import('./define')

    const hint = element as HintPopover
    expect(customElements.get('hint-popover')).toBeDefined()
    expect(hint.placement).toBe('inline-end')
    expect(hint.delay).toBe(200)
    expect(hint.closeDelay).toBe(40)
    expect(hint.offset).toBe('12px')
    await expect.element(element).toHaveAttribute('popover', 'hint')
  })
})

describe('hint-popover', () => {
  beforeAll(async () => {
    await import('./define')
  })

  describe('attributes and properties', () => {
    test('reflect between attribute and property, with defaults', async () => {
      const hint = fixture<HintPopover>(`<hint-popover id="plain">Plain</hint-popover>`)
      expect(hint.placement).toBe('block-start')
      expect(hint.offset).toBe('6px')
      expect(hint.delay).toBe(500)
      expect(hint.closeDelay).toBe(150)
      expect(hint.open).toBe(false)

      hint.setAttribute('close-delay', '90')
      hint.setAttribute('delay', '250')
      hint.setAttribute('placement', 'block-end')
      expect(hint.closeDelay).toBe(90)
      expect(hint.delay).toBe(250)
      expect(hint.placement).toBe('block-end')
      hint.setAttribute('delay', 'soon')
      expect(hint.delay).toBe(500)
    })

    test('keeps a popover attribute the author wrote', () => {
      const hint = fixture<HintPopover>(`<hint-popover id="manual-hint" popover="manual">Manual</hint-popover>`)
      expect(hint.getAttribute('popover')).toBe('manual')
    })

    test('open shows and hides it, anchored to the first trigger, and reflects', async () => {
      const { query } = render(toolbar)
      const hint = query<HintPopover>('#bold-hint')
      const trigger = query('#bold')

      hint.open = true
      await expect.poll(() => isOpen(hint)).toBe(true)
      await expect.element(hint).toHaveAttribute('open')
      await expect.poll(() => hint.matches(':state(open)')).toBe(true)
      await expect.poll(() => Math.round(hint.getBoundingClientRect().bottom)).toBe(Math.round(trigger.getBoundingClientRect().top - 6))

      hint.removeAttribute('open')
      await expect.poll(() => isOpen(hint)).toBe(false)
      await expect.poll(() => hint.matches(':state(open)')).toBe(false)
    })

    test('open in the markup shows it at once, without motion', async () => {
      const { query } = render(`
        <div style="padding: 120px"><button type="button" interestfor="ready-hint">Ready</button></div>
        <hint-popover id="ready-hint" open>Shown on load</hint-popover>
      `)
      const hint = query<HintPopover>('#ready-hint')
      expect(isOpen(hint)).toBe(true)
      await expect.poll(() => hint.matches(':state(instant)')).toBe(true)
      await expect.poll(() => hint.matches(':state(side-top)')).toBe(true)
    })
  })

  describe('hover', () => {
    test('opens after the delay; the next hint opens instantly', async () => {
      const { container, query } = render(toolbar)
      const bold = query('#bold')
      const italic = query('#italic')
      const boldHint = query<HintPopover>('#bold-hint')
      const italicHint = query<HintPopover>('#italic-hint')
      await rest(container)
      await settle()

      const entered = when(bold, 'pointerover')
      const opened = when(boldHint, 'toggle')
      await userEvent.hover(bold)
      const [enteredAt, openedAt] = await Promise.all([entered, opened])
      expect(isOpen(boldHint)).toBe(true)
      // Timers only run late, never early.
      expect(openedAt - enteredAt).toBeGreaterThanOrEqual(800 - 20)
      expect(boldHint.matches(':state(instant)')).toBe(false)

      // The delay group: the neighbour opens at once and without motion, and replaces the first.
      const movedAt = when(italic, 'pointerover')
      const switched = when(italicHint, 'toggle')
      await userEvent.hover(italic)
      const [italicEnteredAt, italicOpenedAt] = await Promise.all([movedAt, switched])
      expect(italicOpenedAt - italicEnteredAt).toBeLessThan(300)
      expect(isOpen(italicHint)).toBe(true)
      expect(italicHint.matches(':state(instant)')).toBe(true)
      await expect.poll(() => isOpen(boldHint)).toBe(false)
      expect(boldHint.matches(':state(instant)')).toBe(true)

      // Leaving closes it after close-delay, with motion; long after, the delay applies again.
      await rest(container)
      await expect.poll(() => isOpen(italicHint)).toBe(false)
      expect(italicHint.matches(':state(instant)')).toBe(false)
      await sleep(400)
      const again = when(bold, 'pointerover')
      const reopened = when(boldHint, 'toggle')
      await userEvent.hover(bold)
      const [againAt, reopenedAt] = await Promise.all([again, reopened])
      expect(reopenedAt - againAt).toBeGreaterThanOrEqual(800 - 20)
    })

    test('a hint opened by script does not skip the next hint\'s delay', async () => {
      // Away from where the new fixture's triggers will be: hovering one would replace the open hint.
      await park()
      const { container, query } = render(`${toolbar}<hint-popover id="note-hint" open>Shown on load</hint-popover>`)
      const bold = query('#bold')
      const boldHint = query<HintPopover>('#bold-hint')
      boldHint.delay = 600
      await rest(container)
      await settle()
      expect(isOpen(query('#note-hint'))).toBe(true)

      const entered = when(bold, 'pointerover')
      const opened = when(boldHint, 'toggle')
      await userEvent.hover(bold)
      const [enteredAt, openedAt] = await Promise.all([entered, opened])
      expect(openedAt - enteredAt).toBeGreaterThanOrEqual(600 - 20)
      expect(boldHint.matches(':state(instant)')).toBe(false)
    })

    test('content scrolling under a still pointer opens no hints', async () => {
      await park()
      const rows = Array.from(
        { length: 30 },
        (_, index) => `<div style="block-size: 36px"><button type="button" id="row-${index}" interestfor="row-hint-${index}">Row ${index}</button></div>`,
      ).join('')
      const hints = Array.from({ length: 30 }, (_, index) => `<hint-popover id="row-hint-${index}" delay="300">Row ${index} actions</hint-popover>`).join('')
      const { query, container } = render(`
        <div data-scroller style="overflow: auto; block-size: 240px; inline-size: 300px; margin: 120px 0 0 120px">${rows}</div>
        <p data-rest style="margin: 0">Rest here</p>
        ${hints}
      `)
      const scroller = query('[data-scroller]')
      const first = query<HintPopover>('#row-hint-1')
      await rest(container)
      await settle()
      await userEvent.hover(query('#row-1'))
      await expect.poll(() => isOpen(first)).toBe(true)

      const opened: string[] = []
      for (const hint of container.querySelectorAll('hint-popover')) {
        hint.addEventListener('beforetoggle', (event) => {
          if ((event as ToggleEvent).newState === 'open') opened.push(hint.id)
        })
      }
      for (let step = 0; step < 16; step++) {
        scroller.scrollTop += 12
        await sleep(50)
      }
      // Resting well past the delay: a trigger that slid under the pointer still waits for a move.
      await sleep(500)
      expect(opened).toEqual([])
      expect(isOpen(first)).toBe(false)
    })

    test('the pointer can move into the hint, across the gap, and the hint stays', async () => {
      const { container, query } = render(toolbar)
      const stage = query('[data-stage]')
      const trigger = query('#bold')
      const hint = query<HintPopover>('#bold-hint')
      hint.delay = 0
      hint.closeDelay = 100
      await rest(container)

      await userEvent.hover(trigger)
      await expect.poll(() => isOpen(hint)).toBe(true)
      await expect.poll(() => hint.matches(':state(side-top)')).toBe(true)

      // Into the gap between the trigger and the hint, and rest there longer than close-delay.
      const stageBox = stage.getBoundingClientRect()
      const box = trigger.getBoundingClientRect()
      await userEvent.hover(stage, { position: { x: box.left - stageBox.left + box.width / 2, y: box.top - stageBox.top - 3 } })
      await sleep(400)
      expect(isOpen(hint)).toBe(true)

      // Into the hint itself.
      await userEvent.hover(hint)
      await sleep(400)
      expect(isOpen(hint)).toBe(true)

      await rest(container)
      await expect.poll(() => isOpen(hint)).toBe(false)
    })

    test('natively disabled triggers get no hint', async () => {
      const { container, query } = render(toolbar)
      const hint = query<HintPopover>('#strike-hint')
      await rest(container)
      await userEvent.hover(query('#strike'), { force: true })
      await sleep(700)
      expect(isOpen(hint)).toBe(false)
    })

    test('pressing the trigger hides the hint until the pointer leaves', async () => {
      const { container, query } = render(toolbar)
      const trigger = query('#bold')
      const hint = query<HintPopover>('#bold-hint')
      hint.delay = 100
      await rest(container)

      await userEvent.hover(trigger)
      await expect.poll(() => isOpen(hint)).toBe(true)
      await userEvent.click(trigger)
      await expect.poll(() => isOpen(hint)).toBe(false)
      expect(hint.matches(':state(instant)')).toBe(true)
      // Still hovering, and past the platform's own delay: it stays hidden.
      await sleep(800)
      expect(isOpen(hint)).toBe(false)

      await rest(container)
      await sleep(350)
      await userEvent.hover(trigger)
      await expect.poll(() => isOpen(hint)).toBe(true)
    })

    test('scrolling the trigger away closes the hint', async () => {
      const { container, query } = render(`
        <div data-scroller style="overflow: auto; block-size: 240px; inline-size: 400px; margin-block-start: 120px">
          <div style="padding: 80px 120px 800px">
            <button type="button" id="scrolled" interestfor="scrolled-hint">Scrolled</button>
          </div>
        </div>
        <p data-rest style="margin: 0">Rest here</p>
        <hint-popover id="scrolled-hint" delay="0">Scrolled away</hint-popover>
      `)
      const hint = query<HintPopover>('#scrolled-hint')
      await rest(container)
      await userEvent.hover(query('#scrolled'))
      await expect.poll(() => isOpen(hint)).toBe(true)
      query('[data-scroller]').scrollTop = 40
      await expect.poll(() => isOpen(hint)).toBe(false)
      expect(hint.matches(':state(instant)')).toBe(true)
    })
  })

  describe('keyboard', () => {
    test('focus opens it at once and without motion; Escape closes it until focus leaves', async () => {
      const { query } = render(toolbar)
      const bold = query('#bold')
      const italic = query('#italic')
      const hint = query<HintPopover>('#bold-hint')

      await tabTo(query('#before'), bold)
      await expect.poll(() => isOpen(hint), { timeout: 300 }).toBe(true)
      expect(hint.matches(':state(instant)')).toBe(true)

      await userEvent.keyboard('{Escape}')
      await expect.poll(() => isOpen(hint)).toBe(false)
      expect(document.activeElement).toBe(bold)
      // The platform's own focus interest arrives later and is ignored while focus stays.
      await sleep(800)
      expect(isOpen(hint)).toBe(false)

      // Only one hint at a time: Tab moves the hint along.
      await tab()
      expect(document.activeElement).toBe(italic)
      const italicHint = query<HintPopover>('#italic-hint')
      await expect.poll(() => isOpen(italicHint), { timeout: 300 }).toBe(true)
      await tab({ shift: true })
      await expect.poll(() => isOpen(hint), { timeout: 300 }).toBe(true)
      await expect.poll(() => isOpen(italicHint)).toBe(false)
    })

    test('Tab away closes it; pointer focus shows nothing', async () => {
      const { container, query } = render(toolbar)
      const bold = query('#bold')
      const hint = query<HintPopover>('#bold-hint')
      await tabTo(query('#before'), bold)
      await expect.poll(() => isOpen(hint), { timeout: 300 }).toBe(true)
      query('#before').focus()
      await expect.poll(() => isOpen(hint)).toBe(false)

      // A click focuses the button in some engines, and hides the hint in all of them.
      hint.delay = 5000
      await rest(container)
      await userEvent.click(bold)
      await sleep(300)
      expect(isOpen(hint)).toBe(false)
    })

    test('Escape closes the hint, not the dialog under it', async () => {
      const { query } = render(`
        <dialog id="settings" style="padding: 80px">
          <button type="button" id="first">First</button>
          <button type="button" id="save" interestfor="save-hint">Save</button>
          <hint-popover id="save-hint">Save changes</hint-popover>
        </dialog>
      `)
      const dialog = query<HTMLDialogElement>('#settings')
      const hint = query<HintPopover>('#save-hint')
      dialog.showModal()
      await tabTo(query('#first'), query('#save'))
      await expect.poll(() => isOpen(hint), { timeout: 300 }).toBe(true)

      await userEvent.keyboard('{Escape}')
      await expect.poll(() => isOpen(hint)).toBe(false)
      expect(dialog.open).toBe(true)

      await userEvent.keyboard('{Escape}')
      await expect.poll(() => dialog.open).toBe(false)
    })
  })

  describe('shortcuts', () => {
    test('shows the trigger\'s aria-keyshortcuts, formatted for the platform, and follows the trigger', async () => {
      const { query } = render(`
        <div style="padding: 120px">
          <button type="button" id="first">First</button>
          <button type="button" id="copy" interestfor="copy-hint" aria-keyshortcuts="Meta+C Control+Insert">Copy</button>
          <button type="button" id="copy-plain" interestfor="copy-hint">Copy plain</button>
        </div>
        <hint-popover id="copy-hint">Copy</hint-popover>
      `)
      const hint = query<HintPopover>('#copy-hint')
      await tabTo(query('#first'), query('#copy'))
      await expect.poll(() => hint.querySelector('[data-part="shortcut"] > kbd')?.textContent).toBe(formatShortcut('Meta+C'))
      // The only node the element adds, and it comes last.
      expect(hint.children).toHaveLength(1)
      expect(hint.lastElementChild?.getAttribute('data-part')).toBe('shortcut')
      // Keys read left to right, also on right-to-left pages.
      expect(hint.querySelector('kbd')?.getAttribute('dir')).toBe('ltr')
      // Kept out of the description: the trigger's aria-keyshortcuts already announces it.
      expect(hint.lastElementChild?.getAttribute('aria-hidden')).toBe('true')
      expect(hint.textContent).toBe(`Copy ${formatShortcut('Meta+C')}`)

      // The other trigger has no shortcut: the node goes.
      await tab()
      await expect.poll(() => hint.querySelector('[data-part="shortcut"]')).toBeNull()
      expect(isOpen(hint)).toBe(true)
    })

    test('a framework replacing the text gets the shortcut back while the hint shows', async () => {
      const { query } = render(`
        <div style="padding: 120px">
          <button type="button" id="first">First</button>
          <button type="button" id="save" interestfor="save-hint" aria-keyshortcuts="Meta+S">Save</button>
        </div>
        <hint-popover id="save-hint">Save changes</hint-popover>
      `)
      const hint = query<HintPopover>('#save-hint')
      await tabTo(query('#first'), query('#save'))
      await expect.poll(() => hint.querySelector('[data-part="shortcut"]')).not.toBeNull()
      hint.textContent = 'Save draft'
      await expect.poll(() => hint.querySelector('[data-part="shortcut"] kbd')?.textContent).toBe(formatShortcut('Meta+S'))
      expect(hint.firstChild?.textContent).toBe('Save draft')
      expect(isOpen(hint)).toBe(true)
    })

    test('leaves a shortcut the author wrote alone', async () => {
      const { query } = render(`
        <div style="padding: 120px">
          <button type="button" id="first">First</button>
          <button type="button" id="find" interestfor="find-hint" aria-keyshortcuts="Meta+F">Find</button>
        </div>
        <hint-popover id="find-hint">Find <span data-part="shortcut"><kbd>F</kbd></span></hint-popover>
      `)
      const hint = query<HintPopover>('#find-hint')
      await tabTo(query('#first'), query('#find'))
      await expect.poll(() => isOpen(hint)).toBe(true)
      expect(hint.querySelectorAll('[data-part="shortcut"]')).toHaveLength(1)
      expect(hint.querySelector('kbd')?.textContent).toBe('F')
    })
  })

  describe('several triggers', () => {
    test('a hint that moved to another trigger stays when the previous one is removed', async () => {
      // A pointer left over the new fixture would hover a trigger and move the hint back to it.
      await park()
      const { query } = render(`
        <div style="padding: 160px 200px; display: flex; gap: 80px">
          <button type="button" id="first">First</button>
          <button type="button" id="copy-a" interestfor="shared-hint">Copy</button>
          <button type="button" id="copy-b" interestfor="shared-hint">Duplicate</button>
        </div>
        <hint-popover id="shared-hint">Copy to the clipboard</hint-popover>
      `)
      const hint = query<HintPopover>('#shared-hint')
      const a = query('#copy-a')
      const b = query('#copy-b')
      await tabTo(query('#first'), a)
      await expect.poll(() => isOpen(hint)).toBe(true)
      await tab()
      expect(document.activeElement).toBe(b)
      const centerOf = (node: Element) => {
        const box = node.getBoundingClientRect()
        return Math.round(box.left + box.width / 2)
      }
      await expect.poll(() => Math.abs(centerOf(hint) - centerOf(b))).toBeLessThan(2)

      a.remove()
      await sleep(150)
      expect(isOpen(hint)).toBe(true)
    })
  })

  describe('only one hint at a time', () => {
    test('opening one closes the other, also where the engine lacks popover="hint"', async () => {
      const { query } = render(`
        <div style="padding: 160px">
          <button type="button" interestfor="one">One</button>
          <button type="button" interestfor="two">Two</button>
        </div>
        <hint-popover id="one" popover="manual">One</hint-popover>
        <hint-popover id="two" popover="manual">Two</hint-popover>
      `)
      const one = query<HintPopover>('#one')
      const two = query<HintPopover>('#two')
      one.open = true
      await expect.poll(() => isOpen(one)).toBe(true)
      await expect.poll(() => one.matches(':state(open)')).toBe(true)

      two.open = true
      await expect.poll(() => isOpen(two)).toBe(true)
      await expect.poll(() => isOpen(one)).toBe(false)
      await expect.poll(() => one.open).toBe(false)
      expect(one.matches(':state(instant)')).toBe(true)
    })
  })

  describe('anchoring', () => {
    test('sits above its trigger at the offset, publishes the arrow offset, and flips near the top', async () => {
      // The pointer rests away from every trigger: hovering one while another hint is open opens its
      // hint at once (the delay group), which would replace the hint under test.
      await park()
      const { query } = render(`
        <div style="padding: 160px 200px">
          <button type="button" id="middle" interestfor="middle-hint" style="inline-size: 120px">Middle</button>
        </div>
        <button type="button" id="top" interestfor="top-hint" style="position: fixed; inset-block-start: 4px; inset-inline-start: 600px">Top</button>
        <hint-popover id="middle-hint" offset="10">A hint that is wider than its trigger</hint-popover>
        <hint-popover id="top-hint">No room above</hint-popover>
      `)
      const middle = query('#middle')
      const hint = query<HintPopover>('#middle-hint')
      hint.open = true
      await expect.poll(() => hint.matches(':state(side-top)')).toBe(true)
      const box = hint.getBoundingClientRect()
      const anchor = middle.getBoundingClientRect()
      expect(Math.round(box.bottom)).toBe(Math.round(anchor.top - 10))
      expect(Math.abs(box.left + box.width / 2 - (anchor.left + anchor.width / 2))).toBeLessThan(2)
      const arrow = Number.parseFloat(getComputedStyle(hint).getPropertyValue('--arrow-offset'))
      expect(Math.abs(box.left + arrow - (anchor.left + anchor.width / 2))).toBeLessThan(2)
      expect(getComputedStyle(hint).getPropertyValue('--transform-origin')).toMatch(/px bottom$/)

      const top = query<HintPopover>('#top-hint')
      top.open = true
      await expect.poll(() => top.matches(':state(side-bottom)')).toBe(true)
      expect(Math.round(top.getBoundingClientRect().top)).toBe(Math.round(query('#top').getBoundingClientRect().bottom + 6))
    })

    test('keeps a gutter from the viewport edge', async () => {
      await park()
      const { query } = render(`
        <button type="button" id="edge-start" interestfor="edge-start-hint" style="position: fixed; inset-block-start: 160px; inset-inline-start: 0">A</button>
        <button type="button" id="edge-end" interestfor="edge-end-hint" style="position: fixed; inset-block-start: 160px; inset-inline-end: 0">Z</button>
        <hint-popover id="edge-start-hint">A hint wider than the space beside its trigger</hint-popover>
        <hint-popover id="edge-end-hint">A hint wider than the space beside its trigger</hint-popover>
      `)
      const start = query<HintPopover>('#edge-start-hint')
      const end = query<HintPopover>('#edge-end-hint')
      const anchored = CSS.supports('position-area: block-start')
      const width = document.documentElement.clientWidth
      start.open = true
      await expect.poll(() => start.matches(':state(side-top)')).toBe(true)
      if (anchored) expect(Math.round(start.getBoundingClientRect().left)).toBe(8)
      // Only one hint at a time: this one replaces the first.
      end.open = true
      await expect.poll(() => end.matches(':state(side-top)')).toBe(true)
      if (anchored) expect(Math.round(width - end.getBoundingClientRect().right)).toBe(8)
    })

    test('without anchor positioning, the fallback places the hint above or below its trigger', async () => {
      await park()
      const supports = CSS.supports.bind(CSS) as (...args: string[]) => boolean
      const spy = vi
        .spyOn(CSS, 'supports')
        .mockImplementation(((...args: string[]) => !/anchor|position-area/.test(args.join(' ')) && supports(...args)) as never)
      try {
        const { query } = render(`
          <div style="padding: 200px 240px">
            <button type="button" id="middle-fallback" interestfor="middle-fallback-hint">Middle</button>
          </div>
          <button type="button" id="top-fallback" interestfor="top-fallback-hint" style="position: fixed; inset-block-start: 4px; inset-inline-start: 600px">Top</button>
          <hint-popover id="middle-fallback-hint">Above</hint-popover>
          <hint-popover id="top-fallback-hint">No room above</hint-popover>
        `)
        // The placement module loads lazily, only here, and places the hint on the next frame.
        const middle = query<HintPopover>('#middle-fallback-hint')
        middle.open = true
        await expect.poll(() => middle.matches(':state(side-top)')).toBe(true)
        expect(getComputedStyle(middle).getPropertyValue('--transform-origin')).toMatch(/px bottom$/)
        const top = query<HintPopover>('#top-fallback-hint')
        top.open = true
        await expect.poll(() => top.matches(':state(side-bottom)')).toBe(true)
        expect(getComputedStyle(top).getPropertyValue('--transform-origin')).toMatch(/px top$/)
      } finally {
        spy.mockRestore()
      }
    })

    test('logical placements follow the direction of the page', async () => {
      await park()
      const { query } = render(`
        <div style="padding: 120px 300px">
          <button type="button" id="start" interestfor="start-hint">Start</button>
          <hint-popover id="start-hint" placement="inline-start">Beside</hint-popover>
        </div>
      `)
      const root = document.documentElement
      const hint = query<HintPopover>('#start-hint')
      try {
        // A top-layer hint's containing block is the viewport, so inline-start follows the page.
        root.dir = 'rtl'
        hint.open = true
        await expect.poll(() => hint.matches(':state(side-right)')).toBe(true)
        expect(Math.round(hint.getBoundingClientRect().left)).toBe(Math.round(query('#start').getBoundingClientRect().right + 6))
        hint.open = false
        await expect.poll(() => isOpen(hint)).toBe(false)

        root.dir = 'ltr'
        hint.open = true
        await expect.poll(() => hint.matches(':state(side-left)')).toBe(true)
        expect(Math.round(hint.getBoundingClientRect().right)).toBe(Math.round(query('#start').getBoundingClientRect().left - 6))
      } finally {
        root.removeAttribute('dir')
      }
    })

    test('sits above its trigger before the behavior mounts', async () => {
      await park()
      const { query } = render(`
        <div style="padding: 160px 200px">
          <button type="button" id="dormant" interestfor="dormant-hint">Dormant</button>
        </div>
        <hint-popover id="dormant-hint">Opened before the behavior loads</hint-popover>
      `)
      const hint = query<HintPopover>('#dormant-hint')
      const trigger = query('#dormant')
      // Nothing has woken the hint: the platform opens it with its trigger as the source.
      expect(hint.matches(':state(open)')).toBe(false)
      hint.showPopover({ source: trigger })
      if (CSS.supports('position-area: block-start')) {
        expect(Math.round(hint.getBoundingClientRect().bottom)).toBe(Math.round(trigger.getBoundingClientRect().top - 6))
      }
      // Once mounted, the element's own anchoring takes over at the same place.
      await expect.poll(() => hint.matches(':state(side-top)')).toBe(true)
      expect(Math.round(hint.getBoundingClientRect().bottom)).toBe(Math.round(trigger.getBoundingClientRect().top - 6))

      // A placement that doesn't face block-start leaves no offset behind.
      hint.placement = 'block-end'
      await expect.poll(() => hint.matches(':state(side-bottom)')).toBe(true)
      expect(Math.round(hint.getBoundingClientRect().top)).toBe(Math.round(trigger.getBoundingClientRect().bottom + 6))
      hint.placement = 'inline-end'
      await expect.poll(() => hint.matches(':state(side-right)')).toBe(true)
      const box = hint.getBoundingClientRect()
      const anchor = trigger.getBoundingClientRect()
      expect(Math.round(box.left)).toBe(Math.round(anchor.right + 6))
      expect(Math.abs(box.top + box.height / 2 - (anchor.top + anchor.height / 2))).toBeLessThan(2)
    })

    test('a hint shown by script anchors to its first trigger', async () => {
      await park()
      const { query } = render(`
        <div style="padding: 160px 200px">
          <button type="button" id="scripted" interestfor="scripted-hint">Scripted</button>
        </div>
        <hint-popover id="scripted-hint">Shown by script</hint-popover>
      `)
      const hint = query<HintPopover>('#scripted-hint')
      hint.showPopover()
      await expect.poll(() => hint.matches(':state(side-top)')).toBe(true)
      expect(Math.round(hint.getBoundingClientRect().bottom)).toBe(Math.round(query('#scripted').getBoundingClientRect().top - 6))
      expect(hint.open).toBe(true)
    })
  })

  describe('commands and events', () => {
    test('native popover commands show, toggle and hide it, anchored to the invoker', async () => {
      const { query } = render(`
        <div style="padding: 160px 200px">
          <button type="button" id="show" commandfor="info-hint" command="show-popover">Show</button>
          <button type="button" id="toggle" commandfor="info-hint" command="toggle-popover">Toggle</button>
          <button type="button" id="hide" commandfor="info-hint" command="hide-popover">Hide</button>
        </div>
        <hint-popover id="info-hint">Details</hint-popover>
      `)
      const hint = query<HintPopover>('#info-hint')
      await userEvent.click(query('#show'))
      await expect.poll(() => isOpen(hint)).toBe(true)
      await expect.poll(() => hint.matches(':state(side-top)')).toBe(true)
      expect(Math.round(hint.getBoundingClientRect().bottom)).toBe(Math.round(query('#show').getBoundingClientRect().top - 6))
      await userEvent.click(query('#hide'))
      await expect.poll(() => isOpen(hint)).toBe(false)
      await userEvent.click(query('#toggle'))
      await expect.poll(() => isOpen(hint)).toBe(true)
      await userEvent.click(query('#toggle'))
      await expect.poll(() => isOpen(hint)).toBe(false)
    })

    test('beforetoggle can cancel opening; toggle is a non-bubbling ToggleEvent', async () => {
      const { container, query } = render(toolbar)
      const hint = query<HintPopover>('#bold-hint')
      const bubbled: Event[] = []
      container.addEventListener('toggle', (event) => bubbled.push(event))

      hint.addEventListener('beforetoggle', (event) => event.preventDefault(), { once: true })
      hint.open = true
      expect(isOpen(hint)).toBe(false)
      // `open` follows the popover once the canceled attempt is over.
      await expect.poll(() => hint.open).toBe(false)
      expect(hint.hasAttribute('open')).toBe(false)

      const toggled = new Promise<ToggleEvent>((resolve) => hint.addEventListener('toggle', (event) => resolve(event as ToggleEvent), { once: true }))
      hint.open = true
      const event = await toggled
      expect(event).toBeInstanceOf(ToggleEvent)
      expect(event.newState).toBe('open')
      expect(event.bubbles).toBe(false)
      expect(bubbled).toHaveLength(0)
    })
  })

  describe('accessibility', () => {
    test('the trigger is described by its hint, which has the tooltip role', async () => {
      const { query } = render(`
        <div style="padding: 120px">
          <button type="button" id="first">First</button>
          <button type="button" id="save" interestfor="save-hint">Save</button>
        </div>
        <hint-popover id="save-hint">Save changes</hint-popover>
      `)
      const trigger = query('#save')
      const hint = query<HintPopover>('#save-hint')
      // Wired once the page is idle, before anyone hovers or focuses the trigger.
      await expect.poll(() => trigger.ariaDescribedByElements, { timeout: 3000 }).toEqual([hint])

      await tabTo(query('#first'), trigger)
      await expect.poll(() => isOpen(hint)).toBe(true)
      expect(trigger.ariaDescribedByElements).toEqual([hint])
      const tree = await accessibilityTree()
      if (tree.length) {
        // Once, although native interest invokers could add their own.
        expect(tree.find((node) => node.role === 'button' && node.name === 'Save')?.description).toBe('Save changes')
        expect(tree.find((node) => node.role === 'tooltip')?.name).toBe('Save changes')
      }
    })

    test('a description the author gave the trigger comes first', async () => {
      const { query } = render(`
        <div style="padding: 120px">
          <button type="button" id="first">First</button>
          <button type="button" id="save" interestfor="save-hint" aria-describedby="save-note">Save</button>
          <p id="save-note">Drafts sync to every device.</p>
        </div>
        <hint-popover id="save-hint">Save changes</hint-popover>
      `)
      const trigger = query('#save')
      const hint = query<HintPopover>('#save-hint')
      await tabTo(query('#first'), trigger)
      await expect.poll(() => isOpen(hint)).toBe(true)
      await expect.poll(() => trigger.ariaDescribedByElements).toEqual([query('#save-note'), hint])
      const tree = await accessibilityTree()
      if (tree.length) {
        expect(tree.find((node) => node.role === 'button' && node.name === 'Save')?.description).toBe('Drafts sync to every device. Save changes')
      }
    })

    test('follows the author when they change or remove the trigger\'s description', async () => {
      const { query } = render(`
        <div style="padding: 120px">
          <button type="button" id="first">First</button>
          <button type="button" id="save" interestfor="save-hint" aria-describedby="note-a">Save</button>
          <p id="note-a">Unsaved changes</p>
          <p id="note-b">Saved a minute ago</p>
        </div>
        <hint-popover id="save-hint">Save changes</hint-popover>
      `)
      const trigger = query('#save')
      const hint = query<HintPopover>('#save-hint')
      await expect.poll(() => trigger.ariaDescribedByElements, { timeout: 3000 }).toEqual([query('#note-a'), hint])

      trigger.setAttribute('aria-describedby', 'note-b')
      await tabTo(query('#first'), trigger)
      await expect.poll(() => isOpen(hint)).toBe(true)
      await sleep(50)
      expect(trigger.ariaDescribedByElements).toEqual([query('#note-b'), hint])

      trigger.removeAttribute('aria-describedby')
      await sleep(50)
      query('#first').focus()
      await tabTo(query('#first'), trigger)
      await sleep(50)
      expect(trigger.ariaDescribedByElements).toEqual([hint])
    })

    test('describes a trigger added after the hint woke up', async () => {
      const { container, query } = render(`
        <div data-rows style="padding: 120px">
          <button type="button" id="first">First</button>
          <button type="button" id="delete-1" interestfor="delete-hint">Delete</button>
        </div>
        <hint-popover id="delete-hint">Delete this row</hint-popover>
      `)
      const hint = query<HintPopover>('#delete-hint')
      await tabTo(query('#first'), query('#delete-1'))
      await expect.poll(() => isOpen(hint)).toBe(true)
      query('#first').focus()
      await expect.poll(() => isOpen(hint)).toBe(false)

      const late = document.createElement('button')
      late.type = 'button'
      late.textContent = 'Delete'
      late.setAttribute('interestfor', 'delete-hint')
      container.querySelector('[data-rows]')!.append(late)
      await expect.poll(() => late.ariaDescribedByElements, { timeout: 3000 }).toEqual([hint])

      // Pointed elsewhere, it lets go of the hint.
      late.setAttribute('interestfor', 'nothing')
      await expect.poll(() => late.ariaDescribedByElements ?? [], { timeout: 3000 }).toEqual([])
    })

    test('the shortcut stays out of the description', async () => {
      const { query } = render(`
        <div style="padding: 120px">
          <button type="button" id="first">First</button>
          <button type="button" id="copy" interestfor="copy-hint" aria-keyshortcuts="Control+C">Copy</button>
        </div>
        <hint-popover id="copy-hint">Copy selection</hint-popover>
      `)
      const trigger = query('#copy')
      const hint = query<HintPopover>('#copy-hint')
      await tabTo(query('#first'), trigger)
      await expect.poll(() => hint.querySelector('[data-part="shortcut"]')).not.toBeNull()
      const tree = await accessibilityTree()
      if (tree.length) {
        expect(tree.find((node) => node.role === 'button' && node.name === 'Copy')?.description).toBe('Copy selection')
        expect(tree.find((node) => node.role === 'tooltip')?.name).toBe('Copy selection')
      }
      query('#first').focus()
      await expect.poll(() => isOpen(hint)).toBe(false)
      const closed = await accessibilityTree()
      if (closed.length) {
        // Hidden, the hint's text may be read whole, but never as one run-on word.
        expect(closed.find((node) => node.role === 'button' && node.name === 'Copy')?.description).toMatch(/^Copy selection( |$)/)
      }
    })

    test('a hint that repeats the trigger\'s name is not read twice', async () => {
      const { query } = render(`
        <div style="padding: 120px">
          <button type="button" id="first">First</button>
          <button type="button" id="bold-icon" aria-label="Bold" interestfor="bold-icon-hint" aria-keyshortcuts="Meta+B"><b aria-hidden="true">B</b></button>
        </div>
        <hint-popover id="bold-icon-hint">Bold</hint-popover>
      `)
      const trigger = query('#bold-icon')
      const hint = query<HintPopover>('#bold-icon-hint')
      await tabTo(query('#first'), trigger)
      await expect.poll(() => isOpen(hint)).toBe(true)
      // The shortcut was added, and the hint still only repeats the name.
      await expect.poll(() => hint.querySelector('[data-part="shortcut"]')).not.toBeNull()
      await sleep(50)
      expect(trigger.ariaDescribedByElements ?? []).toEqual([])
      await expect.element(trigger).toHaveAccessibleName('Bold')

      // New words make it a description again.
      hint.firstChild!.textContent = 'Bold, or strong emphasis'
      query('#first').focus()
      await expect.poll(() => isOpen(hint)).toBe(false)
      await settle()
      await tabTo(query('#first'), trigger)
      await expect.poll(() => trigger.ariaDescribedByElements).toEqual([hint])
    })

    test('has no accessibility violations, closed and open', async () => {
      const { container, query } = render(toolbar)
      await expectNoA11yViolations(container)
      await tabTo(query('#before'), query('#bold'))
      await expect.poll(() => isOpen(query('#bold-hint'))).toBe(true)
      await expectNoA11yViolations(container)
    })
  })

  describe('touch', () => {
    test('long-press shows the hint; a tap does not', async ({ skip }) => {
      const { container, query } = render(toolbar)
      const trigger = query('#bold')
      const hint = query<HintPopover>('#bold-hint')
      await rest(container)
      const input = await longPress(trigger, { pointer: 'touch', duration: 80 })
      if (input !== 'touch') skip('real touch input is Chromium only; the mouse fallback is a press, not a long-press')
      await sleep(900)
      expect(isOpen(hint)).toBe(false)

      const interest = nativeInterest() || 'interestForPolyfillInstalled' in globalThis
      if (!interest) skip('long-press comes from interest invokers, native or polyfilled; this engine has neither')
      await longPress(trigger, { pointer: 'touch', duration: 900 })
      await expect.poll(() => isOpen(hint)).toBe(true)
      // It stays once the finger lifts, past close-delay.
      await sleep(400)
      expect(isOpen(hint)).toBe(true)
      // The next tap elsewhere closes it.
      await longPress(query('[data-rest]'), { pointer: 'touch', duration: 40 })
      await expect.poll(() => isOpen(hint)).toBe(false)
    })
  })

  describe('lifecycle', () => {
    test('detaching closes it; reattached, it works again', async () => {
      const { container, query } = render(toolbar)
      const hint = query<HintPopover>('#bold-hint')
      const bold = query('#bold')
      await tabTo(query('#before'), bold)
      await expect.poll(() => isOpen(hint)).toBe(true)

      hint.remove()
      await nextFrame()
      expect(hint.open).toBe(false)
      container.append(hint)
      expect(isOpen(hint)).toBe(false)

      query('#before').focus()
      await tabTo(query('#before'), bold)
      await expect.poll(() => isOpen(hint), { timeout: 500 }).toBe(true)
    })

    test('a move keeps the element but closes the hint', async () => {
      const { container, query } = render(toolbar)
      const hint = query<HintPopover>('#bold-hint')
      await tabTo(query('#before'), query('#bold'))
      await expect.poll(() => hint.matches(':state(open)')).toBe(true)
      container.prepend(hint)
      await expect.poll(() => hint.open).toBe(false)
      expect(isOpen(hint)).toBe(false)
      expect(hint.matches(':state(open)')).toBe(false)
    })

    test(`${1000} dormant hints connect within 50 ms`, () => {
      const warm = document.createElement('hint-popover')
      document.body.append(warm)
      warm.remove()

      const runs: number[] = []
      for (let run = 0; run < 5; run++) {
        const container = document.createElement('div')
        document.body.append(container)
        const fragment = document.createDocumentFragment()
        for (let index = 0; index < 1000; index++) {
          const hint = document.createElement('hint-popover')
          hint.id = `hint-${run}-${index}`
          hint.textContent = 'Hint'
          fragment.append(hint)
        }
        const start = performance.now()
        container.append(fragment)
        runs.push(performance.now() - start)
        expect(container.lastElementChild?.getAttribute('popover')).toBe('hint')
        container.remove()
      }
      const median = runs.toSorted((a, b) => a - b)[2]!
      console.info(`[perf] 1000 dormant hint-popovers connect in ${median.toFixed(1)} ms (runs ${runs.map(Math.round).join(', ')})`)
      expect(median).toBeLessThan(50)
    })
  })
})

const nativeInterest = () => 'interestForElement' in HTMLButtonElement.prototype

interface AXNode {
  role: string
  name: string
  description: string
}

/** Chromium's accessibility tree of the test frame, through CDP (native path only). */
async function accessibilityTree(): Promise<AXNode[]> {
  if (server.browser !== 'chromium') return []
  // explicit: the provider's CDP method types aren't referenced by the test tsconfig
  const session = cdp() as unknown as { send(method: string, params?: object): Promise<unknown> }
  type Frame = { frame: { id: string; url: string }; childFrames?: Frame[] }
  const { frameTree } = (await session.send('Page.getFrameTree')) as { frameTree: Frame }
  const frames: Frame['frame'][] = []
  const visit = (node: Frame) => {
    frames.push(node.frame)
    node.childFrames?.forEach(visit)
  }
  visit(frameTree)
  const nodes: AXNode[] = []
  type RawNode = { role?: { value?: string }; name?: { value?: string }; description?: { value?: string }; ignored?: boolean }
  for (const frame of frames) {
    const result = (await session.send('Accessibility.getFullAXTree', { frameId: frame.id })) as { nodes: RawNode[] }
    for (const node of result.nodes) {
      if (node.ignored) continue
      nodes.push({ role: node.role?.value ?? '', name: node.name?.value ?? '', description: node.description?.value ?? '' })
    }
  }
  return nodes
}
