// Browser-mode tests for <toast-region> (Chromium, Firefox, WebKit; native and polyfill projects).
// Tests never import the skin: behavior and accessibility must work without CSS. Tests about the
// stack geometry or exit transitions add their own rules, as a skin would.
//
// Timers: timed toasts last at least 5 s, so timer tests switch to fake timers (setTimeout and
// Date only) after the element has mounted, and assert synchronously while they are on.
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest'
import { page, userEvent } from 'vitest/browser'
import { expectNoA11yViolations } from '@ui/test/axe'
import { fixture, oneEvent, render } from '@ui/test/fixture'
import { drag } from '@ui/test/gestures'
import type { ToastCloseDetail, ToastRegion } from './schema'

// Test-only: keep each element's ElementInternals (no DOM API exposes them) to read the host
// semantics the element sets there.
const internalsOf = new WeakMap<Element, ElementInternals>()
const attachInternals = HTMLElement.prototype.attachInternals
HTMLElement.prototype.attachInternals = function (this: HTMLElement) {
  const internals = attachInternals.call(this)
  internalsOf.set(this, internals)
  return internals
}

const TEMPLATE = `
  <template>
    <div class="toast">
      <strong data-field="title"></strong>
      <p data-field="description"></p>
      <button type="button" data-field="action"></button>
      <button type="button" command="--dismiss" aria-label="Dismiss">×</button>
    </div>
  </template>
`
const REGION = `<toast-region id="toasts" label="Notifications">${TEMPLATE}</toast-region>`

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
const hasState = (element: Element, name: string) => element.matches(`:state(${name})`)
const isOpen = (element: Element) => element.matches(':popover-open')
const toastsOf = (region: Element) => [...region.children].filter((child): child is HTMLElement => child instanceof HTMLElement && child.localName !== 'template')
const shown = (region: Element) => toastsOf(region).filter((toast) => !toast.hidden && toast.getAttribute('aria-hidden') !== 'true')
const liveRegion = (role: 'status' | 'alert') =>
  [...document.querySelectorAll(`body [role="${role}"]`)].find((node) => !node.closest('[data-fixture]')) as HTMLElement | undefined

const sheets: CSSStyleSheet[] = []
/** Test-only CSS, as a skin or an app would add it. */
function css(text: string) {
  const sheet = new CSSStyleSheet()
  sheet.replaceSync(text)
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
  sheets.push(sheet)
}

const restores: (() => void)[] = []
afterEach(() => {
  vi.useRealTimers()
  for (const restore of restores.splice(0)) restore()
  document.adoptedStyleSheets = document.adoptedStyleSheets.filter((sheet) => !sheets.includes(sheet))
  sheets.length = 0
  vi.restoreAllMocks()
})

/** Waits until the behavior has mounted (the element marks itself empty then). */
async function mounted(region: Element) {
  await expect.poll(() => hasState(region, 'empty') || toastsOf(region).length > 0).toBe(true)
}

async function setup(html = REGION) {
  const rendered = render(html)
  const region = rendered.query<ToastRegion>('toast-region')
  await mounted(region)
  return { ...rendered, region }
}

/** Dispatched mouse input (pointer id 7), for gestures that need exact timing between steps. */
function point(type: 'pointerdown' | 'pointermove' | 'pointerup', target: Element, x: number, y: number) {
  const init = { bubbles: true, composed: true, cancelable: true, isPrimary: true, pointerId: 7, pointerType: 'mouse' }
  target.dispatchEvent(new PointerEvent(type, { ...init, button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y }))
}

/** Focuses `target` as if from the keyboard: the element tells keyboard focus from pointer focus by the last input. */
async function keyboardFocus(target: HTMLElement) {
  await userEvent.keyboard('{Shift}')
  target.focus()
}

/** Pretends the user asks for reduced motion (restored after the test). */
function reduceMotion() {
  const original = window.matchMedia.bind(window)
  vi.spyOn(window, 'matchMedia').mockImplementation((query: string) =>
    query.includes('reduced-motion: reduce')
      ? ({ matches: true, media: query, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false } as unknown as MediaQueryList)
      : original(query),
  )
}

/** Fake setTimeout and Date only: the element's timers and the live region's delays. */
function fakeTimers() {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
}

// Runs first: the element is still undefined here, so this checks the upgrade path.
describe('before definition', () => {
  test('keeps properties set before upgrade', async () => {
    const { query } = render(REGION)
    const element = query<ToastRegion>('toast-region')
    Object.assign(element, { position: 'top-center', max: 2, expand: true })

    await import('./define')

    expect(customElements.get('toast-region')).toBeDefined()
    expect(element.position).toBe('top-center')
    expect(element.max).toBe(2)
    await expect.element(element).toHaveAttribute('expand')
    await mounted(element)
    expect(hasState(element, 'side-top')).toBe(true)
    expect(hasState(element, 'align-center')).toBe(true)
    expect(hasState(element, 'expanded')).toBe(true)
  })

  test('show() before the behavior loads returns an id and shows the toast', async () => {
    const element = fixture<ToastRegion>('<toast-region></toast-region>')
    const id = element.show({ title: 'Queued before mount' })
    expect(typeof id).toBe('string')
    await expect.poll(() => document.getElementById(id)?.textContent).toContain('Queued before mount')
    expect(isOpen(element)).toBe(true)
  })
})

