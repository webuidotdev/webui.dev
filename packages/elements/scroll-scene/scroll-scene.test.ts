// Browser-mode tests (Vitest + Playwright: Chromium, Firefox, WebKit, plus the polyfill project).
// Tests never import skins: behavior and accessibility must work without CSS.
//
// Geometry used throughout: a 200px scroller holds 400px of space, the 100px scene, and 400px
// of space. The scene's view progress, in px of scroll since `cover 0%`, is `scrollTop − 200`:
//   cover [0, 300] · entry [0, 100] · contain [100, 200] · exit [200, 300]
// so scrollTop 250 is entry 50%, 300 is entry 100%, 450 is exit 50%, and 650 is past the scene.
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest'
import { expectNoA11yViolations } from '@ui/test/axe'
import { fixture, nextFrame, render } from '@ui/test/fixture'
import { formatRange, parseRange, rangeBounds } from '@ui/core'
import type { ScrollScene } from './schema'

type Scene = InstanceType<typeof ScrollScene>

const sheets: CSSStyleSheet[] = []

/** Adds CSS to the document for one test (constructable sheet, removed afterwards). */
function css(text: string) {
  const sheet = new CSSStyleSheet()
  sheet.replaceSync(text)
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
  sheets.push(sheet)
}

afterEach(() => {
  vi.restoreAllMocks()
  document.adoptedStyleSheets = document.adoptedStyleSheets.filter((sheet) => !sheets.includes(sheet))
  sheets.length = 0
})

const LAYOUT = `
  @keyframes scene-test-fade { from { opacity: 0 } to { opacity: 1 } }
  @keyframes scene-test-spin { to { rotate: 1turn } }
  .stage { position: relative; block-size: 200px; overflow-y: auto; scrollbar-width: none; }
  .stage::-webkit-scrollbar { display: none; }
  .space { block-size: 400px; }
  .stage > scroll-scene, .clip > scroll-scene { block-size: 100px; }
  .stage :is(p, h2) { margin: 0; }
`

/** The scroller, the scene and its content. */
function stage(attributes = '', content = '<p>Scene</p>') {
  return `<div class="stage" tabindex="0" role="region" aria-label="Stage"><div class="space"></div><scroll-scene ${attributes}>${content}</scroll-scene><div class="space"></div></div>`
}

/** Renders a stage and waits for the scene's first read. */
async function mount(attributes = '', content?: string) {
  css(LAYOUT)
  const rendered = render(stage(attributes, content))
  const scene = rendered.query<Scene>('scroll-scene')
  await ready(scene)
  return { ...rendered, stage: rendered.element, scene }
}

async function ready(scene: Element) {
  await customElements.whenDefined('scroll-scene')
  await expect.poll(() => scene.matches(':state(before), :state(after), :state(inview)')).toBe(true)
}

/** Scrolls and waits until the scroll event has run and the next frame has styled it. */
async function scrollTo(scroller: Element, position: number, axis: 'top' | 'left' = 'top') {
  const current = axis === 'top' ? scroller.scrollTop : scroller.scrollLeft
  if (Math.abs(current - position) > 0.5) {
    const scrolled = new Promise((resolve) => scroller.addEventListener('scroll', resolve, { once: true }))
    scroller.scrollTo({ [axis]: position, behavior: 'instant' })
    await scrolled
  }
  await nextFrame()
  await nextFrame()
}

const opacity = (element: Element) => Number(getComputedStyle(element).opacity)

const states = (scene: Element) =>
  ['inview', 'entered', 'before', 'after'].filter((name) => scene.matches(`:state(${name})`)).join(' ')

/** Stubs `matchMedia` so the reduced-motion query matches; listeners go to the real list. */
function preferReducedMotion() {
  const original = window.matchMedia.bind(window)
  vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => {
    const real = original(query)
    return {
      matches: query.includes('prefers-reduced-motion: reduce') || real.matches,
      media: query,
      onchange: null,
      addEventListener: real.addEventListener.bind(real),
      removeEventListener: real.removeEventListener.bind(real),
      addListener: real.addListener.bind(real),
      removeListener: real.removeListener.bind(real),
      dispatchEvent: real.dispatchEvent.bind(real),
    } as MediaQueryList // explicit: a structural stand-in for the platform object
  })
}

