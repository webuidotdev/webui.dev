// Browser-mode tests (Vitest + Playwright: Chromium, Firefox, WebKit, plus the polyfill project).
// Tests never import skins: behavior and accessibility must work without CSS. The panel sizes
// below come from a test stylesheet, so no author node carries a style attribute.
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest'
import { page, server, userEvent } from 'vitest/browser'
import { expectNoA11yViolations } from '@ui/test/axe'
import { fixture, nextFrame, oneEvent, render } from '@ui/test/fixture'
import { drag, swipe, wheel } from '@ui/test/gestures'
import type { SheetView } from './schema'

type Sheet = InstanceType<typeof SheetView>

const VIEWPORT = 720

/** Test-only geometry: a 600px panel (medium = 360, large = 600), and a 240px one. */
const testSheet = new CSSStyleSheet()
testSheet.replaceSync(`
  .panel { block-size: 600px; }
  .short { block-size: 240px; }
  .drawer { inline-size: 320px; }
  .under { position: fixed; inset: 0 0 auto auto; }
  .list { block-size: 400px; overflow: auto; }
  .list > p { block-size: 1200px; margin: 0; }
  /* What a skin does: the container's ::backdrop follows the sheet through --sheet-progress.
     Black over the white page, so the rendered gray reads the opacity: 255 × (1 − opacity). */
  :is(dialog, [popover])::backdrop { background: rgb(0 0 0); opacity: var(--sheet-progress); }
`)
document.adoptedStyleSheets = [...document.adoptedStyleSheets, testSheet]

afterEach(() => {
  vi.restoreAllMocks()
})

const markup = ({ detents = 'medium large', closedby = 'any', attrs = '' } = {}) => `
  <div>
    <button type="button" commandfor="share" command="show-modal">Share</button>
    <dialog id="share" closedby="${closedby}" aria-labelledby="share-title">
      <sheet-view id="share-sheet" detents="${detents}" ${attrs}>
        <article class="panel">
          <button type="button" data-part="handle" aria-label="Resize sheet"></button>
          <h2 id="share-title">Share</h2>
          <form method="dialog">
            <button type="submit" value="sent">Send</button>
          </form>
          <button type="button" commandfor="share" command="close" value="done">Done</button>
          <button type="button" commandfor="share" command="request-close" value="later">Later</button>
          <button type="button" commandfor="share-sheet" command="--expand">Expand</button>
          <button type="button" commandfor="share-sheet" command="--collapse">Collapse</button>
          <button type="button" commandfor="share-sheet" command="--detent" data-detent="large">Large</button>
        </article>
      </sheet-view>
    </dialog>
  </div>
`

function parts(root: ParentNode) {
  const dialog = root.querySelector('dialog') as HTMLDialogElement
  const sheet = root.querySelector('sheet-view') as Sheet
  const panel = sheet.firstElementChild as HTMLElement
  return { dialog, sheet, panel }
}

/** How far the sheet is open: the visible panel height (bottom sheets). */
const openBy = (sheet: HTMLElement) => sheet.scrollTop

const snapped = (sheet: HTMLElement) => sheet.matches(':state(snapped)')

async function openWithButton(root: ParentNode) {
  const { dialog, sheet } = parts(root)
  await userEvent.click(page.getByRole('button', { name: 'Share' }))
  expect(dialog.open).toBe(true)
  await expect.poll(() => snapped(sheet), { timeout: 3000 }).toBe(true)
  return parts(root)
}

/** Stubs `prefers-reduced-motion: reduce` for the JS paths (before the element mounts). */
function reduceMotion() {
  const native = window.matchMedia.bind(window)
  vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => {
    if (!query.includes('prefers-reduced-motion')) return native(query)
    // explicit: a stand-in with the members the element and its controllers use
    return {
      matches: query.includes('reduce'),
      media: query,
      onchange: null,
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
      dispatchEvent: () => false,
    } as MediaQueryList
  })
}

/**
 * The rendered gray (0 black, 255 white) at the middle of the page's body, which sits above the
 * panels here. Read from a screenshot: WebKit's `getComputedStyle(dialog, '::backdrop')` gave
 * opacity 1 at medium on CI (29 Nov 2026), so the pixels are what the engines are compared on.
 */
async function grayAbovePanel() {
  const base64 = await page.screenshot({ save: false })
  const image = new Image()
  image.src = `data:image/png;base64,${base64}`
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth
  canvas.height = image.naturalHeight
  const context = canvas.getContext('2d')!
  context.drawImage(image, 0, 0)
  const [r = 0, g = 0, b = 0] = context.getImageData(Math.floor(image.naturalWidth / 2), Math.floor(image.naturalHeight / 2), 1, 1).data
  return (r + g + b) / 3
}

/**
 * Waits for the gray above the panel to settle between `min` and `max`. On a timeout the failure
 * says what the engine made of the container's progress animation: CI is where WebKit and Firefox
 * run, so the message is all there is to go on.
 */
async function grayBetween(dialog: Element, min: number, max: number) {
  let gray = Number.NaN
  try {
    await vi.waitFor(
      async () => {
        gray = await grayAbovePanel()
        if (!(gray > min && gray < max)) throw new Error('not yet')
      },
      { timeout: 3000, interval: 100 },
    )
  } catch {
    expect.fail(`gray ${Math.round(gray)}, expected ${min} to ${max}. ${progressReport(dialog)}`)
  }
}

function progressReport(dialog: Element) {
  const sheet = dialog.querySelector(':scope > sheet-view') as HTMLElement
  const backdrop = getComputedStyle(dialog, '::backdrop')
  const animations = dialog.getAnimations().map((animation) => {
    const timing = animation.effect?.getComputedTiming()
    const name = (animation as CSSAnimation).animationName ?? animation.id
    return `${name} on ${animation.timeline?.constructor.name}, ${animation.playState}, time ${String(animation.currentTime)}, progress ${timing?.progress}, duration ${String(timing?.duration)}`
  })
  return [
    `timeline-scope ${CSS.supports('timeline-scope', '--a')}, scroll() ${CSS.supports('animation-timeline', 'scroll()')}`,
    `dialog --sheet-progress "${getComputedStyle(dialog).getPropertyValue('--sheet-progress')}"`,
    `::backdrop --sheet-progress "${backdrop.getPropertyValue('--sheet-progress')}", opacity ${backdrop.opacity}`,
    `scroll ${Math.round(sheet.scrollTop)} of ${sheet.scrollHeight - sheet.clientHeight}, scroll-timeline "${getComputedStyle(sheet).getPropertyValue('scroll-timeline-name')}"`,
    `animations: ${animations.join(' | ') || 'none'}`,
  ].join('; ')
}