describe('toast-region', () => {
  beforeAll(async () => {
    await import('./define')
  })

  describe('host', () => {
    test('is a manual popover, a named region, and closed while empty', async () => {
      const { region } = await setup()
      expect(region.getAttribute('popover')).toBe('manual')
      expect(region.tabIndex).toBe(-1)
      const internals = internalsOf.get(region)
      expect(internals?.role).toBe('region')
      expect(internals?.ariaLabel).toBe('Notifications')
      expect(internals?.ariaKeyShortcuts).toBe('Alt+T')
      expect(isOpen(region)).toBe(false)
      expect(hasState(region, 'empty')).toBe(true)

      region.label = 'Alerts'
      region.hotkey = ''
      await expect.poll(() => internals?.ariaLabel).toBe('Alerts')
      expect(internals?.ariaKeyShortcuts).toBeNull()
    })

    test('reflects attributes into properties and position into states', async () => {
      const { region } = await setup()
      expect(region.position).toBe('bottom-end')
      expect(region.max).toBe(3)
      expect(region.duration).toBe(5000)
      expect(hasState(region, 'side-bottom')).toBe(true)
      expect(hasState(region, 'align-end')).toBe(true)

      region.setAttribute('position', 'top-start')
      region.setAttribute('max', '5')
      expect(region.position).toBe('top-start')
      expect(region.max).toBe(5)
      await expect.poll(() => hasState(region, 'side-top') && hasState(region, 'align-start')).toBe(true)
      expect(hasState(region, 'side-bottom')).toBe(false)

      region.expand = true
      await expect.element(region).toHaveAttribute('expand')
      await expect.poll(() => hasState(region, 'expanded')).toBe(true)

      region.setAttribute('position', 'middle')
      await expect.poll(() => hasState(region, 'side-bottom') && hasState(region, 'align-end')).toBe(true)
    })
  })

  describe('showing', () => {
    test('show() clones the template and fills fields with text only', async () => {
      const { region } = await setup()
      const shownEvent = oneEvent<CustomEvent<{ id: string }>>(region, 'toastshow')
      const id = region.show({ title: 'Saved', description: '<img src=x onerror="alert(1)">', type: 'success' })

      const event = await shownEvent
      expect(event.detail.id).toBe(id)
      expect(event.bubbles).toBe(true)
      expect(event.composed).toBe(true)
      const [toast] = shown(region)
      expect(toast?.id).toBe(id)
      expect(toast?.classList.contains('toast')).toBe(true)
      expect(toast?.dataset.type).toBe('success')
      expect(toast?.dataset.index).toBe('0')
      expect(toast?.querySelector('[data-field="title"]')?.textContent).toBe('Saved')
      const description = toast?.querySelector('[data-field="description"]')
      expect(description?.textContent).toBe('<img src=x onerror="alert(1)">')
      expect(description?.children).toHaveLength(0)
      // No action given: the empty action field is hidden.
      expect(toast?.querySelector<HTMLElement>('[data-field="action"]')?.hidden).toBe(true)
      expect(isOpen(region)).toBe(true)
      expect(hasState(region, 'empty')).toBe(false)
    })

    test('--toast from a button reads the data attributes of its source', async () => {
      const { region } = await setup(`
        ${REGION}
        <button type="button" commandfor="toasts" command="--toast" data-title="Link copied" data-description="Paste it anywhere." data-type="info">Copy link</button>
      `)
      await userEvent.click(page.getByRole('button', { name: 'Copy link' }))
      await expect.poll(() => shown(region).length).toBe(1)
      const [toast] = shown(region)
      expect(toast?.dataset.type).toBe('info')
      expect(toast?.textContent).toContain('Link copied')
      expect(toast?.textContent).toContain('Paste it anywhere.')
    })

    test('without a template, builds a default toast', async () => {
      const { region } = await setup('<toast-region></toast-region>')
      region.show({ title: 'Archived', action: { label: 'Undo' } })
      const [toast] = shown(region)
      expect(toast?.querySelector('[data-part="icon"]')?.getAttribute('aria-hidden')).toBe('true')
      expect(toast?.querySelector('[data-field="title"]')?.textContent).toBe('Archived')
      expect(toast?.querySelector<HTMLElement>('[data-field="description"]')?.hidden).toBe(true)
      await expect.element(page.getByRole('button', { name: 'Undo' })).toBeVisible()
      await expect.element(page.getByRole('button', { name: 'Dismiss' })).toBeVisible()
    })

    test('shows your own element, and the same id updates the toast on screen', async () => {
      const { region } = await setup()
      const element = document.createElement('div')
      element.append(Object.assign(document.createElement('span'), { textContent: 'Uploading 3 files' }))
      const id = region.show({ element, id: 'upload' })
      expect(id).toBe('upload')
      expect(element.parentElement).toBe(region)
      expect(element.id).toBe('upload')

      region.show({ id: 'upload', type: 'success' })
      expect(toastsOf(region)).toHaveLength(1)
      expect(element.dataset.type).toBe('success')
    })
  })

  describe('announcements', () => {
    test('go to the polite live region as text', async () => {
      const { region } = await setup()
      region.show({ title: 'Saved', description: 'Your <b>changes</b> are live.' })
      await expect.poll(() => liveRegion('status')?.textContent).toBe('Saved. Your <b>changes</b> are live.')
      expect(liveRegion('status')?.children).toHaveLength(0)
      // The toasts themselves are not live regions, so nothing is read twice.
      expect(region.querySelector('[role="status"], [role="alert"], [aria-live]')).toBeNull()
    })

    test('toasts shown together are announced together', async () => {
      const { region } = await setup()
      region.show({ title: 'File saved' })
      region.show({ title: 'Sync finished' })
      await expect.poll(() => liveRegion('status')?.textContent).toBe('File saved. Sync finished')
    })

    test('an urgent error interrupts through role="alert"', async () => {
      const { region } = await setup()
      region.show({ title: 'Payment failed', description: 'Check your card details.', type: 'error', urgent: true })
      await expect.poll(() => liveRegion('alert')?.textContent).toBe('Payment failed. Check your card details.')
    })
  })

  describe('timers', () => {
    test('a toast closes after the duration, never sooner than 5 s', async () => {
      const { region } = await setup('<toast-region duration="1000"></toast-region>')
      const closed: ToastCloseDetail[] = []
      region.addEventListener('toastclose', (event) => closed.push((event as CustomEvent<ToastCloseDetail>).detail))
      fakeTimers()
      const id = region.show({ title: 'Copied' })
      vi.advanceTimersByTime(4999)
      expect(closed).toHaveLength(0)
      vi.advanceTimersByTime(1)
      expect(closed).toEqual([{ id, reason: 'timeout' }])
    })

    test('pauses on hover and resumes with the time that was left', async () => {
      const { region } = await setup()
      fakeTimers()
      region.show({ title: 'Saved' })
      vi.advanceTimersByTime(3000)
      region.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }))
      expect(hasState(region, 'paused')).toBe(true)
      expect(hasState(region, 'expanded')).toBe(true)
      vi.advanceTimersByTime(20000)
      expect(shown(region)).toHaveLength(1)
      region.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }))
      expect(hasState(region, 'paused')).toBe(false)
      vi.advanceTimersByTime(1999)
      expect(shown(region)).toHaveLength(1)
      vi.advanceTimersByTime(1)
      expect(shown(region)).toHaveLength(0)
    })

    test('pauses while focus is inside', async () => {
      const { region } = await setup()
      fakeTimers()
      region.show({ title: 'Saved' })
      region.querySelector<HTMLElement>('[aria-label="Dismiss"]')?.focus()
      expect(hasState(region, 'paused')).toBe(true)
      vi.advanceTimersByTime(10000)
      expect(shown(region)).toHaveLength(1)
      region.querySelector<HTMLElement>('[aria-label="Dismiss"]')?.blur()
      vi.advanceTimersByTime(5000)
      expect(shown(region)).toHaveLength(0)
    })

    test('dismissing with the pointer lets go of focus, so the timers resume', async () => {
      const { region } = await setup()
      region.show({ title: 'First' })
      const second = region.show({ title: 'Second' })
      const button = document.getElementById(second)?.querySelector('[aria-label="Dismiss"]')
      if (!button) throw new Error('no dismiss button')
      await userEvent.click(button)
      region.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }))
      // Not in a toast (WebKit focuses the region itself on a click, since buttons don't take focus).
      expect(toastsOf(region).some((toast) => toast.contains(document.activeElement))).toBe(false)
      expect(hasState(region, 'paused')).toBe(false)
      expect(hasState(region, 'expanded')).toBe(false)
    })

    test('pauses while the page is hidden', async () => {
      const { region } = await setup()
      fakeTimers()
      region.show({ title: 'Saved' })
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' })
      restores.push(() => {
        delete (document as { visibilityState?: unknown }).visibilityState
        document.dispatchEvent(new Event('visibilitychange'))
      })
      document.dispatchEvent(new Event('visibilitychange'))
      expect(hasState(region, 'paused')).toBe(true)
      vi.advanceTimersByTime(10000)
      expect(shown(region)).toHaveLength(1)
    })

    test('pauses while another window is in front', async () => {
      const { region } = await setup()
      fakeTimers()
      region.show({ title: 'Saved' })
      window.dispatchEvent(new FocusEvent('blur'))
      restores.push(() => window.dispatchEvent(new FocusEvent('focus')))
      expect(hasState(region, 'paused')).toBe(true)
      vi.advanceTimersByTime(10000)
      expect(shown(region)).toHaveLength(1)
      window.dispatchEvent(new FocusEvent('focus'))
      expect(hasState(region, 'paused')).toBe(false)
    })

    test('a promise toast stays while the promise is in flight, whatever its type', async () => {
      const { region } = await setup()
      let resolve!: () => void
      const promise = new Promise<void>((done) => (resolve = done))
      fakeTimers()
      const id = region.show({ promise, type: 'info', loading: 'Uploading…', success: 'Uploaded' })
      vi.advanceTimersByTime(60000)
      expect(document.getElementById(id)?.getAttribute('aria-hidden')).toBeNull()
      vi.useRealTimers()
      resolve()
      await expect.poll(() => document.getElementById(id)?.textContent).toContain('Uploaded')
    })

    test('toasts with an action, and errors, stay until dismissed', async () => {
      const { region } = await setup()
      fakeTimers()
      region.show({ title: 'Message archived', action: { label: 'Undo' }, duration: 5000 })
      region.show({ title: 'Could not send', type: 'error' })
      vi.advanceTimersByTime(60000)
      expect(shown(region)).toHaveLength(2)
    })
  })

  describe('actions and dismissal', () => {
    test('the action runs its handler and closes the toast with reason action', async () => {
      const { region } = await setup()
      const onClick = vi.fn()
      const id = region.show({ title: 'Message archived', action: { label: 'Undo', onClick } })
      const closed = oneEvent<CustomEvent<ToastCloseDetail>>(region, 'toastclose')
      await userEvent.click(page.getByRole('button', { name: 'Undo' }))
      expect(onClick).toHaveBeenCalledOnce()
      expect((await closed).detail).toEqual({ id, reason: 'action' })
    })

    test('an action handler that prevents the default keeps the toast', async () => {
      const { region } = await setup()
      region.show({ title: 'Update ready', action: { label: 'Later', onClick: (event) => event.preventDefault() } })
      await userEvent.click(page.getByRole('button', { name: 'Later' }))
      expect(shown(region)).toHaveLength(1)
    })

    test('a command="--dismiss" button closes its own toast', async () => {
      const { region } = await setup()
      region.show({ title: 'First' })
      const second = region.show({ title: 'Second' })
      const closed = oneEvent<CustomEvent<ToastCloseDetail>>(region, 'toastclose')
      const button = document.getElementById(second)?.querySelector('[command="--dismiss"]')
      if (!button) throw new Error('no dismiss button')
      await userEvent.click(button)
      expect((await closed).detail).toEqual({ id: second, reason: 'dismiss' })
      await expect.poll(() => toastsOf(region).map((toast) => toast.textContent?.trim().split(/\s+/)[0])).toEqual(['First'])
    })

    test('a --dismiss button in your own element is pointed at the region', async () => {
      const { region } = await setup()
      const element = document.createElement('div')
      const button = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Close it' })
      button.setAttribute('command', '--dismiss')
      element.append(button)
      const id = region.show({ element })
      expect(button.getAttribute('commandfor')).toBe(region.id)
      const closed = oneEvent<CustomEvent<ToastCloseDetail>>(region, 'toastclose')
      await userEvent.click(button)
      expect((await closed).detail).toEqual({ id, reason: 'dismiss' })
    })

    test('--dismiss on the region closes every toast, queued ones too', async () => {
      const { region } = await setup(`
        ${REGION}
        <button type="button" commandfor="toasts" command="--dismiss">Clear all</button>
      `)
      for (const title of ['One', 'Two', 'Three', 'Four']) region.show({ title })
      const reasons: string[] = []
      region.addEventListener('toastclose', (event) => reasons.push((event as CustomEvent<ToastCloseDetail>).detail.reason))
      await userEvent.click(page.getByRole('button', { name: 'Clear all' }))
      expect(reasons).toEqual(['dismiss', 'dismiss', 'dismiss', 'dismiss'])
      await expect.poll(() => toastsOf(region)).toHaveLength(0)
      await expect.poll(() => isOpen(region)).toBe(false)
      expect(hasState(region, 'empty')).toBe(true)
    })

    test('dismiss(id) and update(id) through the methods', async () => {
      const { region } = await setup()
      const id = region.show({ title: 'Draft saved' })
      region.update(id, { title: 'Draft saved to cloud', type: 'info' })
      const toast = document.getElementById(id)
      expect(toast?.textContent).toContain('Draft saved to cloud')
      expect(toast?.dataset.type).toBe('info')
      region.dismiss(id)
      await expect.poll(() => toastsOf(region)).toHaveLength(0)
    })
  })

  describe('stack', () => {
    test('shows at most max toasts, newest first, and queues the rest', async () => {
      const { region } = await setup('<toast-region max="2"></toast-region>')
      const ids = ['One', 'Two', 'Three'].map((title) => region.show({ title }))
      // The one pushed out leaves the stack at once and is hidden once it has faded out.
      await expect.poll(() => shown(region).map((toast) => toast.id)).toEqual([ids[2], ids[1]])
      expect(shown(region).map((toast) => toast.dataset.index)).toEqual(['0', '1'])
      const queued = document.getElementById(ids[0] ?? '')
      await expect.poll(() => queued?.hidden).toBe(true)
      expect(queued?.hasAttribute('data-index')).toBe(false)

      region.dismiss(ids[2])
      await expect.poll(() => shown(region).map((toast) => toast.id)).toEqual([ids[1], ids[0]])
    })

    test('queued toasts wait: their timer runs only once they are visible', async () => {
      const { region } = await setup('<toast-region max="1"></toast-region>')
      fakeTimers()
      const first = region.show({ title: 'One' })
      vi.advanceTimersByTime(2000)
      const second = region.show({ title: 'Two' })
      vi.advanceTimersByTime(5000)
      // The newest closed on time; the first one is back with the 3 s it had left.
      expect(shown(region).map((toast) => toast.id)).toEqual([first])
      expect(document.getElementById(second)).toBeNull()
      vi.advanceTimersByTime(2999)
      expect(shown(region)).toHaveLength(1)
      vi.advanceTimersByTime(1)
      expect(shown(region)).toHaveLength(0)
    })

    test('changing max shows or queues toasts at once', async () => {
      const { region } = await setup()
      for (const title of ['One', 'Two', 'Three']) region.show({ title })
      region.max = 1
      await expect.poll(() => shown(region)).toHaveLength(1)
      region.max = 3
      await expect.poll(() => shown(region)).toHaveLength(3)
    })

    test('a toast pushed into the queue fades out first, then waits hidden', async () => {
      const { region } = await setup('<toast-region id="toasts" max="1"></toast-region>')
      css('#toasts > div { transition: opacity 200ms linear; } #toasts > div[aria-hidden="true"] { opacity: 0; }')
      const first = region.show({ title: 'One' })
      // Rendered once (a toast that was never painted just goes).
      await wait(50)
      region.show({ title: 'Two' })
      const pushed = document.getElementById(first)
      expect(pushed?.hasAttribute('data-index')).toBe(false)
      await expect.poll(() => pushed?.getAttribute('aria-hidden')).toBe('true')
      expect(pushed?.hidden).toBe(false)
      expect(pushed?.getAnimations().length).toBeGreaterThan(0)
      await expect.poll(() => pushed?.hidden).toBe(true)
      expect(pushed?.hasAttribute('aria-hidden')).toBe(false)
    })

    test('a clamped toast still reports its natural height', async () => {
      const { region } = await setup()
      css(`
        #toasts > div { display: block; margin: 0; padding: 10px 10px 14px; border: 1px solid; }
        #toasts > div > :not([hidden]) { display: block; margin: 0; block-size: 20px; }
        #toasts > div:not([data-index="0"]) { max-block-size: 30px; overflow: clip; }
      `)
      const back = region.show({ title: 'Saved', description: 'Two lines of text.' })
      const toast = document.getElementById(back)
      if (!toast) throw new Error('no toast')
      const height = () => getComputedStyle(toast).getPropertyValue('--toast-height').trim()
      // Title, description and dismiss (20px each), padding and border.
      await expect.poll(height).toBe('86px')
      region.show({ title: 'In front' })
      // Clamped: 30px of content, plus the padding and border.
      await expect.poll(() => toast.offsetHeight).toBe(56)
      region.update(back, { description: 'Still two lines.' })
      await wait(50)
      expect(height()).toBe('86px')
    })

    test('writes discrete stack variables, keyed to each toast', async () => {
      const { region } = await setup()
      css('#toasts > div { display: block; block-size: 40px; margin: 0; padding: 0; border: 0; }')
      const [a, b] = ['One', 'Two'].map((title) => region.show({ title }))
      const front = document.getElementById(b ?? '')
      const back = document.getElementById(a ?? '')
      if (!front || !back) throw new Error('missing toasts')
      await expect.poll(() => getComputedStyle(back).getPropertyValue('--toast-offset').trim()).toBe('40px')
      expect(getComputedStyle(back).getPropertyValue('--toast-index').trim()).toBe('1')
      expect(getComputedStyle(front).getPropertyValue('--toast-index').trim()).toBe('0')
      expect(getComputedStyle(front).getPropertyValue('--toast-offset').trim()).toBe('0px')
      expect(getComputedStyle(back).getPropertyValue('--toast-height').trim()).toBe('40px')
      expect(getComputedStyle(region).getPropertyValue('--toast-count').trim()).toBe('2')
      expect(getComputedStyle(region).getPropertyValue('--front-height').trim()).toBe('40px')
      expect(getComputedStyle(region).getPropertyValue('--stack-height').trim()).toBe('80px')
      // Never inline.
      expect(front.hasAttribute('style')).toBe(false)
      expect(region.hasAttribute('style')).toBe(false)
    })

    test('--expand pins the stack open and keeps aria-expanded on its button', async () => {
      const { region } = await setup(`
        ${REGION}
        <button type="button" commandfor="toasts" command="--expand">Show all</button>
      `)
      region.show({ title: 'One' })
      const button = page.getByRole('button', { name: 'Show all' })
      await userEvent.click(button)
      await expect.poll(() => hasState(region, 'expanded')).toBe(true)
      expect(hasState(region, 'paused')).toBe(true)
      await expect.element(button).toHaveAttribute('aria-expanded', 'true')
      await userEvent.click(button)
      await expect.poll(() => hasState(region, 'expanded')).toBe(false)
      await expect.element(button).toHaveAttribute('aria-expanded', 'false')
    })

    test('a leaving toast stays until its exit transition ends', async () => {
      const { region } = await setup()
      css('#toasts > div { transition: opacity 200ms linear; } #toasts > div[aria-hidden="true"] { opacity: 0; }')
      const id = region.show({ title: 'Bye' })
      await wait(50)
      region.dismiss(id)
      expect(document.getElementById(id)).not.toBeNull()
      expect(document.getElementById(id)?.getAttribute('aria-hidden')).toBe('true')
      expect(document.getElementById(id)?.hasAttribute('data-index')).toBe(false)
      expect(isOpen(region)).toBe(true)
      await expect.poll(() => document.getElementById(id)).toBeNull()
      await expect.poll(() => isOpen(region)).toBe(false)
    })
  })

  describe('keyboard', () => {
    test('the hotkey moves focus to the region, and back', async () => {
      const { region } = await setup(`${REGION}<input aria-label="Search">`)
      region.show({ title: 'Saved' })
      const input = page.getByRole('textbox', { name: 'Search' })
      await userEvent.click(input)
      await userEvent.keyboard('{Alt>}t{/Alt}')
      await expect.poll(() => document.activeElement).toBe(region)
      expect(hasState(region, 'expanded')).toBe(true)
      await userEvent.keyboard('{Alt>}t{/Alt}')
      await expect.element(input).toHaveFocus()
    })

    test('Escape dismisses the focused toast and focus moves to the next one', async () => {
      const { region } = await setup()
      const first = region.show({ title: 'First' })
      const second = region.show({ title: 'Second' })
      document.getElementById(second)?.querySelector<HTMLElement>('[aria-label="Dismiss"]')?.focus()
      const closed = oneEvent<CustomEvent<ToastCloseDetail>>(region, 'toastclose')
      await userEvent.keyboard('{Escape}')
      expect((await closed).detail).toEqual({ id: second, reason: 'dismiss' })
      expect(document.getElementById(first)?.contains(document.activeElement)).toBe(true)
    })

    test('the hotkey shows the focus ring after a click, and Escape until empty returns focus', async () => {
      const { region } = await setup(`${REGION}<input aria-label="Search">`)
      region.show({ title: 'One' })
      region.show({ title: 'Two' })
      const input = page.getByRole('textbox', { name: 'Search' })
      await userEvent.click(input)
      await userEvent.keyboard('{Alt>}t{/Alt}')
      await expect.poll(() => document.activeElement).toBe(region)
      expect(region.matches(':focus-visible')).toBe(true)
      await userEvent.keyboard('{Escape}')
      expect(document.activeElement).toBe(region)
      await userEvent.keyboard('{Escape}')
      await expect.element(input).toHaveFocus()
    })

    test('Escape on the last toast returns focus to where it came from', async () => {
      const { region, query } = await setup(`${REGION}<input aria-label="Search">`)
      const id = region.show({ title: 'Only' })
      query<HTMLInputElement>('input').focus()
      const button = document.getElementById(id)?.querySelector<HTMLElement>('[aria-label="Dismiss"]')
      if (!button) throw new Error('no dismiss button')
      await keyboardFocus(button)
      await userEvent.keyboard('{Escape}')
      expect(document.activeElement).toBe(query('input'))
      expect(document.activeElement?.closest('[aria-hidden="true"]')).toBeNull()
    })

    test('Escape on the last toast inside a modal keeps focus and announcements in the modal', async () => {
      const { region, query } = await setup(`
        ${REGION}
        <dialog id="modal3" aria-label="Profile"><label>Name <input></label><button type="button">Close</button></dialog>
      `)
      const dialog = query<HTMLDialogElement>('#modal3')
      dialog.showModal()
      await expect.poll(() => region.parentElement).toBe(dialog)
      const id = region.show({ title: 'Profile saved' })
      const button = document.getElementById(id)?.querySelector<HTMLElement>('[aria-label="Dismiss"]')
      if (!button) throw new Error('no dismiss button')
      await keyboardFocus(button)
      await userEvent.keyboard('{Escape}')
      expect(dialog.open).toBe(true)
      expect(dialog.contains(document.activeElement)).toBe(true)
      expect(region.contains(document.activeElement)).toBe(false)
      region.show({ title: 'Photo uploaded' })
      await expect.poll(() => dialog.querySelector('[role="status"]')?.textContent).toContain('Photo uploaded')
      dialog.close()
    })

    test('Escape on the region dismisses the front toast', async () => {
      const { region } = await setup()
      region.show({ title: 'First' })
      const second = region.show({ title: 'Second' })
      region.focus()
      const closed = oneEvent<CustomEvent<ToastCloseDetail>>(region, 'toastclose')
      await userEvent.keyboard('{Escape}')
      expect((await closed).detail.id).toBe(second)
    })
  })

  describe('swipe', () => {
    // No skin in tests: give the region room in the middle of the page to swipe in.
    const placeRegion = () => css('#toasts { inset: 200px auto auto 200px; } #toasts > div { inline-size: 240px; block-size: 60px; }')

    test('a flick toward the edge dismisses with reason swipe', async () => {
      const { region } = await setup()
      placeRegion()
      const id = region.show({ title: 'Swipe me', action: { label: 'Undo' } })
      const toast = document.getElementById(id)
      if (!toast) throw new Error('no toast')
      const closed = oneEvent<CustomEvent<ToastCloseDetail>>(region, 'toastclose', { timeout: 4000 })
      await drag(toast, { at: { x: 20, y: 30 }, dx: 120, steps: 6, duration: 60 })
      expect((await closed).detail).toEqual({ id, reason: 'swipe' })
    })

    test('a toast swiped away leaves along the swipe, not through the exit transition', async () => {
      const { region } = await setup()
      placeRegion()
      // As the skin does: an exit transition on translate, and none while data-swiping is set.
      css(`
        #toasts > div { transition: translate 400ms ease, opacity 400ms ease; }
        #toasts > div[aria-hidden="true"] { translate: 0 100%; opacity: 0; }
        #toasts > div[data-swiping] { transition: none; }
      `)
      const id = region.show({ title: 'Swipe me', action: { label: 'Undo' } })
      const toast = document.getElementById(id)
      if (!toast) throw new Error('no toast')
      await wait(450)
      const closed = oneEvent<CustomEvent<ToastCloseDetail>>(region, 'toastclose', { timeout: 4000 })
      await drag(toast, { at: { x: 20, y: 30 }, dx: 120, steps: 6, duration: 60 })
      await closed
      await wait(60)
      expect(toast.hasAttribute('data-swiping')).toBe(true)
      const [x, y] = getComputedStyle(toast).translate.split(' ').map((value) => Number.parseFloat(value) || 0)
      expect(x).toBeGreaterThan(60)
      expect(Math.abs(y ?? 0)).toBeLessThan(1)
      await expect.poll(() => document.getElementById(id), { timeout: 3000 }).toBeNull()
    })

    test('a slow, short drag springs back and keeps the toast', async () => {
      const { region } = await setup()
      placeRegion()
      const id = region.show({ title: 'Stay', action: { label: 'Undo' } })
      const toast = document.getElementById(id)
      if (!toast) throw new Error('no toast')
      const closed = vi.fn()
      region.addEventListener('toastclose', closed)
      await drag(toast, { at: { x: 20, y: 30 }, dx: 40, steps: 8, duration: 240, settle: 150 })
      await wait(900)
      expect(closed).not.toHaveBeenCalled()
      expect(toast.hidden).toBe(false)
      expect(hasState(region, 'swiping')).toBe(false)
      expect(toast.hasAttribute('data-swiping')).toBe(false)
    })

    test('grabbing a toast while it springs back picks it up where it is', async () => {
      const { region } = await setup()
      placeRegion()
      const id = region.show({ title: 'Catch me', action: { label: 'Undo' } })
      const toast = document.getElementById(id)
      const title = toast?.querySelector('[data-field="title"]')
      if (!toast || !title) throw new Error('no toast')
      await wait(100)
      const box = toast.getBoundingClientRect()
      const [x0, y0] = [box.left + 20, box.top + 30]
      const x = () => Number.parseFloat(getComputedStyle(toast).translate.split(' ')[0] ?? '') || 0
      point('pointerdown', title, x0, y0)
      for (let step = 1; step <= 10; step++) {
        point('pointermove', title, x0 + step * 10, y0)
        await wait(16)
      }
      // A rest before the release: no velocity, and 100px is less than half the toast.
      await wait(200)
      point('pointerup', title, x0 + 100, y0)
      await frame()
      await frame()
      const before = x()
      expect(before).toBeGreaterThan(40)
      point('pointerdown', title, x0, y0)
      point('pointermove', title, x0 + 12, y0)
      await Promise.resolve()
      await frame()
      expect(Math.abs(x() - (before + 12))).toBeLessThan(8)
      point('pointerup', title, x0 + 12, y0)
    })

    test('under reduced motion a swiped toast stays where it was let go and fades', async () => {
      reduceMotion()
      const { region } = await setup()
      placeRegion()
      css('#toasts > div { transition: opacity 300ms linear; } #toasts > div[aria-hidden="true"] { opacity: 0; } #toasts > div[data-swiping] { transition: none; }')
      const id = region.show({ title: 'Swipe me', action: { label: 'Undo' } })
      const toast = document.getElementById(id)
      if (!toast) throw new Error('no toast')
      const closed = oneEvent<CustomEvent<ToastCloseDetail>>(region, 'toastclose', { timeout: 4000 })
      await drag(toast, { at: { x: 20, y: 30 }, dx: 120, steps: 6, duration: 60 })
      expect((await closed).detail.reason).toBe('swipe')
      expect(toast.hasAttribute('data-swiping')).toBe(false)
      await expect.poll(() => Number(getComputedStyle(toast).opacity)).toBeLessThan(1)
      const [shift] = getComputedStyle(toast).translate.split(' ').map((value) => Number.parseFloat(value) || 0)
      expect(shift).toBeGreaterThan(60)
      await expect.poll(() => document.getElementById(id)).toBeNull()
    })

    test('a flick down dismisses at the bottom; up does not', async () => {
      const { region } = await setup()
      placeRegion()
      const id = region.show({ title: 'Down', action: { label: 'Undo' } })
      const toast = document.getElementById(id)
      if (!toast) throw new Error('no toast')
      const closed = vi.fn()
      region.addEventListener('toastclose', closed)
      await drag(toast, { at: { x: 20, y: 30 }, dy: -80, steps: 6, duration: 60 })
      await wait(300)
      expect(closed).not.toHaveBeenCalled()
      await drag(toast, { at: { x: 20, y: 30 }, dy: 80, steps: 6, duration: 60 })
      await expect.poll(() => closed.mock.calls.length).toBe(1)
    })
  })

  describe('swipe direction', () => {
    const placeRegion = (id: string) =>
      css(`#${id} { inset: 200px auto auto 200px; } #${id} > div { inline-size: 240px; block-size: 60px; }`)

    test('right to left: a bottom-end stack dismisses toward the left', async () => {
      const { region } = await setup('<toast-region id="rtl" dir="rtl"></toast-region>')
      placeRegion('rtl')
      const id = region.show({ title: 'Swipe left', action: { label: 'Undo' } })
      const toast = document.getElementById(id)
      if (!toast) throw new Error('no toast')
      const closed = vi.fn()
      region.addEventListener('toastclose', closed)
      await drag(toast, { at: { x: 200, y: 30 }, dx: 120, steps: 6, duration: 60 })
      await wait(300)
      expect(closed).not.toHaveBeenCalled()
      await drag(toast, { at: { x: 200, y: 30 }, dx: -120, steps: 6, duration: 60 })
      await expect.poll(() => closed.mock.calls.length).toBe(1)
    })

    test('a top stack dismisses upward', async () => {
      const { region } = await setup('<toast-region id="top" position="top-center"></toast-region>')
      placeRegion('top')
      const id = region.show({ title: 'Swipe up', action: { label: 'Undo' } })
      const toast = document.getElementById(id)
      if (!toast) throw new Error('no toast')
      const closed = oneEvent<CustomEvent<ToastCloseDetail>>(region, 'toastclose', { timeout: 4000 })
      await drag(toast, { at: { x: 20, y: 30 }, dy: -90, steps: 6, duration: 60 })
      expect((await closed).detail.reason).toBe('swipe')
    })
  })

  describe('promises', () => {
    test('loading, then success in the same toast', async () => {
      const { region } = await setup()
      let resolve!: (value: string) => void
      const promise = new Promise<string>((done) => (resolve = done))
      const id = region.show({ promise, loading: 'Saving…', success: (name) => `Saved ${name}`, error: 'Could not save' })
      const toast = document.getElementById(id)
      expect(toast?.dataset.type).toBe('loading')
      expect(toast?.getAttribute('aria-busy')).toBe('true')
      expect(toast?.textContent).toContain('Saving…')
      resolve('report.pdf')
      await expect.poll(() => toast?.dataset.type).toBe('success')
      expect(document.getElementById(id)).toBe(toast)
      expect(toast?.textContent).toContain('Saved report.pdf')
      expect(toast?.getAttribute('aria-busy')).toBe('false')
      await expect.poll(() => liveRegion('status')?.textContent).toBe('Saved report.pdf')
    })

    test('an error stays until dismissed', async () => {
      const { region } = await setup()
      const promise = Promise.reject(new Error('offline'))
      const id = region.show({ promise, loading: 'Saving…', success: 'Saved', error: (error) => ({ title: 'Could not save', description: (error as Error).message }) })
      const toast = document.getElementById(id)
      await expect.poll(() => toast?.dataset.type).toBe('error')
      expect(toast?.textContent).toContain('offline')
      fakeTimers()
      vi.advanceTimersByTime(60000)
      expect(toast?.hidden).toBe(false)
    })
  })

  describe('over modal dialogs', () => {
    test('moves into the open modal, stays clickable there, and moves back', async () => {
      const { region, container, query } = await setup(`
        ${REGION}
        <dialog id="modal" aria-label="Settings"><p>Settings</p><button type="button">Close</button></dialog>
      `)
      const dialog = query<HTMLDialogElement>('#modal')
      dialog.showModal()
      await expect.poll(() => region.parentElement).toBe(dialog)
      const onClick = vi.fn()
      region.show({ title: 'Settings saved', action: { label: 'Undo', onClick } })
      expect(isOpen(region)).toBe(true)
      await userEvent.click(page.getByRole('button', { name: 'Undo' }))
      expect(onClick).toHaveBeenCalledOnce()

      region.show({ title: 'Still here', action: { label: 'View' } })
      dialog.close()
      await expect.poll(() => region.parentElement).toBe(container)
      expect(isOpen(region)).toBe(true)
      expect(shown(region)).toHaveLength(1)
    })

    test('a toast shown before the modal opens moves with the region and stays above it', async () => {
      const { region, query } = await setup(`
        ${REGION}
        <dialog id="modal2" aria-label="Upload"><button type="button">Close</button></dialog>
      `)
      const onClick = vi.fn()
      region.show({ title: 'Upload finished', action: { label: 'Open', onClick } })
      const dialog = query<HTMLDialogElement>('#modal2')
      dialog.showModal()
      await expect.poll(() => region.parentElement).toBe(dialog)
      expect(isOpen(region)).toBe(true)
      await userEvent.click(page.getByRole('button', { name: 'Open' }))
      expect(onClick).toHaveBeenCalledOnce()
      dialog.close()
    })
  })

  test('keeps its toasts when moved in the same task', async () => {
    const { region, container } = await setup()
    region.show({ title: 'Kept', action: { label: 'Undo' } })
    const other = document.createElement('section')
    container.append(other)
    other.append(region)
    await wait(50)
    expect(shown(region)).toHaveLength(1)
    region.show({ title: 'Another' })
    expect(shown(region)).toHaveLength(2)
  })

  test('removed from the page, it stops and clears its toasts', async () => {
    const { region, container } = await setup()
    region.show({ title: 'Gone with the region', action: { label: 'Undo' } })
    region.remove()
    await wait(50)
    expect(toastsOf(region)).toHaveLength(0)
    container.append(region)
    await mounted(region)
    expect(hasState(region, 'empty')).toBe(true)
    region.show({ title: 'Back' })
    expect(shown(region)).toHaveLength(1)
  })

  test('--toast with data-urgent and an error type interrupts', async () => {
    await setup(`
      ${REGION}
      <button type="button" commandfor="toasts" command="--toast" data-type="error" data-urgent data-title="Card declined">Pay</button>
    `)
    await userEvent.click(page.getByRole('button', { name: 'Pay' }))
    await expect.poll(() => liveRegion('alert')?.textContent).toBe('Card declined')
  })

  test('has no accessibility violations', async () => {
    const { container, region } = await setup()
    region.show({ title: 'Saved', description: 'Your changes are live.', type: 'success' })
    region.show({ title: 'Message archived', action: { label: 'Undo' } })
    await expectNoA11yViolations(container)
    region.focus()
    await expectNoA11yViolations(container)
  })
})