/** Makes the element take its fallback path, as in an engine without scroll-driven animations. */
function withoutScrollTimelines() {
  const supports = CSS.supports.bind(CSS)
  vi.spyOn(CSS, 'supports').mockImplementation(((...args: [string] | [string, string]) =>
    args.join(':').includes('animation-timeline') ? false : supports(...(args as [string, string]))) as typeof CSS.supports)
}

const nativeTimelines = () => CSS.supports('(animation-timeline: view()) and (animation-range: entry)')

// Runs first: the element is still undefined here, so this checks the upgrade path.
describe('before definition', () => {
  test('keeps properties set before upgrade', async () => {
    const element = fixture('<scroll-scene><p>Scene</p></scroll-scene>')
    Object.assign(element, { range: 'entry', once: true, axis: 'inline', progressVar: true })

    await import('./define')

    const scene = element as Scene
    expect(customElements.get('scroll-scene')).toBeDefined()
    expect(scene.range).toBe('entry')
    expect(scene.once).toBe(true)
    await expect.element(scene).toHaveAttribute('range', 'entry')
    await expect.element(scene).toHaveAttribute('axis', 'inline')
    await expect.element(scene).toHaveAttribute('once')
    await expect.element(scene).toHaveAttribute('progress-var')
  })
})

describe('range parsing', () => {
  test('reads animation-range syntax', () => {
    expect(formatRange(parseRange('entry')!)).toBe('entry 0% entry 100%')
    expect(formatRange(parseRange('entry 20%')!)).toBe('entry 20% entry 100%')
    expect(formatRange(parseRange('entry 0% cover 30%')!)).toBe('entry 0% cover 30%')
    expect(formatRange(parseRange('contain exit')!)).toBe('contain 0% exit 100%')
    expect(formatRange(parseRange('10% 90%')!)).toBe('cover 10% cover 90%')
    expect(formatRange(parseRange('normal')!)).toBe('cover 0% cover 100%')
    expect(formatRange(parseRange('')!)).toBe('cover 0% cover 100%')
    expect(formatRange(parseRange('exit-crossing 2rem', 16)!)).toBe('exit-crossing 32px exit-crossing 100%')
    expect(parseRange('sideways')).toBeNull()
    expect(parseRange('entry 0% cover 30% exit')).toBeNull()
  })

  test('resolves named ranges for small and tall subjects', () => {
    // Subject 100, scrollport 200.
    expect(rangeBounds(parseRange('cover')!, 100, 200)).toEqual([0, 300])
    expect(rangeBounds(parseRange('contain')!, 100, 200)).toEqual([100, 200])
    expect(rangeBounds(parseRange('entry')!, 100, 200)).toEqual([0, 100])
    expect(rangeBounds(parseRange('exit')!, 100, 200)).toEqual([200, 300])
    // Subject 500, scrollport 200: contain runs while the subject covers the scrollport.
    expect(rangeBounds(parseRange('contain')!, 500, 200)).toEqual([200, 500])
    expect(rangeBounds(parseRange('entry')!, 500, 200)).toEqual([0, 200])
    expect(rangeBounds(parseRange('entry-crossing')!, 500, 200)).toEqual([0, 500])
    expect(rangeBounds(parseRange('entry 0% cover 30%')!, 100, 200)).toEqual([0, 90])
  })
})