/** Scroll positions of a run of frames, to tell an animation from a jump. */
async function framesOf(sheet: HTMLElement, count = 6) {
  const values: number[] = []
  for (let i = 0; i < count; i++) {
    await nextFrame()
    values.push(openBy(sheet))
  }
  return values
}

// Runs first: the element is still undefined here, so this checks the upgrade path.
describe('before definition', () => {
  test('keeps properties set before upgrade', async () => {
    const element = fixture<Sheet>('<sheet-view><article>Panel</article></sheet-view>')
    Object.assign(element, { detents: '30svh 80svh', side: 'top', dismissible: false })

    // Open before the element exists (a map app showing its sheet at load).
    const { container: early } = render(`
      <dialog id="early" popover="manual" aria-label="Places">
        <sheet-view detents="120px large" dismissible="false"><article class="panel">Nearby</article></sheet-view>
      </dialog>
    `)
    const earlyDialog = early.querySelector('dialog') as HTMLDialogElement
    earlyDialog.showPopover()
    const earlySheet = early.querySelector('sheet-view') as HTMLElement

    await import('./define')

    // Placed on its first detent without an enter animation.
    await expect.poll(() => earlySheet.matches(':state(snapped)'), { timeout: 3000 }).toBe(true)
    expect(earlySheet.scrollTop).toBeCloseTo(120, 0)
    earlyDialog.hidePopover()

    expect(customElements.get('sheet-view')).toBeDefined()
    expect(element.detents).toBe('30svh 80svh')
    expect(element.side).toBe('top')
    expect(element.dismissible).toBe(false)
    await expect.element(element).toHaveAttribute('dismissible', 'false')
  })
})

