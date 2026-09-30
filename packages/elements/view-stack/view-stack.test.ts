// Browser-mode tests (Vitest + Playwright: Chromium, Firefox, WebKit, plus the polyfill project).
// Tests never import skins: behavior and accessibility must work without CSS.
// Coverage (docs/specs/view-stack.md, docs/contracts/element-api.md §9): properties before
// upgrade, attribute <-> property, --push/--back/--reset, viewchange, focus, history, swipe
// back through pointer steps, reduced motion, transitions, invokers, large titles,
// detach/reattach, no-CSS behavior and axe.
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest'
import { page, userEvent } from 'vitest/browser'
import { expectNoA11yViolations } from '@ui/test/axe'
import { swipe } from '@ui/test/gestures'
import { oneEvent, parseHTML, render } from '@ui/test/fixture'
import type { ViewChangeDetail, ViewStack } from './schema'

type Stack = InstanceType<typeof ViewStack>

const markup = (attributes = '') => `
  <view-stack id="settings" ${attributes} style="display: block; inline-size: 320px">
    <section data-view="root">
      <h2>Settings</h2>
      <button type="button" commandfor="settings" command="--push" data-view="wifi">Wi-Fi</button>
      <button type="button" commandfor="settings" command="--push" data-view="display" data-transition="zoom">Display</button>
    </section>
    <section data-view="wifi" hidden>
      <div data-part="header"><button type="button" commandfor="settings" command="--back">Back</button></div>
      <h2>Wi-Fi</h2>
      <button type="button" commandfor="settings" command="--push" data-view="network">Home network</button>
    </section>
    <section data-view="network" hidden>
      <div data-part="header"><button type="button" commandfor="settings" command="--back">Wi-Fi</button></div>
      <h2>Home network</h2>
      <button type="button" commandfor="settings" command="--back" data-view="root">All settings</button>
      <button type="button" commandfor="settings" command="--reset">Done</button>
    </section>
    <section data-view="display" hidden>
      <div data-part="header"><button type="button" commandfor="settings" command="--back">Settings</button></div>
      <h2>Display</h2>
    </section>
  </view-stack>
`

function setup(attributes = '') {
  const { container, element } = render<Stack>(markup(attributes))
  const view = (name: string) => element.querySelector<HTMLElement>(`:scope > [data-view="${name}"]`)!
  return { container, stack: element, view }
}

/** Resolves once behavior has mounted (the component is a lazy import): views get their names. */
async function mounted(stack: Element) {
  await expect.poll(() => stack.querySelector('[data-view]')?.getAttribute('aria-labelledby'), { timeout: 4000 }).toBeTruthy()
}

const visible = (stack: Element) =>
  [...stack.querySelectorAll<HTMLElement>(':scope > [data-view]')].filter((view) => !view.hidden).map((view) => view.dataset.view)