describe('scroll-scene', () => {
  beforeAll(async () => {
    await import('./define')
  })

  describe('attributes and properties', () => {
    test('reflects axis, range, once and progress-var', async () => {
      const scene = fixture<Scene>('<scroll-scene><p>Scene</p></scroll-scene>')
      expect(scene.axis).toBe('block')
      expect(scene.range).toBe('cover')

      scene.axis = 'x'
      scene.range = 'exit'
      scene.once = true
      scene.progressVar = true
      await expect.element(scene).toHaveAttribute('axis', 'x')
      await expect.element(scene).toHaveAttribute('range', 'exit')
      await expect.element(scene).toHaveAttribute('once')
      await expect.element(scene).toHaveAttribute('progress-var')

      scene.setAttribute('range', 'entry 10% contain 50%')
      scene.removeAttribute('once')
      scene.setAttribute('source', '.stage')
      expect(scene.range).toBe('entry 10% contain 50%')
      expect(scene.once).toBe(false)
      expect(scene.source).toBe('.stage')
    })

    test('publishes --scene-range, normalized, for animation-range: var(--scene-range)', async () => {
      const scene = fixture<Scene>('<scroll-scene range="entry"><p>Scene</p></scroll-scene>')
      const value = () => getComputedStyle(scene).getPropertyValue('--scene-range').trim()
      await expect.poll(value).toBe('entry 0% entry 100%')

      scene.range = 'entry 0% cover 30%'
      await expect.poll(value).toBe('entry 0% cover 30%')

      scene.removeAttribute('range')
      await expect.poll(value).toBe('cover 0% cover 100%')
    })

    test('warns about a range it can’t read and uses cover', async () => {
      const warnings = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const scene = fixture<Scene>('<scroll-scene range="halfway"><p>Scene</p></scroll-scene>')
      await expect.poll(() => getComputedStyle(scene).getPropertyValue('--scene-range').trim()).toBe('cover 0% cover 100%')
      expect(warnings.mock.calls.some(([message]) => String(message).includes('range="halfway"'))).toBe(true)
    })

    test('names the --scene view timeline on its axis', async ({ skip }) => {
      if (!('viewTimelineName' in document.documentElement.style)) skip('no view timelines in this engine')
      const scene = fixture<Scene>('<scroll-scene><p>Scene</p></scroll-scene>')
      await expect.poll(() => getComputedStyle(scene).viewTimelineName).toBe('--scene')
      expect(getComputedStyle(scene).viewTimelineAxis).toBe('block')
      scene.axis = 'inline'
      await expect.poll(() => getComputedStyle(scene).viewTimelineAxis).toBe('inline')
    })
  })

  describe('states', () => {
    test('before, inview, after and entered follow the scene through its range', async () => {
      const { stage: scroller, scene } = await mount()
      await expect.poll(() => states(scene)).toBe('before')

      await scrollTo(scroller, 250)
      await expect.poll(() => states(scene)).toBe('inview')

      await scrollTo(scroller, 650)
      // Range states land in the frame of the scroll; inview follows the on-screen observer.
      expect(scene.matches(':state(after)')).toBe(true)
      await expect.poll(() => states(scene)).toBe('entered after')

      // Back inside the range: still entered until the scene is before its range again.
      await scrollTo(scroller, 250)
      await expect.poll(() => states(scene)).toBe('inview entered')

      await scrollTo(scroller, 0)
      await expect.poll(() => states(scene)).toBe('before')
    })

    test('range sets where entered starts', async () => {
      const { stage: scroller, scene } = await mount('range="entry"')
      await scrollTo(scroller, 250)
      await expect.poll(() => states(scene)).toBe('inview')
      await scrollTo(scroller, 300)
      await expect.poll(() => states(scene)).toBe('inview entered after')

      // exit is [200, 300]: the scene hasn't reached it at 100.
      scene.range = 'exit'
      await expect.poll(() => states(scene)).toBe('inview before')
    })

    test('once keeps entered after scrolling back', async () => {
      const { stage: scroller, scene } = await mount('range="entry" once')
      await scrollTo(scroller, 300)
      expect(scene.matches(':state(entered)')).toBe(true)

      await scrollTo(scroller, 0)
      await expect.poll(() => states(scene)).toBe('entered before')

      // Without once, going back before the range clears it.
      scene.once = false
      await expect.poll(() => states(scene)).toBe('before')
    })

    test('reads a scene that starts in view', async () => {
      css(LAYOUT)
      const { element: scroller } = render(stage())
      scroller.scrollTop = 250
      const scene = scroller.querySelector<Scene>('scroll-scene')!
      await ready(scene)
      await expect.poll(() => states(scene)).toBe('inview')
    })

    test('a scroll that jumps over the scene still moves it to the other side', async () => {
      const { stage: scroller, scene } = await mount('range="entry"')
      // End: the scene never intersects on the way.
      await scrollTo(scroller, 700)
      await expect.poll(() => states(scene)).toBe('entered after')

      // Home from past the scene.
      await scrollTo(scroller, 0)
      await expect.poll(() => states(scene)).toBe('before')
    })

    test('with once, a scene jumped over counts as entered', async () => {
      const { stage: scroller, scene } = await mount('range="entry" once')
      await scrollTo(scroller, 700)
      await expect.poll(() => states(scene)).toBe('entered after')
      await scrollTo(scroller, 0)
      await expect.poll(() => states(scene)).toBe('entered before')
    })

    test('reduced reflects prefers-reduced-motion', async () => {
      preferReducedMotion()
      const { scene } = await mount()
      expect(scene.matches(':state(reduced)')).toBe(true)
    })

    test('without reduced motion there is no reduced state', async ({ skip }) => {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) skip('the engine prefers reduced motion')
      const { scene } = await mount()
      expect(scene.matches(':state(reduced)')).toBe(false)
    })
  })

  describe('inviewchange', () => {
    test('fires when the scene comes into view and when it leaves', async () => {
      const { container, stage: scroller, scene } = await mount()
      const events: CustomEvent[] = []
      container.addEventListener('inviewchange', (event) => events.push(event as CustomEvent))

      await scrollTo(scroller, 250)
      await expect.poll(() => events.length).toBe(1)
      expect(events[0]?.detail).toEqual({ inView: true })
      expect(events[0]?.target).toBe(scene)
      expect(events[0]?.bubbles).toBe(true)
      expect(events[0]?.composed).toBe(true)
      expect(events[0]?.cancelable).toBe(false)

      // Moving inside the view fires nothing.
      await scrollTo(scroller, 350)
      expect(events).toHaveLength(1)

      await scrollTo(scroller, 650)
      await expect.poll(() => events.length).toBe(2)
      expect(events[1]?.detail).toEqual({ inView: false })
    })
  })

  describe('inview on screen', () => {
    test('a scene in a scroller that is itself off screen is not in view', async () => {
      css(`${LAYOUT} .page-gap { block-size: 200vh; }`)
      const { container, query } = render(`<div class="page-gap"></div>${stage()}`)
      const scroller = query('.stage')
      const scene = query<Scene>('scroll-scene')
      await ready(scene)
      const events: boolean[] = []
      container.addEventListener('inviewchange', (event) => events.push((event as CustomEvent).detail.inView))

      // Inside its scroller's port, but the scroller is far below the viewport.
      await scrollTo(scroller, 250)
      await nextFrame()
      expect(scene.matches(':state(inview)')).toBe(false)
      expect(events).toEqual([])

      scroller.scrollIntoView({ block: 'center', behavior: 'instant' })
      await expect.poll(() => scene.matches(':state(inview)')).toBe(true)
      expect(events).toEqual([true])
      document.documentElement.scrollTop = 0
    })
  })

  describe('timeline', () => {
    const EFFECT = `
      .fx { block-size: 20px; animation: scene-test-fade linear both; animation-timeline: --scene; animation-range: var(--scene-range); }
    `

    test('your keyframes follow the scene, natively or scrubbed', async () => {
      css(EFFECT)
      const { stage: scroller, scene, query } = await mount('range="entry"', '<div class="fx"></div>')
      const fx = query('.fx')
      if (nativeTimelines()) {
        const timeline = fx.getAnimations()[0]?.timeline
        expect(timeline).toBeInstanceOf(ViewTimeline)
        expect(timeline instanceof ViewTimeline && timeline.subject).toBe(scene)
      }
      await expect.poll(() => opacity(fx)).toBe(0)

      await scrollTo(scroller, 250)
      await expect.poll(() => opacity(fx)).toBeCloseTo(0.5, 1)

      await scrollTo(scroller, 300)
      await expect.poll(() => opacity(fx)).toBeCloseTo(1, 1)
      await scrollTo(scroller, 650)
      await expect.poll(() => opacity(fx)).toBe(1)
    })

    test('once holds the animations at their end', async () => {
      css(EFFECT)
      const { stage: scroller, query } = await mount('range="entry" once', '<div class="fx"></div>')
      const fx = query('.fx')
      await scrollTo(scroller, 250)
      await expect.poll(() => opacity(fx)).toBeCloseTo(0.5, 1)
      await scrollTo(scroller, 350)
      await expect.poll(() => opacity(fx)).toBe(1)

      await scrollTo(scroller, 250)
      await scrollTo(scroller, 0)
      expect(opacity(fx)).toBe(1)
    })

    test('without once, scrolling back plays the animations backwards', async () => {
      css(EFFECT)
      const { stage: scroller, query } = await mount('range="entry"', '<div class="fx"></div>')
      const fx = query('.fx')
      await scrollTo(scroller, 350)
      await expect.poll(() => opacity(fx)).toBe(1)
      await scrollTo(scroller, 250)
      await expect.poll(() => opacity(fx)).toBeCloseTo(0.5, 1)
    })

    test('states and animations agree under scroll-padding (view-timeline-inset: auto)', async () => {
      css(`${EFFECT} .stage.stage { scroll-padding-block: 50px; }`)
      const { stage: scroller, scene, query } = await mount('range="entry"', '<div class="fx"></div>')
      const fx = query('.fx')
      // The visible range is 100px, 50px in from each edge: entry runs from scrollTop 250 to 350.
      await scrollTo(scroller, 300)
      await expect.poll(() => opacity(fx)).toBeCloseTo(0.5, 1)
      await expect.poll(() => states(scene)).toBe('inview')
      await scrollTo(scroller, 350)
      await expect.poll(() => states(scene)).toBe('inview entered after')
      await expect.poll(() => opacity(fx)).toBeCloseTo(1, 1)
    })

    test('once holds each animation at its own end, not where the scene’s range ended', async () => {
      css(`.fx { block-size: 20px; animation: scene-test-fade linear both; animation-timeline: --scene; animation-range: cover; --animation-range: cover; }`)
      const { stage: scroller, scene, query } = await mount('range="entry" once', '<div class="fx"></div>')
      const fx = query('.fx')
      // The scene's entry ends at 300 (cover 33%); the effect runs on the whole cover range.
      await scrollTo(scroller, 310)
      await expect.poll(() => states(scene)).toBe('inview entered after')
      await expect.poll(() => opacity(fx)).toBeCloseTo(0.37, 1)
      await scrollTo(scroller, 450)
      await expect.poll(() => opacity(fx)).toBeCloseTo(0.83, 1)
      await scrollTo(scroller, 650)
      await expect.poll(() => opacity(fx)).toBe(1)
      // At its end it stays there.
      await scrollTo(scroller, 250)
      await scrollTo(scroller, 0)
      expect(opacity(fx)).toBe(1)
    })

    test('with once, content that arrives after the range completed shows at its end', async () => {
      css(EFFECT)
      const { stage: scroller, scene, query } = await mount('range="entry" once', '<div class="fx"></div>')
      await scrollTo(scroller, 350)
      await expect.poll(() => opacity(query('.fx'))).toBe(1)
      await scrollTo(scroller, 0)

      // A framework re-renders the children, before the range.
      const fresh = document.createElement('div')
      fresh.className = 'fx'
      scene.replaceChildren(fresh)
      await expect.poll(() => opacity(fresh)).toBe(1)
      await nextFrame()
      expect(opacity(fresh)).toBe(1)
    })

    test('a view() subject that moves itself follows its layout position', async () => {
      css(`
        @keyframes scene-test-rise { from { opacity: 0; translate: 0 150px } to { opacity: 1; translate: 0 0 } }
        .vt { block-size: 20px; animation: scene-test-rise linear both; animation-timeline: view(); --animation-timeline: view(); }
      `)
      const { stage: scroller, query } = await mount('', '<div class="vt"></div>')
      const vt = query('.vt')
      // The 20px subject starts at 400: its cover range runs from scrollTop 200 to 420.
      await scrollTo(scroller, 255)
      await expect.poll(() => opacity(vt)).toBeCloseTo(0.25, 1)
      await scrollTo(scroller, 310)
      await expect.poll(() => opacity(vt)).toBeCloseTo(0.5, 1)
    })

    test('progress-var publishes --scene-progress on the scene', async () => {
      css(`.child { --scene-progress: inherit; }`)
      const { stage: scroller, scene, query } = await mount('range="entry" progress-var', '<div class="child"></div>')
      const progress = () => Number(getComputedStyle(scene).getPropertyValue('--scene-progress'))
      // Children opt in with `inherit`: the slot passes the value on.
      const child = () => Number(getComputedStyle(query('.child')).getPropertyValue('--scene-progress'))
      await expect.poll(progress).toBe(0)
      await scrollTo(scroller, 250)
      await expect.poll(progress).toBeCloseTo(0.5, 1)
      await expect.poll(child).toBeCloseTo(0.5, 1)
      await scrollTo(scroller, 400)
      await expect.poll(progress).toBe(1)
      await expect.poll(child).toBe(1)
    })
  })

  describe('fallback scrubbing (forced)', () => {
    test('pauses the scene’s scroll-bound animations and scrubs them from its progress', async () => {
      withoutScrollTimelines()
      // As in an engine without animation-timeline: the animations are plain CSS animations.
      css(`
        .fx { block-size: 20px; animation: scene-test-fade linear both; }
        .own { --animation-range: exit; }
        .spin { animation: scene-test-spin 1s linear infinite; }
        .other { --animation-timeline: --scroll; }
      `)
      const { stage: scroller, query } = await mount(
        'range="entry"',
        '<div class="fx" id="scene-fx"></div><div class="fx own"></div><div class="spin"></div><div class="fx other"></div>',
      )
      const fx = query('#scene-fx')
      const own = query('.own')

      await expect.poll(() => fx.getAnimations()[0]?.playState).toBe('paused')
      expect(opacity(fx)).toBe(0)

      await scrollTo(scroller, 250)
      await expect.poll(() => opacity(fx)).toBeCloseTo(0.5, 1)
      expect(opacity(own)).toBe(0)

      await scrollTo(scroller, 450)
      await expect.poll(() => opacity(fx)).toBe(1)
      // Its own range: exit 50%.
      await expect.poll(() => opacity(own)).toBeCloseTo(0.5, 1)

      // A time-based animation keeps its clock, and one bound to another timeline is left alone.
      expect(query('.spin').getAnimations()[0]?.playState).toBe('running')
      expect(query('.other').getAnimations()[0]?.playState).not.toBe('paused')
      // Nothing is written on the author's nodes.
      expect(fx.hasAttribute('style')).toBe(false)
    })

    test('picks up animations that start later', async () => {
      withoutScrollTimelines()
      css(`.late.on { block-size: 20px; animation: scene-test-fade linear both; }`)
      const { stage: scroller, query } = await mount('range="entry"', '<div class="late"></div>')
      await scrollTo(scroller, 250)
      const late = query('.late')
      late.classList.add('on')
      await expect.poll(() => late.getAnimations()[0]?.playState).toBe('paused')
      await expect.poll(() => opacity(late)).toBeCloseTo(0.5, 1)
    })

    test('leaves a nested scene’s animations to it', async () => {
      withoutScrollTimelines()
      css(`
        .fx { block-size: 20px; animation: scene-test-fade linear both; }
        .inner { block-size: 40px; }
      `)
      const { stage: scroller, query } = await mount(
        'range="entry"',
        '<div class="fx" id="outer-fx"></div><scroll-scene class="inner" range="exit"><div class="fx" id="inner-fx"></div></scroll-scene>',
      )
      await scrollTo(scroller, 250)
      await expect.poll(() => opacity(query('#outer-fx'))).toBeCloseTo(0.5, 1)
      // The inner scene (40px, 20px into the outer one) is well before its exit range.
      await expect.poll(() => opacity(query('#inner-fx'))).toBe(0)
    })

    test('once holds scrubbed animations at their end', async () => {
      withoutScrollTimelines()
      css(`.fx { block-size: 20px; animation: scene-test-fade linear both; }`)
      const { stage: scroller, query } = await mount('range="entry" once', '<div class="fx"></div>')
      const fx = query('.fx')
      await scrollTo(scroller, 350)
      await expect.poll(() => opacity(fx)).toBe(1)
      await scrollTo(scroller, 0)
      expect(opacity(fx)).toBe(1)

      fx.closest('scroll-scene')!.removeAttribute('once')
      await expect.poll(() => opacity(fx)).toBe(0)
    })
  })

  describe('fallback: once and late content (forced)', () => {
    test('an animation that starts after the range completed shows at its end', async () => {
      withoutScrollTimelines()
      css(`.late.on { block-size: 20px; animation: scene-test-fade linear both; } .fx { block-size: 20px; animation: scene-test-fade linear both; }`)
      const { stage: scroller, scene, query } = await mount('range="entry" once', '<div class="fx"></div><div class="late"></div>')
      await scrollTo(scroller, 350)
      await expect.poll(() => opacity(query('.fx'))).toBe(1)

      const late = query('.late')
      late.classList.add('on')
      await expect.poll(() => late.getAnimations()[0]?.playState).toBe('paused')
      await expect.poll(() => opacity(late)).toBe(1)

      // Scrolled back before the range, then re-rendered.
      await scrollTo(scroller, 0)
      const fresh = document.createElement('div')
      fresh.className = 'fx'
      scene.replaceChildren(fresh)
      await expect.poll(() => fresh.getAnimations()[0]?.playState).toBe('paused')
      await expect.poll(() => opacity(fresh)).toBe(1)
    })

    test('a range change re-reads each animation’s range', async () => {
      withoutScrollTimelines()
      css(`.fx { block-size: 20px; animation: scene-test-fade linear both; --animation-range: exit; } scroll-scene[range="entry"] .fx { --animation-range: entry; }`)
      const { stage: scroller, scene, query } = await mount('range="exit"', '<div class="fx"></div>')
      await scrollTo(scroller, 250)
      await expect.poll(() => opacity(query('.fx'))).toBe(0)
      scene.range = 'entry'
      await expect.poll(() => opacity(query('.fx'))).toBeCloseTo(0.5, 1)
    })

    test('once holds each scrubbed animation at its own end', async () => {
      withoutScrollTimelines()
      css(`.fx { block-size: 20px; animation: scene-test-fade linear both; --animation-range: cover; }`)
      const { stage: scroller, query } = await mount('range="entry" once', '<div class="fx"></div>')
      const fx = query('.fx')
      await scrollTo(scroller, 310)
      await expect.poll(() => opacity(fx)).toBeCloseTo(0.37, 1)
      await scrollTo(scroller, 450)
      await expect.poll(() => opacity(fx)).toBeCloseTo(0.83, 1)
      await scrollTo(scroller, 650)
      await expect.poll(() => opacity(fx)).toBe(1)
      await scrollTo(scroller, 0)
      expect(opacity(fx)).toBe(1)
    })
  })

  describe('source', () => {
    test('follows a named ancestor scroller instead of the nearest one', async () => {
      css(`
        ${LAYOUT}
        .clip { overflow: hidden; }
        .fx { block-size: 20px; animation: scene-test-fade linear both; animation-timeline: --scene; animation-range: var(--scene-range); }
      `)
      const { element: scroller, query } = render(`
        <div class="stage"><div class="space"></div>
          <div class="clip"><scroll-scene source=".stage" range="entry"><div class="fx"></div></scroll-scene></div>
        <div class="space"></div></div>
      `)
      const scene = query<Scene>('scroll-scene')
      await ready(scene)
      await expect.poll(() => states(scene)).toBe('before')

      await scrollTo(scroller, 250)
      await expect.poll(() => states(scene)).toBe('inview')
      // The native timeline would follow the clipping box: the element scrubs instead.
      await expect.poll(() => opacity(query('.fx'))).toBeCloseTo(0.5, 1)
    })
  })

  describe('source off', () => {
    test('removing source gives the animations back to their native timeline', async ({ skip }) => {
      if (!nativeTimelines()) skip('no scroll-driven animations in this engine')
      css(`.fx { block-size: 20px; animation: scene-test-fade linear both; animation-timeline: --scene; animation-range: var(--scene-range); }`)
      const { stage: scroller, scene, query } = await mount('range="entry" source="html"', '<div class="fx"></div>')
      const fx = query('.fx')
      await expect.poll(() => fx.getAnimations()[0]?.playState).toBe('paused')

      scene.removeAttribute('source')
      await expect.poll(() => fx.getAnimations()[0]?.timeline).toBeInstanceOf(ViewTimeline)
      await scrollTo(scroller, 250)
      await expect.poll(() => opacity(fx)).toBeCloseTo(0.5, 1)
      await scrollTo(scroller, 350)
      await expect.poll(() => opacity(fx)).toBe(1)
    })
  })

  describe('body as the scroller', () => {
    test('follows a <body> that scrolls on its own', async () => {
      css(`
        ${LAYOUT}
        html:has(.body-test) { overflow: hidden; block-size: 100%; }
        body:has(.body-test) { overflow: auto; block-size: 100%; margin: 0; }
        .body-test .gap { block-size: 1500px; }
        .body-test scroll-scene { block-size: 100px; }
        .body-test .fx { block-size: 20px; animation: scene-test-fade linear both; animation-timeline: --scene; animation-range: var(--scene-range); }
      `)
      const { query } = render('<div class="body-test"><div class="gap"></div><scroll-scene range="entry"><div class="fx"></div></scroll-scene><div class="gap"></div></div>')
      const scene = query<Scene>('scroll-scene')
      await ready(scene)
      const body = document.body
      const view = body.clientHeight
      await expect.poll(() => states(scene)).toBe('before')

      // Halfway through entry, then 150px past its end.
      await scrollTo(body, 1500 - view + 50)
      await expect.poll(() => states(scene)).toBe('inview')
      await expect.poll(() => opacity(query('.fx'))).toBeCloseTo(0.5, 1)
      await scrollTo(body, 1500 - view + 250)
      await expect.poll(() => states(scene)).toBe('inview entered after')
      await expect.poll(() => opacity(query('.fx'))).toBe(1)
      body.scrollTop = 0
    })
  })

  describe('right to left', () => {
    test('an inline scene measures from the right', async () => {
      css(`
        ${LAYOUT}
        .row { display: flex; inline-size: 200px; block-size: 50px; overflow-x: auto; scrollbar-width: none; direction: rtl; }
        .row > .gap { flex: none; inline-size: 400px; }
        .row > scroll-scene { flex: none; inline-size: 100px; }
        .fx { block-size: 20px; animation: scene-test-fade linear both; animation-timeline: --scene; animation-range: var(--scene-range); }
      `)
      const { element: row, query } = render(
        '<div class="row"><div class="gap"></div><scroll-scene axis="inline" range="entry"><div class="fx"></div></scroll-scene><div class="gap"></div></div>',
      )
      const scene = query<Scene>('scroll-scene')
      await ready(scene)
      await expect.poll(() => states(scene)).toBe('before')

      // Scrolling toward the inline end goes negative in right-to-left.
      await scrollTo(row, -250, 'left')
      await expect.poll(() => states(scene)).toBe('inview')
      await expect.poll(() => opacity(query('.fx'))).toBeCloseTo(0.5, 1)

      await scrollTo(row, -300, 'left')
      await expect.poll(() => states(scene)).toBe('inview entered after')
    })
  })

  describe('lifecycle and contract', () => {
    test('keeps working across detach and reattach', async () => {
      const { stage: scroller, scene } = await mount('range="entry"')
      scene.remove()
      scroller.insertBefore(scene, scroller.lastElementChild)
      await ready(scene)

      await scrollTo(scroller, 300)
      await expect.poll(() => states(scene)).toBe('inview entered after')
    })

    test('clears its states when removed', async () => {
      const { stage: scroller, scene } = await mount()
      await scrollTo(scroller, 250)
      await expect.poll(() => scene.matches(':state(inview)')).toBe(true)
      scene.remove()
      await expect.poll(() => scene.matches(':state(inview)')).toBe(false)
    })

    test('has no accessibility violations and adds no semantics', async () => {
      const { container, stage: scroller, scene } = await mount(
        'range="entry"',
        '<h2>Scene</h2><p>Scroll-driven content stays readable and in order.</p>',
      )
      expect(scene.hasAttribute('role')).toBe(false)
      expect(scene.shadowRoot?.querySelectorAll('[part]')).toHaveLength(0)
      await expectNoA11yViolations(container)
      await scrollTo(scroller, 300)
      await expectNoA11yViolations(container)
    })
  })
})