describe('sheet-view', () => {
  beforeAll(async () => {
    await import('./define')
  })

  describe('attributes and properties', () => {
    test('reflect as the schema says', async () => {
      const { sheet } = parts(render(markup()).container)

      expect(sheet.detents).toBe('medium large')
      expect(sheet.side).toBe('bottom')
      expect(sheet.dismissible).toBe(true)
      expect(sheet.morph).toBe(false)

      sheet.setAttribute('side', 'end')
      expect(sheet.side).toBe('end')
      await expect.poll(() => sheet.matches(':state(side-end)')).toBe(true)

      sheet.dismissible = false
      await expect.element(sheet).toHaveAttribute('dismissible', 'false')
      sheet.removeAttribute('dismissible')
      expect(sheet.dismissible).toBe(true)

      sheet.morph = true
      await expect.element(sheet).toHaveAttribute('morph', '')
      sheet.detent = 'large'
      await expect.element(sheet).toHaveAttribute('detent', 'large')
    })

    test('an unknown side falls back to bottom', async () => {
      const { sheet } = parts(render(markup({ attrs: 'side="left"' })).container)
      await expect.poll(() => sheet.matches(':state(side-bottom)')).toBe(true)
    })
  })

  describe('opening', () => {
    test('opens from a show-modal button, animates in and rests on the first detent', async () => {
      const { container } = render(markup())
      const { dialog, sheet } = parts(container)

      await userEvent.click(page.getByRole('button', { name: 'Share' }))

      expect(dialog.open).toBe(true)
      expect(sheet.matches(':state(open)')).toBe(true)
      const frames = await framesOf(sheet, 4)
      // Animated: it moves over several frames, from closed toward the detent.
      expect(frames[0]).toBeLessThan(VIEWPORT / 2)
      expect(new Set(frames.map(Math.round)).size).toBeGreaterThan(1)

      await expect.poll(() => snapped(sheet), { timeout: 3000 }).toBe(true)
      expect(openBy(sheet)).toBeCloseTo(VIEWPORT / 2, 0)
      expect(sheet.detent).toBe('medium')
      await expect.element(sheet).toHaveAttribute('detent', 'medium')
    })

    test('opens at the detent named by `detent`, and returns to it when closed', async () => {
      const { container } = render(markup({ attrs: 'detent="large"' }))
      const { dialog, sheet } = await openWithButton(container)

      expect(openBy(sheet)).toBeCloseTo(600, 0)

      sheet.detent = 'medium'
      await expect.poll(() => openBy(sheet), { timeout: 3000 }).toBeCloseTo(VIEWPORT / 2, 0)

      dialog.close()
      await expect.poll(() => sheet.matches(':state(open)')).toBe(false)
      expect(sheet.detent).toBe('large')
    })

    test('publishes --detent-height', async () => {
      const { container } = render(markup())
      const { sheet } = await openWithButton(container)

      const rule = [...sheet.shadowRoot!.adoptedStyleSheets].flatMap((adopted) => [...adopted.cssRules]).map((cssRule) => cssRule.cssText).join('\n')
      expect(rule).toContain('--detent-height: 360px')
    })
  })

  describe('commands', () => {
    test('--expand, --collapse and --detent move between detents', async () => {
      const { container } = render(markup())
      const { sheet } = await openWithButton(container)

      await userEvent.click(page.getByRole('button', { name: 'Expand' }))
      await expect.poll(() => openBy(sheet), { timeout: 3000 }).toBeCloseTo(600, 0)
      await expect.poll(() => snapped(sheet)).toBe(true)
      expect(sheet.detent).toBe('large')
      await expect.element(page.getByRole('button', { name: 'Expand' })).toHaveAttribute('aria-disabled', 'true')

      await userEvent.click(page.getByRole('button', { name: 'Collapse' }))
      await expect.poll(() => openBy(sheet), { timeout: 3000 }).toBeCloseTo(VIEWPORT / 2, 0)
      await expect.poll(() => sheet.detent).toBe('medium')
      await expect.element(page.getByRole('button', { name: 'Collapse' })).toHaveAttribute('aria-disabled', 'true')

      await userEvent.click(page.getByRole('button', { name: 'Large' }))
      await expect.poll(() => sheet.detent, { timeout: 3000 }).toBe('large')
    })

    test('detentchange bubbles once per change, and not for property writes', async () => {
      const { container } = render(markup())
      const { sheet } = await openWithButton(container)
      const events: CustomEvent[] = []
      container.addEventListener('detentchange', (event) => events.push(event as CustomEvent))

      await userEvent.click(page.getByRole('button', { name: 'Expand' }))
      await expect.poll(() => events.length, { timeout: 3000 }).toBe(1)
      expect(events[0]!.detail).toEqual({ detent: 'large', index: 1 })
      expect(events[0]!.bubbles).toBe(true)
      expect(events[0]!.composed).toBe(true)
      expect(events[0]!.cancelable).toBe(false)

      // Already there (the invoker says so): nothing moves, nothing fires.
      const expand = (await page.getByRole('button', { name: 'Expand' }).findElement()) as HTMLButtonElement
      expect(expand.getAttribute('aria-disabled')).toBe('true')
      expand.click()
      sheet.detent = 'medium'
      await expect.poll(() => sheet.detent, { timeout: 3000 }).toBe('medium')
      await expect.poll(() => snapped(sheet)).toBe(true)
      await new Promise((resolve) => setTimeout(resolve, 100))
      expect(events).toHaveLength(1)
    })
  })

  describe('closing', () => {
    test('Escape animates out, then closes', async () => {
      const { container } = render(markup())
      const { dialog, sheet } = await openWithButton(container)
      const closed = oneEvent(dialog, 'close')

      await userEvent.keyboard('{Escape}')

      expect(dialog.open).toBe(true)
      const frames = await framesOf(sheet, 3)
      expect(frames.at(-1)!).toBeLessThan(VIEWPORT / 2)
      await closed
      expect(dialog.open).toBe(false)
      expect(sheet.matches(':state(open)')).toBe(false)
    })

    test('a close command animates out, then closes with the invoker value', async () => {
      const { container } = render(markup())
      const { dialog, sheet } = await openWithButton(container)
      dialog.returnValue = ''

      await userEvent.click(page.getByRole('button', { name: 'Done' }))

      expect(dialog.open).toBe(true)
      expect(openBy(sheet)).toBeGreaterThan(0)
      await expect.poll(() => dialog.open, { timeout: 3000 }).toBe(false)
      expect(dialog.returnValue).toBe('done')
    })

    test('a request-close command asks first, then animates out with the invoker value', async () => {
      const { container } = render(markup())
      const { dialog } = await openWithButton(container)
      dialog.returnValue = ''
      let asked = 0
      dialog.addEventListener('cancel', () => asked++)

      await userEvent.click(page.getByRole('button', { name: 'Later' }))

      expect(asked).toBe(1)
      expect(dialog.open).toBe(true)
      await expect.poll(() => dialog.open, { timeout: 3000 }).toBe(false)
      expect(dialog.returnValue).toBe('later')
    })

    test('requestClose() from app code animates out too', async () => {
      const { container } = render(markup())
      const { dialog, sheet } = await openWithButton(container)
      const closes: Event[] = []
      dialog.addEventListener('close', (event) => closes.push(event))

      dialog.requestClose()

      expect(dialog.open).toBe(true)
      expect(openBy(sheet)).toBeGreaterThan(0)
      await expect.poll(() => dialog.open, { timeout: 3000 }).toBe(false)
      // The dialog fires `close` in a task after it closes, so wait for it rather than assume it.
      await expect.poll(() => closes.length).toBe(1)
    })

    test('a method=dialog submit animates out and keeps returnValue', async () => {
      const { container } = render(markup())
      const { dialog } = await openWithButton(container)
      dialog.returnValue = ''

      await userEvent.click(page.getByRole('button', { name: 'Send' }))

      expect(dialog.open).toBe(true)
      await expect.poll(() => dialog.open, { timeout: 3000 }).toBe(false)
      expect(dialog.returnValue).toBe('sent')
    })

    test('a press outside the panel closes a light-dismiss dialog', async () => {
      const { container } = render(markup())
      const { dialog, panel } = await openWithButton(container)

      const box = panel.getBoundingClientRect()
      await userEvent.click(page.getByRole('dialog'), { position: { x: 40, y: Math.max(10, box.top - 60) } })

      await expect.poll(() => dialog.open, { timeout: 3000 }).toBe(false)
    })

    test('without closedby="any" a press outside keeps it open', async () => {
      const { container } = render(markup({ closedby: 'closerequest' }))
      const { dialog, panel } = await openWithButton(container)

      await userEvent.click(page.getByRole('dialog'), { position: { x: 40, y: Math.max(10, panel.getBoundingClientRect().top - 60) } })
      await new Promise((resolve) => setTimeout(resolve, 300))

      expect(dialog.open).toBe(true)
    })

    test('an app that cancels `cancel` keeps the sheet open', async () => {
      const { container } = render(markup())
      const { dialog, sheet } = await openWithButton(container)
      dialog.addEventListener('cancel', (event) => event.preventDefault())

      await userEvent.keyboard('{Escape}')
      await new Promise((resolve) => setTimeout(resolve, 400))

      expect(dialog.open).toBe(true)
      expect(openBy(sheet)).toBeCloseTo(VIEWPORT / 2, 0)
    })

    test('dialog.close() from app code closes at once', async () => {
      const { container } = render(markup())
      const { dialog, sheet } = await openWithButton(container)

      dialog.close()

      expect(dialog.open).toBe(false)
      await expect.poll(() => sheet.matches(':state(open)')).toBe(false)
    })
  })

  describe('mouse drag', () => {
    test('a drag down past the lowest detent closes it', async () => {
      const { container } = render(markup())
      const { dialog, panel } = await openWithButton(container)

      await drag(panel, { at: { x: 200, y: 40 }, dy: 300, steps: 12, duration: 120 })

      await expect.poll(() => dialog.open, { timeout: 3000 }).toBe(false)
    })

    test('a small, slow drag snaps back', async () => {
      const { container } = render(markup())
      const { dialog, sheet, panel } = await openWithButton(container)

      await drag(panel, { at: { x: 200, y: 40 }, dy: 40, steps: 8, duration: 200, settle: 150 })

      await expect.poll(() => snapped(sheet), { timeout: 3000 }).toBe(true)
      expect(dialog.open).toBe(true)
      expect(openBy(sheet)).toBeCloseTo(VIEWPORT / 2, 0)
    })

    test('a flick up commits to the next detent', async () => {
      const { container } = render(markup())
      const { sheet, panel } = await openWithButton(container)

      await drag(panel, { at: { x: 200, y: 40 }, dy: -60, steps: 6, duration: 60 })

      await expect.poll(() => sheet.detent, { timeout: 3000 }).toBe('large')
      await expect.poll(() => snapped(sheet), { timeout: 3000 }).toBe(true)
      expect(openBy(sheet)).toBeCloseTo(600, 0)
    })
  })

  describe('handle', () => {
    test('steps through the detents from the keyboard, and says where it is', async () => {
      const { container } = render(markup())
      const { sheet } = await openWithButton(container)
      const handle = page.getByRole('button', { name: 'Resize sheet' })
      await expect.element(handle).toHaveAttribute('aria-expanded', 'false')

      ;(await handle.findElement()).focus()
      await userEvent.keyboard('{ArrowUp}')

      // Keyboard-initiated: it jumps.
      expect(openBy(sheet)).toBeCloseTo(600, 0)
      await expect.element(handle).toHaveAttribute('aria-expanded', 'true')
      await expect.poll(() => document.querySelector('[role="status"]')?.textContent ?? '', { timeout: 2000 }).toMatch(/83/)

      await userEvent.keyboard('{ArrowDown}')
      expect(openBy(sheet)).toBeCloseTo(VIEWPORT / 2, 0)
      await expect.element(handle).toHaveAttribute('aria-expanded', 'false')

      await userEvent.keyboard('{Enter}')
      expect(openBy(sheet)).toBeCloseTo(600, 0)
      await userEvent.keyboard('{Enter}')
      expect(openBy(sheet)).toBeCloseTo(VIEWPORT / 2, 0)

      await userEvent.keyboard('{End}')
      expect(sheet.detent).toBe('large')
      await userEvent.keyboard('{Home}')
      expect(sheet.detent).toBe('medium')
    })

    test('a click cycles, animated', async () => {
      const { container } = render(markup())
      const { sheet } = await openWithButton(container)

      await userEvent.click(page.getByRole('button', { name: 'Resize sheet' }))

      await expect.poll(() => sheet.detent, { timeout: 3000 }).toBe('large')
      await expect.poll(() => snapped(sheet)).toBe(true)
    })
  })

  describe('containers', () => {
    test('a non-modal popover sheet leaves the page usable', async () => {
      const { container } = render(`
        <div>
          <button type="button" class="under">Behind</button>
          <button type="button" commandfor="places" command="toggle-popover">Places</button>
          <dialog id="places" popover="manual" aria-label="Places">
            <sheet-view detents="120px medium large">
              <article class="panel"><button type="button" data-part="handle" aria-label="Resize sheet"></button><p>Nearby</p></article>
            </sheet-view>
          </dialog>
        </div>
      `)
      const { dialog, sheet } = parts(container)
      let behind = 0
      container.querySelector('.under')!.addEventListener('click', () => behind++)

      await userEvent.click(page.getByRole('button', { name: 'Places' }))
      expect(dialog.matches(':popover-open')).toBe(true)
      await expect.poll(() => snapped(sheet), { timeout: 3000 }).toBe(true)
      expect(openBy(sheet)).toBeCloseTo(120, 0)

      await userEvent.click(page.getByRole('button', { name: 'Behind' }))
      expect(behind).toBe(1)
      expect(dialog.matches(':popover-open')).toBe(true)
      // Focused page content stays clear of the sheet (WCAG 2.4.11).
      const padding = () => getComputedStyle(document.documentElement).scrollPaddingBottom
      expect(padding()).toBe('120px')

      await userEvent.click(page.getByRole('button', { name: 'Places' }))
      expect(dialog.matches(':popover-open')).toBe(true)
      await expect.poll(() => dialog.matches(':popover-open'), { timeout: 3000 }).toBe(false)
      expect(padding()).toBe('auto')
    })

    test('a modal sheet leaves the page scroll padding alone', async () => {
      const { container } = render(markup())
      await openWithButton(container)
      expect(getComputedStyle(document.documentElement).scrollPaddingBottom).toBe('auto')
    })

    test('an auto popover closes on Escape with the animation', async () => {
      const { container } = render(`
        <div>
          <button type="button" commandfor="menu" command="toggle-popover">Menu</button>
          <div id="menu" popover aria-label="Menu">
            <sheet-view detents="content"><nav class="short"><a href="#a">Home</a></nav></sheet-view>
          </div>
        </div>
      `)
      const popover = container.querySelector('#menu') as HTMLElement
      const sheet = popover.querySelector('sheet-view') as Sheet
      await userEvent.click(page.getByRole('button', { name: 'Menu' }))
      await expect.poll(() => snapped(sheet), { timeout: 3000 }).toBe(true)
      expect(openBy(sheet)).toBeCloseTo(240, 0)

      ;(popover.querySelector('a') as HTMLElement).focus()
      await userEvent.keyboard('{Escape}')

      expect(popover.matches(':popover-open')).toBe(true)
      await expect.poll(() => popover.matches(':popover-open'), { timeout: 3000 }).toBe(false)
    })

    test('an auto popover closes on a press outside the panel, animated', async () => {
      const { container } = render(`
        <div>
          <button type="button" commandfor="menu" command="toggle-popover">Menu</button>
          <div id="menu" popover aria-label="Menu">
            <sheet-view detents="content"><nav class="short"><a href="#a">Home</a></nav></sheet-view>
          </div>
        </div>
      `)
      const popover = container.querySelector('#menu') as HTMLElement
      const sheet = popover.querySelector('sheet-view') as Sheet
      await userEvent.click(page.getByRole('button', { name: 'Menu' }))
      await expect.poll(() => snapped(sheet), { timeout: 3000 }).toBe(true)

      await userEvent.click(page.elementLocator(popover), { position: { x: 40, y: 40 } })

      expect(popover.matches(':popover-open')).toBe(true)
      await expect.poll(() => popover.matches(':popover-open'), { timeout: 3000 }).toBe(false)
    })

    test('showing a popover sheet again while it animates out brings it back', async () => {
      const { container } = render(`
        <div>
          <button type="button" commandfor="places" command="toggle-popover">Places</button>
          <dialog id="places" popover="manual" aria-label="Places">
            <sheet-view detents="medium"><article class="panel"><p>Nearby</p></article></sheet-view>
          </dialog>
        </div>
      `)
      const { dialog, sheet } = parts(container)
      const places = page.getByRole('button', { name: 'Places' })
      await userEvent.click(places)
      await expect.poll(() => snapped(sheet), { timeout: 3000 }).toBe(true)

      await userEvent.click(places)
      await nextFrame()
      await userEvent.click(places)

      await expect.poll(() => snapped(sheet), { timeout: 3000 }).toBe(true)
      expect(dialog.matches(':popover-open')).toBe(true)
      expect(openBy(sheet)).toBeCloseTo(VIEWPORT / 2, 0)
    })

    test('a nested sheet covers its parent', async () => {
      const { container } = render(`
        <div>
          <button type="button" commandfor="outer" command="show-modal">Settings</button>
          <dialog id="outer" aria-label="Settings">
            <sheet-view id="outer-sheet">
              <article class="panel">
                <button type="button" commandfor="inner" command="show-modal">Account</button>
                <dialog id="inner" aria-label="Account">
                  <sheet-view detents="large"><article class="short"><button type="button" commandfor="inner" command="close">Back</button></article></sheet-view>
                </dialog>
              </article>
            </sheet-view>
          </dialog>
        </div>
      `)
      const outer = container.querySelector('#outer-sheet') as Sheet
      const inner = container.querySelector('#inner sheet-view') as Sheet
      await userEvent.click(page.getByRole('button', { name: 'Settings' }))
      await expect.poll(() => snapped(outer), { timeout: 3000 }).toBe(true)
      expect(outer.matches(':state(covered)')).toBe(false)

      await userEvent.click(page.getByRole('button', { name: 'Account' }))

      expect(outer.matches(':state(covered)')).toBe(true)
      const rules = () => [...outer.shadowRoot!.adoptedStyleSheets].flatMap((sheet) => [...sheet.cssRules]).map((rule) => rule.cssText).join('\n')
      expect(rules()).toContain('--nested-count: 1')
      await expect.poll(() => snapped(inner), { timeout: 3000 }).toBe(true)

      // The top sheet has nothing above it: it doesn't inherit its parent's count.
      expect(getComputedStyle(inner).getPropertyValue('--nested-count').trim()).toBe('0')

      await userEvent.click(page.getByRole('button', { name: 'Back' }))
      await expect.poll(() => outer.matches(':state(covered)'), { timeout: 3000 }).toBe(false)
      expect(rules()).toContain('--nested-count: 0')
      expect((container.querySelector('#outer') as HTMLDialogElement).open).toBe(true)
    })
  })

  describe('sides', () => {
    test('a start drawer slides in along the inline axis and closes on Escape', async () => {
      const { container } = render(`
        <div>
          <button type="button" commandfor="nav" command="show-modal">Menu</button>
          <dialog id="nav" aria-label="Navigation">
            <sheet-view side="start" detents="content">
              <nav class="drawer"><a href="#one">One</a></nav>
            </sheet-view>
          </dialog>
        </div>
      `)
      const { dialog, sheet } = parts(container)
      await userEvent.click(page.getByRole('button', { name: 'Menu' }))
      await expect.poll(() => snapped(sheet), { timeout: 3000 }).toBe(true)
      expect(sheet.matches(':state(side-start)')).toBe(true)
      // The panel sits at the inline start, fully shown.
      const panel = sheet.firstElementChild as HTMLElement
      expect(Math.round(panel.getBoundingClientRect().left)).toBe(0)
      expect(Math.round(panel.getBoundingClientRect().width)).toBe(320)

      await userEvent.keyboard('{Escape}')
      await expect.poll(() => dialog.open, { timeout: 3000 }).toBe(false)
    })

    test('an end drawer in right-to-left sits on the left', async () => {
      const { container } = render(`
        <div dir="rtl">
          <button type="button" commandfor="nav" command="show-modal">Menu</button>
          <dialog id="nav" aria-label="Navigation">
            <sheet-view side="end" detents="content">
              <nav class="drawer"><a href="#one">One</a></nav>
            </sheet-view>
          </dialog>
        </div>
      `)
      const { sheet } = parts(container)
      await userEvent.click(page.getByRole('button', { name: 'Menu' }))
      await expect.poll(() => snapped(sheet), { timeout: 3000 }).toBe(true)
      const panel = sheet.firstElementChild as HTMLElement
      expect(Math.round(panel.getBoundingClientRect().left)).toBe(0)
    })

    test('a top sheet hangs from the top edge', async () => {
      const { container } = render(markup({ attrs: 'side="top"' }))
      const { sheet, panel } = await openWithButton(container)
      expect(sheet.matches(':state(side-top)')).toBe(true)
      // Medium: the lower 360px of the 600px panel show under the top edge.
      expect(Math.round(panel.getBoundingClientRect().bottom)).toBe(VIEWPORT / 2)
    })
  })

  describe('dismissible', () => {
    test('dismissible="false" snaps back from a drag past the lowest detent', async () => {
      const { container } = render(markup({ attrs: 'dismissible="false"' }))
      const { dialog, sheet, panel } = await openWithButton(container)

      await drag(panel, { at: { x: 200, y: 40 }, dy: 300, steps: 12, duration: 120 })

      await expect.poll(() => snapped(sheet), { timeout: 3000 }).toBe(true)
      expect(dialog.open).toBe(true)
      expect(openBy(sheet)).toBeCloseTo(VIEWPORT / 2, 0)
    })
  })

  describe('reduced motion', () => {
    test('opens, moves and closes without animation', async () => {
      reduceMotion()
      const { container } = render(markup())
      const { dialog, sheet } = parts(container)

      await userEvent.click(page.getByRole('button', { name: 'Share' }))
      await nextFrame()
      expect(openBy(sheet)).toBeCloseTo(VIEWPORT / 2, 0)
      expect(snapped(sheet)).toBe(true)

      await userEvent.click(page.getByRole('button', { name: 'Expand' }))
      expect(openBy(sheet)).toBeCloseTo(600, 0)

      await userEvent.keyboard('{Escape}')
      expect(dialog.open).toBe(false)
    })

    test('waits for a skin\'s crossfade before it closes', async () => {
      reduceMotion()
      // What the skin does under reduce: the host fades out while `ending`.
      const fade = new CSSStyleSheet()
      fade.replaceSync(`
        sheet-view.fade:state(open) { transition: opacity 150ms linear; }
        sheet-view.fade:state(open):state(ending) { opacity: 0; }
      `)
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, fade]
      try {
        const { container } = render(markup({ attrs: 'class="fade"' }))
        const { dialog, sheet } = await openWithButton(container)
        const closed = oneEvent(dialog, 'close')

        await userEvent.keyboard('{Escape}')

        expect(dialog.open).toBe(true)
        expect(sheet.matches(':state(ending)')).toBe(true)
        // The position doesn't move: only the fade runs.
        expect(openBy(sheet)).toBeCloseTo(VIEWPORT / 2, 0)
        await closed
        expect(sheet.matches(':state(ending)')).toBe(false)
      } finally {
        document.adoptedStyleSheets = document.adoptedStyleSheets.filter((entry) => entry !== fade)
      }
    })

    test('a mouse release still springs, without bounce', async () => {
      reduceMotion()
      const { container } = render(markup())
      const { sheet, panel } = parts(container)
      await userEvent.click(page.getByRole('button', { name: 'Share' }))
      await expect.poll(() => snapped(sheet), { timeout: 3000 }).toBe(true)

      await drag(panel, { at: { x: 200, y: 40 }, dy: -100, steps: 8, duration: 200, settle: 150 })
      const frames = await framesOf(sheet, 3)

      // Moving back to medium over several frames, not a jump.
      expect(new Set(frames.map(Math.round)).size).toBeGreaterThan(1)
      await expect.poll(() => snapped(sheet), { timeout: 3000 }).toBe(true)
      expect(openBy(sheet)).toBeCloseTo(VIEWPORT / 2, 0)
    })
  })

  describe('effects', () => {
    test("the container's ::backdrop follows the sheet through --sheet-progress", async () => {
      const { container } = render(markup())
      await openWithButton(container)
      const dialog = container.querySelector('dialog')!

      // Medium rests at 360 of the 600px range: opacity 0.6, gray 102. Firefox before 159 scrubs
      // the progress from script.
      await grayBetween(dialog, 80, 125)

      await userEvent.click(page.getByRole('button', { name: 'Expand' }))
      await grayBetween(dialog, -1, 15)
    })

    test('each nested sheet has its own progress, and --sheet stays in the document scope', async () => {
      const { container } = render(`
        <div>
          <button type="button" commandfor="outer" command="show-modal">Settings</button>
          <dialog id="outer" aria-label="Settings">
            <sheet-view>
              <article class="panel">
                <button type="button" commandfor="inner" command="show-modal">Account</button>
                <dialog id="inner" aria-label="Account">
                  <sheet-view detents="large"><article class="short">Account</article></sheet-view>
                </dialog>
              </article>
            </sheet-view>
          </dialog>
          <div class="page-effect"></div>
        </div>
      `)
      const effect = container.querySelector('.page-effect') as HTMLElement
      const sheet = new CSSStyleSheet()
      sheet.replaceSync(`
        body { timeline-scope: --sheet; }
        @keyframes test-page { from { opacity: 0 } to { opacity: 1 } }
        .page-effect { animation: test-page linear both; animation-timeline: --sheet; }
        /* Half black: the outer backdrop still shows through the inner one. */
        :is(#outer, #inner)::backdrop { background: rgb(0 0 0 / 0.5); }
      `)
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
      try {
        await userEvent.click(page.getByRole('button', { name: 'Settings' }))
        const outer = container.querySelector('#outer > sheet-view') as HTMLElement
        await expect.poll(() => snapped(outer), { timeout: 3000 }).toBe(true)
        // The outer sheet rests at medium: its backdrop at 0.6, a 0.3 black, gray 178.
        await grayBetween(outer.parentElement!, 160, 195)
        if (CSS.supports('animation-timeline: scroll()')) {
          // Where scroll timelines exist, the page binds to the open sheet's --sheet.
          await expect.poll(() => Number(getComputedStyle(effect).opacity), { timeout: 3000 }).toBeCloseTo(0.6, 1)
        }

        await userEvent.click(page.getByRole('button', { name: 'Account' }))
        await expect.poll(() => snapped(container.querySelector('#inner > sheet-view')!), { timeout: 3000 }).toBe(true)
        // The 240px inner panel rests at its end, the whole of its travel: a 0.5 black over the
        // outer 0.3, gray 89. Were the outer backdrop to follow the inner sheet, it would be 64;
        // an inner one left at 0 by an ambiguous timeline would leave 178.
        try {
          await grayBetween(container.querySelector('#inner')!, 76, 105)
        } catch (error) {
          throw new Error(`${(error as Error).message} Outer: ${progressReport(outer.parentElement!)}`, { cause: error })
        }
      } finally {
        document.adoptedStyleSheets = document.adoptedStyleSheets.filter((each) => each !== sheet)
      }
    })

    test('morph opens out of the invoker with a view transition', async () => {
      if (typeof document.startViewTransition !== 'function') return
      const { container } = render(markup({ attrs: 'morph' }))
      const { dialog, sheet, panel } = parts(container)
      const start = vi.spyOn(document, 'startViewTransition')

      await userEvent.click(page.getByRole('button', { name: 'Share' }))

      await expect.poll(() => dialog.open, { timeout: 3000 }).toBe(true)
      expect(start).toHaveBeenCalledTimes(1)
      // Placed on its detent inside the transition, not scrolled in.
      await expect.poll(() => snapped(sheet), { timeout: 3000 }).toBe(true)
      expect(openBy(sheet)).toBeCloseTo(VIEWPORT / 2, 0)
      await expect.poll(() => panel.hasAttribute('id'), { timeout: 3000 }).toBe(false)
    })
  })

  describe('wheel and inner scrolling', () => {
    test('the wheel over the dimmed page moves neither the sheet nor the page', async () => {
      const { container } = render(markup())
      const { sheet } = await openWithButton(container)

      // Above the panel (medium shows its top 360px): the shield is hit, under the scrim.
      await wheel(sheet, { dy: 400, steps: 4, at: { x: 200, y: 60 } })
      await nextFrame()

      expect(openBy(sheet)).toBeCloseTo(VIEWPORT / 2, 0)
      expect(sheet.detent).toBe('medium')
      expect(document.scrollingElement!.scrollTop).toBe(0)
    })

    test('the wheel moves the sheet between detents', async () => {
      const { container } = render(markup())
      const { sheet, panel } = await openWithButton(container)

      await wheel(panel, { dy: 400, steps: 4, at: { x: 200, y: 60 } })

      await expect.poll(() => sheet.detent, { timeout: 3000 }).toBe('large')
      await expect.poll(() => snapped(sheet), { timeout: 3000 }).toBe(true)
    })

    test('an inner scroller at its top hands a downward swipe to the sheet (touch on Chromium)', async () => {
      const { container } = render(`
        <div>
          <button type="button" commandfor="share" command="show-modal">Share</button>
          <dialog id="share" aria-label="Messages">
            <sheet-view detents="large">
              <article class="panel"><div class="list"><p>Messages</p></div></article>
            </sheet-view>
          </dialog>
        </div>
      `)
      const { dialog } = await openWithButton(container)
      const list = container.querySelector('.list') as HTMLElement

      // Up first: the list scrolls, the sheet stays.
      const input = await swipe(list, { at: { x: 200, y: 300 }, dy: -150, steps: 8, duration: 200, settle: 100 })
      if (input !== 'touch') return
      await expect.poll(() => list.scrollTop, { timeout: 2000 }).toBeGreaterThan(0)
      expect(dialog.open).toBe(true)

      list.scrollTop = 0
      await swipe(list, { at: { x: 200, y: 100 }, dy: 400, steps: 10, duration: 120 })
      await expect.poll(() => dialog.open, { timeout: 4000 }).toBe(false)
    })
  })

  describe('touch', () => {
    test('a swipe down closes it (touch on Chromium)', async () => {
      const { container } = render(markup())
      const { dialog, panel } = await openWithButton(container)

      const input = await swipe(panel, { at: { x: 200, y: 40 }, dy: 320, steps: 10, duration: 120 })

      if (input === 'touch') await expect.poll(() => dialog.open, { timeout: 4000 }).toBe(false)
      expect(server.browser === 'chromium' ? input : 'touch').toBe('touch')
    })
  })

  describe('native layers above the sheet', () => {
    const layered = `
      <div>
        <button type="button" commandfor="share" command="show-modal">Share</button>
        <dialog id="share" closedby="any" aria-label="Share">
          <sheet-view>
            <article class="panel">
              <button type="button" popovertarget="more">More</button>
              <div id="more" popover aria-label="More"><button type="button">Copy link</button></div>
              <button type="button" commandfor="confirm" command="show-modal">Delete</button>
            </article>
          </sheet-view>
        </dialog>
        <dialog id="confirm" aria-label="Delete?">
          <button type="button" commandfor="confirm" command="close">Yes</button>
        </dialog>
      </div>
    `

    test('Escape closes a popover open above the sheet, not the sheet', async () => {
      const { container } = render(layered)
      const { dialog } = await openWithButton(container)
      const menu = container.querySelector('#more') as HTMLElement

      await userEvent.click(page.getByRole('button', { name: 'More' }))
      expect(menu.matches(':popover-open')).toBe(true)
      ;(menu.querySelector('button') as HTMLElement).focus()
      await userEvent.keyboard('{Escape}')
      await new Promise((resolve) => setTimeout(resolve, 300))

      expect(menu.matches(':popover-open')).toBe(false)
      expect(dialog.open).toBe(true)

      // The next Escape is the sheet's.
      await userEvent.keyboard('{Escape}')
      await expect.poll(() => dialog.open, { timeout: 3000 }).toBe(false)
    })

    test('Escape closes a modal dialog opened above the sheet, not the sheet', async () => {
      const { container } = render(layered)
      const { dialog } = await openWithButton(container)
      const confirm = container.querySelector('#confirm') as HTMLDialogElement

      await userEvent.click(page.getByRole('button', { name: 'Delete' }))
      expect(confirm.open).toBe(true)
      await userEvent.keyboard('{Escape}')
      await new Promise((resolve) => setTimeout(resolve, 300))

      expect(confirm.open).toBe(false)
      expect(dialog.open).toBe(true)
    })

    test('a press inside a modal dialog above the sheet is not a press outside it', async () => {
      const { container } = render(layered)
      const { dialog } = await openWithButton(container)
      const confirm = container.querySelector('#confirm') as HTMLDialogElement

      await userEvent.click(page.getByRole('button', { name: 'Delete' }))
      await userEvent.click(page.getByRole('button', { name: 'Yes' }))
      await new Promise((resolve) => setTimeout(resolve, 300))

      expect(confirm.open).toBe(false)
      expect(dialog.open).toBe(true)
    })
  })

  describe('forms and invokers', () => {
    test('a delegated submit listener that prevents the default keeps the sheet open', async () => {
      const { container } = render(markup())
      const { dialog, sheet } = await openWithButton(container)
      // As React does: one listener at the root, an ancestor of the dialog.
      container.addEventListener('submit', (event) => event.preventDefault())

      await userEvent.click(page.getByRole('button', { name: 'Send' }))
      await new Promise((resolve) => setTimeout(resolve, 700))

      expect(dialog.open).toBe(true)
      expect(openBy(sheet)).toBeCloseTo(VIEWPORT / 2, 0)
    })

    test('an input submit gives its value to returnValue', async () => {
      const { container } = render(`
        <div>
          <button type="button" commandfor="ask" command="show-modal">Ask</button>
          <dialog id="ask" aria-label="Ask">
            <sheet-view><article class="panel"><form method="dialog"><input type="submit" value="ok"></form></article></sheet-view>
          </dialog>
        </div>
      `)
      const { dialog, sheet } = parts(container)
      await userEvent.click(page.getByRole('button', { name: 'Ask' }))
      await expect.poll(() => snapped(sheet), { timeout: 3000 }).toBe(true)
      dialog.returnValue = 'before'

      await userEvent.click(page.getByRole('button', { name: 'ok' }))

      expect(dialog.open).toBe(true)
      await expect.poll(() => dialog.open, { timeout: 3000 }).toBe(false)
      expect(dialog.returnValue).toBe('ok')
    })

    test('leaves aria-disabled it did not set on invokers', async () => {
      const { container } = render(markup())
      const large = container.querySelector('[data-detent="large"]') as HTMLElement
      large.setAttribute('aria-disabled', 'true')
      const { dialog } = await openWithButton(container)

      dialog.close()
      await nextFrame()

      expect(large.getAttribute('aria-disabled')).toBe('true')
      expect(container.querySelector('[command="--collapse"]')!.hasAttribute('aria-disabled')).toBe(false)
    })

    test('--detent while closed sets where it opens', async () => {
      const { container } = render(markup())
      const { sheet } = parts(container)
      const large = container.querySelector('[data-detent="large"]') as HTMLButtonElement

      large.click()
      expect(sheet.detent).toBe('large')
      await openWithButton(container)
      expect(openBy(sheet)).toBeCloseTo(600, 0)
    })

    test('an invoker pressed from the keyboard jumps', async () => {
      const { container } = render(markup())
      const { sheet } = await openWithButton(container)
      ;(container.querySelector('[command="--expand"]') as HTMLElement).focus()

      await userEvent.keyboard('{Enter}')

      expect(openBy(sheet)).toBeCloseTo(600, 0)
      await expect.poll(() => sheet.detent).toBe('large')
    })

    test('closedby="none" keeps it open on Escape', async () => {
      const { container } = render(markup({ closedby: 'none' }))
      const { dialog } = await openWithButton(container)

      await userEvent.keyboard('{Escape}')
      await new Promise((resolve) => setTimeout(resolve, 400))

      expect(dialog.open).toBe(true)
    })

    test('hide-popover on a manual popover sheet animates out, then hides it', async () => {
      const { container } = render(`
        <div>
          <button type="button" commandfor="places" command="show-popover">Places</button>
          <dialog id="places" popover="manual" aria-label="Places">
            <sheet-view detents="medium"><article class="panel"><button type="button" commandfor="places" command="hide-popover">Hide</button></article></sheet-view>
          </dialog>
        </div>
      `)
      const { dialog, sheet } = parts(container)
      await userEvent.click(page.getByRole('button', { name: 'Places' }))
      await expect.poll(() => snapped(sheet), { timeout: 3000 }).toBe(true)

      await userEvent.click(page.getByRole('button', { name: 'Hide' }))

      expect(dialog.matches(':popover-open')).toBe(true)
      await expect.poll(() => dialog.matches(':popover-open'), { timeout: 3000 }).toBe(false)
    })
  })

  describe('handle and detents, more', () => {
    test('Space on the handle cycles', async () => {
      const { container } = render(markup())
      const { sheet } = await openWithButton(container)
      ;(container.querySelector('[data-part="handle"]') as HTMLElement).focus()

      await userEvent.keyboard(' ')

      await expect.poll(() => sheet.detent, { timeout: 3000 }).toBe('large')
    })

    test('the arrow toward the open side grows a start drawer in right-to-left', async () => {
      const { container } = render(`
        <div dir="rtl">
          <button type="button" commandfor="nav" command="show-modal">Menu</button>
          <dialog id="nav" aria-label="Navigation">
            <sheet-view side="start" detents="160px content">
              <nav class="drawer"><button type="button" data-part="handle" aria-label="Resize"></button></nav>
            </sheet-view>
          </dialog>
        </div>
      `)
      const { sheet } = parts(container)
      await userEvent.click(page.getByRole('button', { name: 'Menu' }))
      await expect.poll(() => snapped(sheet), { timeout: 3000 }).toBe(true)
      expect(sheet.detent).toBe('160px')
      // Without a skin the handle sits in the hidden part: focus would scroll it into view.
      ;(container.querySelector('[data-part="handle"]') as HTMLElement).focus({ preventScroll: true })

      // A start drawer in right-to-left opens toward the left.
      await userEvent.keyboard('{ArrowRight}')
      expect(sheet.detent).toBe('160px')
      await userEvent.keyboard('{ArrowLeft}')
      expect(sheet.detent).toBe('content')
    })

    test('changing detents while open keeps the detent it rests on', async () => {
      const { container } = render(markup())
      const { sheet } = await openWithButton(container)
      await userEvent.click(page.getByRole('button', { name: 'Expand' }))
      await expect.poll(() => sheet.detent, { timeout: 3000 }).toBe('large')

      sheet.detents = '200px medium large'

      await expect.poll(() => snapped(sheet), { timeout: 3000 }).toBe(true)
      expect(sheet.detent).toBe('large')
      expect(openBy(sheet)).toBeCloseTo(600, 0)
    })

    test('past a largest detent that is not the panel end, the drag meets resistance', async () => {
      const { container } = render(markup({ detents: '200px' }))
      const { sheet, panel } = await openWithButton(container)
      const top = panel.getBoundingClientRect().top
      let moved = 0
      const sample = () => (moved = Math.max(moved, top - panel.getBoundingClientRect().top))
      window.addEventListener('pointermove', sample)

      await drag(panel, { at: { x: 200, y: 40 }, dy: -150, steps: 10, duration: 300, settle: 100 })
      window.removeEventListener('pointermove', sample)

      expect(moved).toBeGreaterThan(10)
      expect(moved).toBeLessThan(120)
      await expect.poll(() => snapped(sheet), { timeout: 3000 }).toBe(true)
      expect(openBy(sheet)).toBeCloseTo(200, 0)
    })

    test('a flick down closes as soon as the sheet is out of sight', async () => {
      const { container } = render(markup())
      const { dialog, panel } = await openWithButton(container)
      const closed = oneEvent(dialog, 'close')

      const start = performance.now()
      await drag(panel, { at: { x: 200, y: 40 }, dy: 150, steps: 6, duration: 40 })
      const released = performance.now()
      await closed

      // The spring's clamped overshoot doesn't hold the modal open after the sheet has left.
      expect(performance.now() - released).toBeLessThan(450)
      expect(released - start).toBeGreaterThan(0)
    })
  })

  describe('morph', () => {
    test('closes back into the invoker with a view transition', async () => {
      if (typeof document.startViewTransition !== 'function') return
      const { container } = render(markup({ attrs: 'morph' }))
      const { dialog, sheet, panel } = parts(container)
      const start = vi.spyOn(document, 'startViewTransition')
      await userEvent.click(page.getByRole('button', { name: 'Share' }))
      await expect.poll(() => snapped(sheet), { timeout: 3000 }).toBe(true)
      // The opening transition has finished once the panel's temporary id is gone.
      await expect.poll(() => panel.hasAttribute('id'), { timeout: 3000 }).toBe(false)
      dialog.returnValue = ''

      await userEvent.click(page.getByRole('button', { name: 'Done' }))

      await expect.poll(() => dialog.open, { timeout: 3000 }).toBe(false)
      expect(start).toHaveBeenCalledTimes(2)
      expect(dialog.returnValue).toBe('done')
    })
  })

  describe('lifecycle', () => {
    test('keeps an open sheet on its detent when moved in the same task', async () => {
      const { container } = render(markup())
      const { dialog, sheet } = await openWithButton(container)

      sheet.remove()
      dialog.append(sheet)

      await expect.poll(() => sheet.matches(':state(open)')).toBe(true)
      await expect.poll(() => openBy(sheet)).toBeCloseTo(VIEWPORT / 2, 0)
    })

    test('re-derives its state after a detach and a later reattach', async () => {
      const { container } = render(markup())
      const { dialog, sheet } = await openWithButton(container)
      await userEvent.click(page.getByRole('button', { name: 'Expand' }))
      await expect.poll(() => sheet.detent, { timeout: 3000 }).toBe('large')

      sheet.remove()
      await nextFrame()
      expect(sheet.matches(':state(open)')).toBe(false)
      dialog.append(sheet)

      await expect.poll(() => sheet.matches(':state(open)')).toBe(true)
      await expect.poll(() => openBy(sheet)).toBeCloseTo(600, 0)
      expect(snapped(sheet)).toBe(true)
    })

    test('writes no style attribute on author nodes', async () => {
      const { container } = render(markup())
      const { dialog, sheet, panel } = await openWithButton(container)
      await userEvent.click(page.getByRole('button', { name: 'Expand' }))
      await drag(panel, { at: { x: 200, y: 40 }, dy: -80, steps: 8, duration: 200 })
      await expect.poll(() => snapped(sheet), { timeout: 3000 }).toBe(true)

      for (const node of [dialog, sheet, panel, ...panel.querySelectorAll('*')]) expect(node.hasAttribute('style')).toBe(false)
      expect(sheet.hasAttribute('class')).toBe(false)
    })
  })

  describe('accessibility', () => {
    test('has no violations, closed and open', async () => {
      const { container } = render(markup())
      await expectNoA11yViolations(container)

      await openWithButton(container)
      await expectNoA11yViolations(container)
      await expect.element(page.getByRole('dialog', { name: 'Share' })).toBeVisible()
    })
  })
})