/** Emulates media queries for script (`prefers-reduced-motion: reduce`). */
function emulate(match: (query: string) => boolean | undefined) {
  const original = window.matchMedia.bind(window)
  vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => {
    const matches = match(query)
    if (matches === undefined) return original(query)
    return {
      matches,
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

const reduceMotion = () => emulate((query) => (query.includes('prefers-reduced-motion') ? query.includes('reduce') : undefined))

/** Waits for the transition in flight (if any) to finish. */
async function settled(stack: Element) {
  await expect.poll(() => stack.matches(':state(pushing)') || stack.matches(':state(popping)'), { timeout: 3000 }).toBe(false)
}

afterEach(() => {
  vi.restoreAllMocks()
})

// Runs first: the element is still undefined here, so this checks the upgrade path.
describe('before definition', () => {
  test('keeps properties set before upgrade', async () => {
    const container = document.createElement('div')
    container.append(parseHTML(markup()))
    const stack = container.querySelector('view-stack') as Stack
    Object.assign(stack, { view: 'wifi', swipeBack: false })
    document.body.append(container)
    try {
      await import('./define')
      expect(customElements.get('view-stack')).toBeDefined()
      await mounted(stack)
      expect(stack.view).toBe('wifi')
      // The path is read from the --push invokers, so back works on a deep link.
      expect(stack.stack).toEqual(['root', 'wifi'])
      expect(visible(stack)).toEqual(['wifi'])
      expect(stack.swipeBack).toBe(false)
      await expect.element(stack).toHaveAttribute('swipe-back', 'false')
    } finally {
      container.remove()
    }
  })
})

describe('view-stack', () => {
  beforeAll(async () => {
    await import('./define')
  })

  describe('views and properties', () => {
    test('shows one view, fills names and exposes view and stack', async () => {
      const { stack, view } = setup()
      await mounted(stack)
      expect(visible(stack)).toEqual(['root'])
      expect(stack.view).toBe('root')
      expect(stack.stack).toEqual(['root'])
      expect(Object.isFrozen(stack.stack)).toBe(true)
      expect(stack.matches(':state(can-go-back)')).toBe(false)
      await expect.element(view('root')).toHaveAccessibleName('Settings')
      await expect.element(view('root')).toHaveRole('region')
    })

    test('the view attribute picks the first view, with the path behind it', async () => {
      const { stack } = setup('view="network"')
      await mounted(stack)
      expect(visible(stack)).toEqual(['network'])
      expect(stack.stack).toEqual(['root', 'wifi', 'network'])
      expect(stack.matches(':state(can-go-back)')).toBe(true)
    })

    test('a view left visible in the markup is the first view', async () => {
      const { container } = render(`
        <view-stack id="deep">
          <section data-view="list"><h2>List</h2><button commandfor="deep" command="--push" data-view="item">Item</button></section>
          <section data-view="item"><h2>Item</h2></section>
        </view-stack>`)
      const stack = container.querySelector('view-stack') as Stack
      // "list" isn't hidden in the markup either: the first visible view wins, the rest hide.
      await mounted(stack)
      expect(visible(stack)).toEqual(['list'])
      expect(stack.stack).toEqual(['list'])
    })

    test('writing view pushes or goes back, and stack jumps, without viewchange', async () => {
      const { stack } = setup()
      await mounted(stack)
      const events: Event[] = []
      stack.addEventListener('viewchange', (event) => events.push(event))

      stack.view = 'wifi'
      await expect.poll(() => visible(stack)).toEqual(['wifi'])
      expect(stack.stack).toEqual(['root', 'wifi'])
      await settled(stack)

      stack.view = 'root'
      await expect.poll(() => visible(stack)).toEqual(['root'])
      expect(stack.stack).toEqual(['root'])
      await settled(stack)

      stack.stack = ['root', 'wifi', 'network']
      await expect.poll(() => visible(stack)).toEqual(['network'])
      expect(stack.view).toBe('network')
      expect(stack.matches(':state(pushing)')).toBe(false)

      stack.view = 'nowhere'
      await expect.poll(() => stack.view).toBe('network')
      expect(events).toHaveLength(0)
    })

    test('reflects swipe-back and history between attribute and property', async () => {
      const { stack } = setup()
      await mounted(stack)
      expect(stack.swipeBack).toBe(true)
      expect(stack.history).toBe('none')
      stack.swipeBack = false
      await expect.element(stack).toHaveAttribute('swipe-back', 'false')
      stack.removeAttribute('swipe-back')
      expect(stack.swipeBack).toBe(true)
      stack.setAttribute('history', 'hash')
      expect(stack.history).toBe('hash')
      stack.removeAttribute('history')
      expect(stack.history).toBe('none')
    })

    test('hidden views stay hidden whatever display the author gives them', async () => {
      const { stack, view } = setup()
      await mounted(stack)
      for (const name of ['wifi', 'network']) view(name).setAttribute('style', 'display: flex')
      expect(getComputedStyle(view('wifi')).display).toBe('none')
      expect(getComputedStyle(view('root')).display).toBe('block')
    })
  })

  describe('commands', () => {
    test('--push shows the view and --back pops it', async () => {
      const { stack, view } = setup()
      await mounted(stack)

      await userEvent.click(page.getByRole('button', { name: 'Wi-Fi' }))
      await expect.poll(() => visible(stack)).toEqual(['wifi'])
      expect(stack.stack).toEqual(['root', 'wifi'])
      expect(stack.matches(':state(can-go-back)')).toBe(true)
      await settled(stack)

      await userEvent.click(page.getByRole('button', { name: 'Home network' }))
      await expect.poll(() => visible(stack)).toEqual(['network'])
      expect(stack.stack).toEqual(['root', 'wifi', 'network'])
      await settled(stack)

      await userEvent.click(view('network').querySelector('[command="--back"]:not([data-view])')!)
      await expect.poll(() => visible(stack)).toEqual(['wifi'])
      expect(stack.stack).toEqual(['root', 'wifi'])
      await settled(stack)

      await userEvent.click(view('wifi').querySelector('[command="--back"]')!)
      await expect.poll(() => visible(stack)).toEqual(['root'])
      expect(stack.matches(':state(can-go-back)')).toBe(false)
    })

    test('--back with data-view and --reset go back several levels', async () => {
      const { stack } = setup('view="network"')
      await mounted(stack)
      await userEvent.click(page.getByRole('button', { name: 'All settings' }))
      await expect.poll(() => visible(stack)).toEqual(['root'])
      expect(stack.stack).toEqual(['root'])
      await settled(stack)

      stack.stack = ['root', 'wifi', 'network']
      await expect.poll(() => visible(stack)).toEqual(['network'])
      await userEvent.click(page.getByRole('button', { name: 'Done' }))
      await expect.poll(() => visible(stack)).toEqual(['root'])
      expect(stack.stack).toEqual(['root'])
    })

    test('pushing a view already in the stack goes back to it', async () => {
      const { stack } = setup('view="network"')
      await mounted(stack)
      await stack.push('wifi')
      expect(stack.stack).toEqual(['root', 'wifi'])
      expect(visible(stack)).toEqual(['wifi'])
    })

    test('methods push, back and reset resolve when the transition ends', async () => {
      const { stack } = setup()
      await mounted(stack)
      await stack.push('wifi')
      expect(visible(stack)).toEqual(['wifi'])
      expect(stack.matches(':state(pushing)')).toBe(false)
      await stack.push('network')
      await stack.back()
      expect(stack.stack).toEqual(['root', 'wifi'])
      await stack.push('network')
      await stack.reset()
      expect(stack.stack).toEqual(['root'])
      expect(visible(stack)).toEqual(['root'])
    })

    test('--back and --reset outside the stack are aria-disabled at the first view', async () => {
      const { container } = render(`
        <nav><button type="button" commandfor="toolbar-stack" command="--back">Back</button></nav>
        <view-stack id="toolbar-stack">
          <section data-view="a"><h2>A</h2><button commandfor="toolbar-stack" command="--push" data-view="b">B</button></section>
          <section data-view="b" hidden><h2>B</h2></section>
        </view-stack>`)
      const stack = container.querySelector('view-stack') as Stack
      await mounted(stack)
      const back = page.getByRole('button', { name: 'Back' })
      await expect.element(back).toHaveAttribute('aria-disabled', 'true')
      // Playwright won't click an aria-disabled button; the command still reaches the stack.
      ;(back.element() as HTMLElement).click()
      await Promise.resolve()
      expect(stack.view).toBe('a')

      await userEvent.click(page.getByRole('button', { name: 'B' }))
      await expect.element(back).not.toHaveAttribute('aria-disabled')
      await settled(stack)
      await userEvent.click(back)
      await expect.poll(() => stack.view).toBe('a')
      await expect.element(back).toHaveAttribute('aria-disabled', 'true')
    })
  })

  describe('events', () => {
    test('viewchange carries view, previous and direction; bubbles, composed, not cancelable', async () => {
      const { container, stack, view } = setup()
      await mounted(stack)
      const bubbled: CustomEvent<ViewChangeDetail>[] = []
      container.addEventListener('viewchange', (event) => bubbled.push(event as CustomEvent<ViewChangeDetail>))

      const pushed = oneEvent<CustomEvent<ViewChangeDetail>>(stack, 'viewchange')
      await userEvent.click(page.getByRole('button', { name: 'Wi-Fi' }))
      const push = await pushed
      expect(push.detail).toEqual({ view: 'wifi', previous: 'root', direction: 'push' })
      expect(push.bubbles).toBe(true)
      expect(push.composed).toBe(true)
      expect(push.cancelable).toBe(false)
      // The new view is on screen when it fires.
      expect(view('wifi').hidden).toBe(false)
      await settled(stack)

      const popped = oneEvent<CustomEvent<ViewChangeDetail>>(stack, 'viewchange')
      await userEvent.click(view('wifi').querySelector('[command="--back"]')!)
      expect((await popped).detail).toEqual({ view: 'root', previous: 'wifi', direction: 'pop' })
      expect(bubbled).toHaveLength(2)
    })
  })

  describe('focus', () => {
    test('a push focuses the new heading; a pop returns focus to the invoker', async () => {
      const { stack, view } = setup()
      await mounted(stack)
      const invoker = page.getByRole('button', { name: 'Wi-Fi' })
      await userEvent.click(invoker)
      const heading = view('wifi').querySelector('h2')!
      await expect.poll(() => document.activeElement).toBe(heading)
      expect(heading.getAttribute('tabindex')).toBe('-1')
      await settled(stack)

      await userEvent.click(view('wifi').querySelector('[command="--back"]')!)
      await expect.poll(() => document.activeElement).toBe(await invoker.findElement())
    })

    test('the keyboard pushes and pops too, without animation', async () => {
      const { stack, view } = setup()
      await mounted(stack)
      const invoker = (await page.getByRole('button', { name: 'Wi-Fi' }).findElement()) as HTMLElement
      invoker.focus()
      await userEvent.keyboard('{Enter}')
      await expect.poll(() => visible(stack)).toEqual(['wifi'])
      expect(stack.matches(':state(pushing)')).toBe(false)
      expect(document.activeElement).toBe(view('wifi').querySelector('h2'))

      // WebKit only tabs to buttons with a system setting on: focus the back button directly.
      view('wifi').querySelector<HTMLElement>('[command="--back"]')!.focus()
      await userEvent.keyboard(' ')
      await expect.poll(() => visible(stack)).toEqual(['root'])
      expect(document.activeElement).toBe(invoker)
    })

    test('a stack write moves focus out of the view it hides', async () => {
      const { stack, view } = setup('view="wifi"')
      await mounted(stack)
      const button = view('wifi').querySelector<HTMLElement>('[command="--push"]')!
      button.focus()
      stack.stack = ['root']
      await expect.poll(() => visible(stack)).toEqual(['root'])
      await expect.poll(() => document.activeElement).toBe(view('root').querySelector('h2'))
    })

    test('removing the view that holds focus moves focus to the view shown', async () => {
      const { stack, view } = setup('view="wifi"')
      await mounted(stack)
      view('wifi').querySelector<HTMLElement>('[command="--push"]')!.focus()
      view('wifi').remove()
      await expect.poll(() => visible(stack)).toEqual(['root'])
      await expect.poll(() => document.activeElement).toBe(view('root').querySelector('h2'))
    })

    test('a property write leaves focus alone when it is elsewhere', async () => {
      const { container, stack } = setup()
      const outside = document.createElement('input')
      outside.setAttribute('aria-label', 'Search')
      container.prepend(outside)
      await mounted(stack)
      outside.focus()
      stack.view = 'wifi'
      await expect.poll(() => visible(stack)).toEqual(['wifi'])
      await settled(stack)
      expect(document.activeElement).toBe(outside)
    })
  })

  describe('transitions', () => {
    test('a click runs a view transition typed view-stack + push, then pop', async () => {
      const { stack, view } = setup()
      await mounted(stack)
      const scoped = 'startViewTransition' in Element.prototype
      if (!scoped && typeof document.startViewTransition !== 'function') return
      const target = scoped ? (stack as unknown as { startViewTransition: () => ViewTransition }) : document
      const start = vi.spyOn(target, 'startViewTransition')
      const hasTypes = typeof ViewTransition !== 'undefined' && 'types' in ViewTransition.prototype

      await userEvent.click(page.getByRole('button', { name: 'Wi-Fi' }))
      expect(start).toHaveBeenCalledTimes(1)
      expect(stack.matches(':state(pushing)')).toBe(true)
      if (hasTypes) expect((start.mock.calls[0]![0] as unknown as StartViewTransitionOptions).types).toEqual(['view-stack', 'push'])
      await expect.poll(() => visible(stack)).toEqual(['wifi'])
      await settled(stack)

      start.mockClear()
      await userEvent.click(view('wifi').querySelector('[command="--back"]')!)
      expect(stack.matches(':state(popping)')).toBe(true)
      if (hasTypes) expect((start.mock.calls[0]![0] as unknown as StartViewTransitionOptions).types).toEqual(['view-stack', 'pop'])
      await settled(stack)
    })

    test('views that scroll on their own take a document transition, with the stack values', async () => {
      const { stack } = setup('style="display: block; inline-size: 320px; block-size: 240px; --view-stack-dim: 0.5"')
      for (const view of stack.querySelectorAll<HTMLElement>(':scope > [data-view]')) view.style.cssText = 'block-size: 100%; overflow-y: auto'
      await mounted(stack)
      if (typeof document.startViewTransition !== 'function') return
      const start = vi.spyOn(document, 'startViewTransition')
      const scoped = 'startViewTransition' in Element.prototype ? vi.spyOn(stack as unknown as { startViewTransition: () => ViewTransition }, 'startViewTransition') : undefined
      await userEvent.click(page.getByRole('button', { name: 'Wi-Fi' }))
      expect(start).toHaveBeenCalledTimes(1)
      expect(scoped?.mock.calls.length ?? 0).toBe(0)
      const rules = document.adoptedStyleSheets.flatMap((sheet) => [...sheet.cssRules].map((rule) => rule.cssText))
      expect(rules.some((rule) => rule.includes('view-stack') && rule.includes('--view-stack-dim: 0.5'))).toBe(true)
      await settled(stack)
    })

    test('the view on screen carries the transition name only while transitioning', async () => {
      const { stack, view } = setup()
      await mounted(stack)
      expect(getComputedStyle(view('root')).viewTransitionName).toBe('none')
      await userEvent.click(page.getByRole('button', { name: 'Wi-Fi' }))
      if (!stack.matches(':state(pushing)')) return // no view transitions in this engine
      const shown = visible(stack)[0]!
      expect(getComputedStyle(view(shown)).viewTransitionName).toBe('view-stack-view')
      await settled(stack)
      expect(getComputedStyle(view('wifi')).viewTransitionName).toBe('none')
    })

    test('data-transition="zoom" adds the zoom type and state', async () => {
      const { stack, view } = setup()
      await mounted(stack)
      const scoped = 'startViewTransition' in Element.prototype
      if (!scoped && typeof document.startViewTransition !== 'function') return
      const start = vi.spyOn(scoped ? (stack as unknown as { startViewTransition: () => ViewTransition }) : document, 'startViewTransition')
      const classOf = (element: Element) => getComputedStyle(element).getPropertyValue('view-transition-class').trim()
      const tile = page.getByRole('button', { name: 'Display' }).element()
      await userEvent.click(tile)
      expect(stack.matches(':state(zoom)')).toBe(true)
      // The morph pair carries the stack's transition class, the tile only while the morph runs.
      if (CSS.supports('view-transition-class', 'a')) expect([classOf(tile), classOf(view('display'))]).toContain('view-stack-morph')
      const hasTypes = typeof ViewTransition !== 'undefined' && 'types' in ViewTransition.prototype
      if (hasTypes) expect((start.mock.calls[0]![0] as unknown as StartViewTransitionOptions).types).toEqual(['view-stack', 'push', 'zoom'])
      await settled(stack)
      expect(stack.matches(':state(zoom)')).toBe(false)

      await userEvent.click(view('display').querySelector('[command="--back"]')!)
      await expect.poll(() => visible(stack)).toEqual(['root'])
      await settled(stack)
      // The temporary morph names and classes are gone.
      expect(getComputedStyle(tile).viewTransitionName).toBe('none')
      if (CSS.supports('view-transition-class', 'a')) expect(classOf(tile)).toBe('none')
    })

    test('a second command during a transition wins, in order', async () => {
      const { stack } = setup()
      await mounted(stack)
      const seen: string[] = []
      stack.addEventListener('viewchange', (event) => seen.push((event as CustomEvent<ViewChangeDetail>).detail.view))
      await userEvent.click(page.getByRole('button', { name: 'Wi-Fi' }))
      await userEvent.click(page.getByRole('button', { name: 'Home network' }))
      await expect.poll(() => visible(stack)).toEqual(['network'])
      await settled(stack)
      expect(seen).toEqual(['wifi', 'network'])
      expect(visible(stack)).toEqual(['network'])
    })

    test('switches instantly under reduced motion', async () => {
      reduceMotion()
      const { stack } = setup()
      await mounted(stack)
      const events: string[] = []
      stack.addEventListener('viewchange', (event) => events.push((event as CustomEvent<ViewChangeDetail>).detail.view))
      await userEvent.click(page.getByRole('button', { name: 'Wi-Fi' }))
      expect(stack.matches(':state(pushing)')).toBe(false)
      expect(visible(stack)).toEqual(['wifi'])
      expect(events).toEqual(['wifi'])
      await stack.back()
      expect(stack.matches(':state(popping)')).toBe(false)
      expect(visible(stack)).toEqual(['root'])
    })
  })

  describe('history', () => {
    const original = { href: location.href, state: history.state as unknown }
    afterEach(() => {
      history.replaceState(original.state, '', original.href)
    })

    test('each push adds an entry and navigating back pops the view', async () => {
      const { stack } = setup('history')
      await mounted(stack)
      const length = history.length
      expect((history.state as Record<string, unknown>)['view-stack:settings']).toMatchObject({ stack: ['root'], depth: 1 })

      await userEvent.click(page.getByRole('button', { name: 'Wi-Fi' }))
      await expect.poll(() => visible(stack)).toEqual(['wifi'])
      expect(history.length).toBe(length + 1)
      expect((history.state as Record<string, unknown>)['view-stack:settings']).toMatchObject({ stack: ['root', 'wifi'], depth: 2 })
      expect(location.href).toBe(original.href)
      await settled(stack)

      const popped = oneEvent<CustomEvent<ViewChangeDetail>>(stack, 'viewchange')
      history.back()
      expect((await popped).detail).toEqual({ view: 'root', previous: 'wifi', direction: 'pop' })
      expect(stack.stack).toEqual(['root'])
      await settled(stack)

      history.forward()
      await expect.poll(() => visible(stack)).toEqual(['wifi'])
      expect(stack.matches(':state(pushing)')).toBe(false)

      // --back goes through history too.
      await userEvent.click(page.getByRole('button', { name: 'Back' }))
      await expect.poll(() => visible(stack)).toEqual(['root'])
      expect((history.state as Record<string, unknown>)['view-stack:settings']).toMatchObject({ stack: ['root'], depth: 1 })
    })

    test('hash mode writes #view and opens the view the hash names', async () => {
      history.replaceState(null, '', '#network')
      const { stack } = setup('history="hash"')
      await mounted(stack)
      expect(stack.stack).toEqual(['root', 'wifi', 'network'])
      expect(visible(stack)).toEqual(['network'])

      // A deep link has no entries of its own behind it: back stays in the page.
      await userEvent.click(page.getByRole('button', { name: 'Wi-Fi' }))
      await expect.poll(() => visible(stack)).toEqual(['wifi'])
      expect(location.hash).toBe('#wifi')
      await settled(stack)

      await userEvent.click(page.getByRole('button', { name: 'Home network' }))
      await expect.poll(() => location.hash).toBe('#network')
    })

    test('with two stacks, back only goes through its own entries', async () => {
      const { container } = render(`
        <view-stack id="first" history>
          <section data-view="a"><h2>First A</h2><button commandfor="first" command="--push" data-view="b">First next</button></section>
          <section data-view="b" hidden><h2>First B</h2><button commandfor="first" command="--back">First back</button></section>
        </view-stack>
        <view-stack id="second" history>
          <section data-view="a"><h2>Second A</h2><button commandfor="second" command="--push" data-view="b">Second next</button></section>
          <section data-view="b" hidden><h2>Second B</h2><button commandfor="second" command="--back">Second back</button></section>
        </view-stack>`)
      const [first, second] = container.querySelectorAll('view-stack') as unknown as [Stack, Stack]
      await mounted(first)
      await mounted(second)
      await first.push('b')
      await second.push('b')
      await userEvent.click(page.getByRole('button', { name: 'First back' }))
      await expect.poll(() => first.stack).toEqual(['a'])
      expect(second.stack).toEqual(['a', 'b'])
      await settled(first)
      // The second stack's own entry is still on screen: its back goes through history.
      const length = history.length
      await userEvent.click(page.getByRole('button', { name: 'Second back' }))
      await expect.poll(() => second.stack).toEqual(['a'])
      expect(history.length).toBe(length)
      await settled(first)
      await settled(second)
    })

    test('hash mode follows a hash it did not write', async () => {
      const { container, stack } = setup('history="hash"')
      const link = document.createElement('a')
      link.href = '#network'
      link.textContent = 'Network details'
      container.append(link)
      await mounted(stack)
      await userEvent.click(page.getByRole('link', { name: 'Network details' }))
      await expect.poll(() => visible(stack)).toEqual(['network'])
      expect(stack.stack).toEqual(['root', 'wifi', 'network'])
      expect(location.hash).toBe('#network')
      // The link's entry has nothing of the stack behind it: back stays in the page.
      await settled(stack)
      await stack.back()
      expect(stack.stack).toEqual(['root', 'wifi'])
      expect(location.hash).toBe('#wifi')
    })

    test('a reload restores the stack from the history entry', async () => {
      history.replaceState({ 'view-stack:settings': { stack: ['root', 'wifi'], depth: 2 } }, '')
      const { stack } = setup('history')
      await mounted(stack)
      expect(stack.stack).toEqual(['root', 'wifi'])
      expect(visible(stack)).toEqual(['wifi'])
    })

    test('turns the edge swipe off', async () => {
      const { stack } = setup('history view="wifi"')
      await mounted(stack)
      await swipeBack(stack, { dx: 260 })
      expect(stack.matches(':state(swiping)')).toBe(false)
      expect(visible(stack)).toEqual(['wifi'])
    })
  })

  describe('swipe back', () => {
    test('a slow drag past half the width goes back', async () => {
      const { stack, view } = setup('view="wifi"')
      await mounted(stack)
      const changed = oneEvent<CustomEvent<ViewChangeDetail>>(stack, 'viewchange', { timeout: 4000 })
      await swipeBack(stack, { dx: 220, hold: true, before: () => expect(stack.matches(':state(swiping)')).toBe(true) })
      expect((await changed).detail).toEqual({ view: 'root', previous: 'wifi', direction: 'pop' })
      expect(visible(stack)).toEqual(['root'])
      expect(stack.matches(':state(swiping)')).toBe(false)
      expect(view('root').hasAttribute('inert')).toBe(false)
      expect(view('wifi').getAnimations()).toHaveLength(0)
      await expect.poll(() => document.activeElement).toBe(view('root').querySelector('h2'))
    })

    test('a slow drag short of half springs back', async () => {
      const { stack, view } = setup('view="wifi"')
      await mounted(stack)
      await swipeBack(stack, { dx: 100, hold: true, before: () => {
        // During the drag the previous view is revealed under the current one, out of reach.
        expect(view('root').hidden).toBe(false)
        expect(view('root').inert).toBe(true)
      } })
      await expect.poll(() => stack.matches(':state(swiping)'), { timeout: 3000 }).toBe(false)
      expect(visible(stack)).toEqual(['wifi'])
      expect(view('root').hidden).toBe(true)
      expect(view('root').hasAttribute('inert')).toBe(false)
    })

    test('a real touch swipe that starts on view content goes back, with views that scroll', async () => {
      // Trusted touch (Chromium): the touched heading holds implicit pointer capture, and the
      // views are scroll containers as in the skin, where touch-action is reset.
      const { stack, view } = setup('view="wifi" style="display: block; inline-size: 320px; block-size: 240px"')
      for (const item of stack.querySelectorAll<HTMLElement>(':scope > [data-view]')) {
        item.style.cssText = 'box-sizing: border-box; block-size: 100%; overflow-y: auto; overscroll-behavior-y: contain; background: Canvas'
      }
      await mounted(stack)
      const heading = view('wifi').querySelector('h2')!
      const offset = stack.getBoundingClientRect().left + 18 - heading.getBoundingClientRect().left
      const changed = oneEvent<CustomEvent<ViewChangeDetail>>(stack, 'viewchange', { timeout: 4000 })
      const input = await swipe(heading, { at: { x: offset, y: 4 }, dx: 240, steps: 12, duration: 200, settle: 150 })
      if (input !== 'touch') {
        changed.catch(() => {})
        return // the mouse fallback never swipes back
      }
      expect((await changed).detail).toEqual({ view: 'root', previous: 'wifi', direction: 'pop' })
      expect(visible(stack)).toEqual(['root'])
    })

    test('the revealed view is out of reach mid-swipe (axe)', async () => {
      const { container, stack } = setup('view="wifi"')
      await mounted(stack)
      let checked: Promise<void> | undefined
      await swipeBack(stack, {
        dx: 100,
        hold: true,
        before: () => {
          expect(stack.matches(':state(swiping)')).toBe(true)
          checked = expectNoA11yViolations(container)
        },
      })
      await checked
    })

    test('swipes back from the right edge in right-to-left text', async () => {
      const { stack } = setup('view="wifi" dir="rtl"')
      await mounted(stack)
      await swipeBack(stack, { dx: -220, from: stack.getBoundingClientRect().width - 14, hold: true })
      await expect.poll(() => visible(stack), { timeout: 3000 }).toEqual(['root'])
    })

    test('a flick goes back, however short', async () => {
      const { stack } = setup('view="wifi"')
      await mounted(stack)
      await swipeBack(stack, { dx: 80, steps: 4, interval: 8 })
      await expect.poll(() => visible(stack), { timeout: 3000 }).toEqual(['root'])
    })

    test('ignores drags outside the edge zone, the mouse and swipe-back="false"', async () => {
      const { stack } = setup('view="wifi"')
      await mounted(stack)
      await swipeBack(stack, { dx: 240, from: 120 })
      await swipeBack(stack, { dx: 240, pointerType: 'mouse' })
      expect(stack.matches(':state(swiping)')).toBe(false)
      stack.swipeBack = false
      await swipeBack(stack, { dx: 240 })
      expect(stack.matches(':state(swiping)')).toBe(false)
      expect(visible(stack)).toEqual(['wifi'])
    })

    test('does nothing at the first view', async () => {
      const { stack } = setup()
      await mounted(stack)
      await swipeBack(stack, { dx: 240 })
      expect(stack.matches(':state(swiping)')).toBe(false)
      expect(visible(stack)).toEqual(['root'])
    })

    test('a command during the swipe drops it and navigates', async () => {
      const { stack, view } = setup('view="wifi"')
      await mounted(stack)
      await swipeBack(stack, {
        dx: 100,
        hold: true,
        before: () => {
          void stack.push('network')
        },
      })
      await expect.poll(() => visible(stack)).toEqual(['network'])
      expect(stack.matches(':state(swiping)')).toBe(false)
      expect(view('root').hidden).toBe(true)
    })
  })

  describe('large titles', () => {
    test('the host is collapsed once the large title scrolls under the header', async () => {
      const { container } = render(`
        <view-stack id="titles" style="display: block; inline-size: 320px">
          <section data-view="list" style="block-size: 240px; overflow: auto">
            <div data-part="header" style="position: sticky; top: 0; block-size: 44px"><span data-part="title" aria-hidden="true">Mail</span></div>
            <h2 data-part="large-title" style="margin: 0; block-size: 40px">Mail</h2>
            <div style="block-size: 1200px">Messages</div>
          </section>
        </view-stack>`)
      const stack = container.querySelector('view-stack') as Stack
      const list = container.querySelector<HTMLElement>('[data-view]')!
      await mounted(stack)
      expect(stack.matches(':state(collapsed)')).toBe(false)
      list.scrollTop = 200
      await expect.poll(() => stack.matches(':state(collapsed)')).toBe(true)
      list.scrollTop = 0
      await expect.poll(() => stack.matches(':state(collapsed)')).toBe(false)
    })
  })

  describe('lifecycle', () => {
    test('keeps its stack across detach and reattach', async () => {
      const { container, stack } = setup('view="wifi"')
      await mounted(stack)
      stack.remove()
      await Promise.resolve()
      await new Promise((resolve) => setTimeout(resolve))
      container.append(stack)
      await expect.poll(() => stack.matches(':state(can-go-back)')).toBe(true)
      expect(stack.stack).toEqual(['root', 'wifi'])
      expect(visible(stack)).toEqual(['wifi'])
      await stack.back()
      expect(visible(stack)).toEqual(['root'])
    })

    test('has no accessibility violations', async () => {
      const { container, stack } = setup()
      await mounted(stack)
      await expectNoA11yViolations(container)
      await userEvent.click(page.getByRole('button', { name: 'Wi-Fi' }))
      await settled(stack)
      await expectNoA11yViolations(container)
    })
  })
})

interface SwipeOptions {
  dx: number
  /** Distance of the press from the stack's inline-start edge (px). */
  from?: number
  steps?: number
  /** ms between moves. */
  interval?: number
  /** Rest before lifting, so the release has no velocity. */
  hold?: boolean
  pointerType?: string
  /** Runs while the finger is still down. */
  before?: () => void
}

/** Dispatched pointer steps from the inline-start edge (the gesture needs no trusted input). */
async function swipeBack(stack: Element, { dx, from = 14, steps = 12, interval = 16, hold = false, pointerType = 'touch', before }: SwipeOptions) {
  const rect = stack.getBoundingClientRect()
  const x = rect.left + from
  const y = rect.top + Math.min(rect.height / 2, 60)
  const send = (type: string, clientX: number, target: EventTarget = stack) =>
    target.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        composed: true,
        cancelable: true,
        pointerId: 31,
        pointerType,
        isPrimary: true,
        button: type === 'pointermove' ? -1 : 0,
        buttons: type === 'pointerup' ? 0 : 1,
        clientX,
        clientY: y,
      }),
    )
  const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
  send('pointerdown', x)
  for (let step = 1; step <= steps; step++) {
    await wait(interval)
    send('pointermove', x + (dx * step) / steps)
  }
  // The swipe module is a lazy import: give it a moment before checking mid-gesture state.
  await wait(hold ? 150 : 0)
  before?.()
  send('pointerup', x + dx)
  await wait(20)
}
