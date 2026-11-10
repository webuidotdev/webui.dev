// Browser-mode tests (Vitest + Playwright: Chromium, Firefox, WebKit, plus the polyfill project).
// Tests never import skins: each fixture lays its slides out in a row with inline styles.
// Coverage (docs/contracts/element-api.md §9, docs/specs/scroll-carousel.md): properties before
// upgrade, attribute <-> property, every command, slidechange, keyboard, ARIA and live state,
// autoplay pauses, mouse drag, loop, right to left, detach/reattach, discovery, axe.
import { afterEach, beforeAll, describe, expect, test } from 'vitest'
import { page, userEvent } from 'vitest/browser'
import { expectNoA11yViolations } from '@ui/test/axe'
import { fixture, nextFrame, oneEvent, render } from '@ui/test/fixture'
import { drag, scrollEnd } from '@ui/test/gestures'
import type { ScrollCarousel } from './schema'

type Carousel = InstanceType<typeof ScrollCarousel>

// Test-only: keep each element's ElementInternals (no DOM API exposes them) to read the host
// semantics the element sets there.
const internalsOf = new WeakMap<Element, ElementInternals>()
const attachInternals = HTMLElement.prototype.attachInternals
HTMLElement.prototype.attachInternals = function (this: HTMLElement) {
  const internals = attachInternals.call(this)
  internalsOf.set(this, internals)
  return internals
}

const WIDTH = 320
const row = `display: grid; grid-auto-flow: column; grid-auto-columns: 100%; inline-size: ${WIDTH}px; block-size: 120px`

interface Options {
  id?: string
  count?: number
  attributes?: string
  style?: string
  controls?: boolean
  markers?: boolean
  toggle?: boolean
  slide?: (i: number) => string
}

function markup({ id = 'gallery', count = 4, attributes = '', style = row, controls = true, markers = true, toggle = false, slide }: Options = {}) {
  const slides = Array.from({ length: count }, (_, i) => (slide ? slide(i) : `<div>Slide ${i + 1}</div>`)).join('')
  const dots = Array.from({ length: count }, (_, i) => `<button type="button" commandfor="${id}" command="--go" data-index="${i}">Show slide ${i + 1}</button>`)
  return `
    ${toggle ? `<button type="button" commandfor="${id}" command="--toggle-autoplay">Autoplay</button>` : ''}
    ${controls ? `<button type="button" commandfor="${id}" command="--prev">Previous slide</button>` : ''}
    <scroll-carousel id="${id}" aria-label="Featured" style="${style}" ${attributes}>${slides}</scroll-carousel>
    ${controls ? `<button type="button" commandfor="${id}" command="--next">Next slide</button>` : ''}
    ${markers ? `<div>${dots.join('')}</div>` : ''}
  `
}

function setup(options: Options = {}) {
  const rendered = render(markup(options))
  const carousel = rendered.query<Carousel>('scroll-carousel')
  return { ...rendered, carousel }
}

/** Resolves once behavior has mounted: the element activates when it nears the viewport. */
async function mounted(element: Element) {
  await expect
    .poll(() => element.matches(':state(overflow)') || element.matches(':state(at-start)') || element.matches(':state(at-end)'), { timeout: 4000 })
    .toBe(true)
}

/** Emulates `prefers-reduced-motion: reduce` for script, so every snap is instant. */
function reduceMotion() {
  const original = window.matchMedia
  window.matchMedia = ((query: string) => {
    if (!query.includes('prefers-reduced-motion')) return original.call(window, query)
    return {
      matches: /reduce/.test(query),
      media: query,
      onchange: null,
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
      dispatchEvent: () => false,
    }
  }) as typeof window.matchMedia
  restores.push(() => (window.matchMedia = original))
}

const restores: (() => void)[] = []
afterEach(() => {
  for (const restore of restores.splice(0).reverse()) restore()
})

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** Rests the real pointer on the pause button: a carousel under the pointer is paused. */
const parkPointer = () => userEvent.hover(page.getByRole('button', { name: 'Autoplay' }))
const slideAt = (carousel: Element, index: number) => carousel.children[index] as HTMLElement
const statusText = () => document.querySelector('[role="status"][aria-live="polite"]')?.textContent ?? ''

// Runs first: the element is still undefined here, so this checks the upgrade path.
describe('before definition', () => {
  test('keeps properties set before upgrade', async () => {
    reduceMotion()
    const element = fixture(`<scroll-carousel aria-label="Featured" style="${row}"><div>1</div><div>2</div><div>3</div><div>4</div></scroll-carousel>`)
    Object.assign(element, { index: 2, loop: true })

    await import('./define')

    const carousel = element as Carousel
    expect(customElements.get('scroll-carousel')).toBeDefined()
    expect(carousel.index).toBe(2)
    expect(carousel.loop).toBe(true)
    await expect.element(element).toHaveAttribute('loop')
    await mounted(element)
    await expect.poll(() => element.scrollLeft).toBe(2 * WIDTH)
    expect(slideAt(element, 2).hasAttribute('data-active')).toBe(true)
  })
})

describe('scroll-carousel', () => {
  beforeAll(async () => {
    await import('./define')
  })

  describe('properties and attributes', () => {
    test('index: the attribute sets the first slide, the property does not reflect', async () => {
      reduceMotion()
      const { carousel } = setup({ attributes: 'index="1"' })
      expect(carousel.index).toBe(1)
      await mounted(carousel)
      await expect.poll(() => carousel.scrollLeft).toBe(WIDTH)

      carousel.index = 3
      await expect.poll(() => carousel.scrollLeft).toBe(3 * WIDTH)
      expect(carousel.getAttribute('index')).toBe('1')

      carousel.setAttribute('index', '0')
      await expect.poll(() => carousel.scrollLeft).toBe(0)
      expect(carousel.index).toBe(0)
    })

    test('index clamps to the slides that exist', async () => {
      reduceMotion()
      const { carousel } = setup()
      await mounted(carousel)
      carousel.index = 99
      await expect.poll(() => carousel.index).toBe(3)
      carousel.index = -4
      await expect.poll(() => carousel.index).toBe(0)

      // Already at the edge: nothing moves, and the value still reads back clamped.
      carousel.index = -5
      await expect.poll(() => carousel.index).toBe(0)
      carousel.index = 3
      await expect.poll(() => carousel.index).toBe(3)
      carousel.index = 99
      await expect.poll(() => carousel.index).toBe(3)
      expect(carousel.scrollLeft).toBe(3 * WIDTH)
      // Not a slide number at all: it reads back as the slide the carousel is on.
      carousel.index = Number.POSITIVE_INFINITY
      await expect.poll(() => carousel.index).toBe(3)
      expect(carousel.scrollLeft).toBe(3 * WIDTH)
    })

    test('loop, snap-align and native-controls reflect; autoplay and label-slide read their attributes', () => {
      const carousel = fixture<Carousel>('<scroll-carousel aria-label="Featured" autoplay="4s" label-slide="Slide {index}"></scroll-carousel>')
      expect(carousel.autoplay).toBe('4s')
      expect(carousel.slideLabel).toBe('Slide {index}')
      expect(carousel.snapAlign).toBe('start')

      carousel.loop = true
      carousel.snapAlign = 'center'
      carousel.nativeControls = true
      expect(carousel.getAttribute('loop')).toBe('')
      expect(carousel.getAttribute('snap-align')).toBe('center')
      expect(carousel.getAttribute('native-controls')).toBe('')

      carousel.removeAttribute('loop')
      expect(carousel.loop).toBe(false)
      carousel.autoplay = '8s'
      expect(carousel.getAttribute('autoplay')).toBe('4s')
    })
  })

  describe('semantics', () => {
    test('the host is a named carousel region and each slide an "n of N" group', async () => {
      const { carousel } = setup()
      await mounted(carousel)
      const internals = internalsOf.get(carousel)
      expect(internals?.role).toBe('region')
      expect(internals?.ariaRoleDescription).toBe('carousel')
      expect(internals?.ariaLive).toBe('polite')
      expect(carousel.hasAttribute('role')).toBe(false)

      const first = slideAt(carousel, 0)
      await expect.element(first).toHaveAttribute('role', 'group')
      await expect.element(first).toHaveAttribute('aria-roledescription', 'slide')
      await expect.element(first).toHaveAccessibleName('1 of 4')
      await expect.element(slideAt(carousel, 3)).toHaveAccessibleName('4 of 4')
      await expect.element(first).toHaveAttribute('data-active')
      expect(slideAt(carousel, 1).hasAttribute('data-active')).toBe(false)
    })

    test('keeps the names, roles and role descriptions the author wrote', async () => {
      const { carousel } = setup({
        count: 3,
        slide: (i) =>
          [
            '<figure aria-label="Autumn collection"><figcaption>Autumn</figcaption></figure>',
            '<div aria-labelledby="second-title" role="listitem"><h3 id="second-title">Studio headphones</h3></div>',
            '<div aria-roledescription="card">Third</div>',
          ][i]!,
      })
      await mounted(carousel)
      await expect.element(slideAt(carousel, 0)).toHaveAccessibleName('Autumn collection')
      await expect.element(slideAt(carousel, 1)).toHaveAttribute('role', 'listitem')
      expect(slideAt(carousel, 1).hasAttribute('aria-label')).toBe(false)
      await expect.element(slideAt(carousel, 2)).toHaveAttribute('aria-roledescription', 'card')
      await expect.element(slideAt(carousel, 2)).toHaveAccessibleName('3 of 3')
    })

    test('link, image and article slides keep their own role and name', async () => {
      const { carousel } = setup({
        count: 5,
        slide: (i) =>
          [
            '<a href="#miso"><strong>Miso aubergine</strong></a>',
            '<img alt="Sunset over the bay" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">',
            '<article aria-labelledby="story-title"><h3 id="story-title">Night market</h3></article>',
            '<figure><div>Photo</div><figcaption>The deck</figcaption></figure>',
            '<div role="img" aria-label="The lake at dawn"></div>',
          ][i]!,
      })
      await mounted(carousel)
      const [link, image, article, figure, painted] = [0, 1, 2, 3, 4].map((i) => slideAt(carousel, i))
      await expect.element(link!).toHaveRole('link')
      await expect.element(page.getByRole('link', { name: 'Miso aubergine' })).toBeInTheDocument()
      await expect.element(image!).toHaveAccessibleName('Sunset over the bay')
      await expect.element(article!).toHaveRole('article')
      await expect.element(article!).toHaveAccessibleName('Night market')
      await expect.element(figure!).toHaveRole('figure')
      await expect.element(figure!).toHaveAccessibleName('The deck')
      await expect.element(painted!).toHaveAccessibleName('The lake at dawn')
      for (const slide of [link, image, article, figure, painted]) {
        expect(slide!.hasAttribute('aria-roledescription')).toBe(false)
        expect(slide!.getAttribute('role')).not.toBe('group')
      }
      // They are slides all the same: the active one is marked, and commands reach them.
      await expect.element(link!).toHaveAttribute('data-active')
      await expectNoA11yViolations(carousel)

      // An author role="group" gets the rest of the slide semantics.
      const grouped = setup({ id: 'grouped', count: 2, slide: (i) => `<section role="group">Slide ${i + 1}</section>` })
      await mounted(grouped.carousel)
      await expect.element(slideAt(grouped.carousel, 1)).toHaveAttribute('aria-roledescription', 'slide')
      await expect.element(slideAt(grouped.carousel, 1)).toHaveAccessibleName('2 of 2')
    })

    test('labels follow the page language and label-slide', async () => {
      const german = render(`<div lang="de">${markup({ id: 'german', count: 3 })}</div>`).query<Carousel>('scroll-carousel')
      await mounted(german)
      await expect.element(slideAt(german, 1)).toHaveAccessibleName('2 von 3')
      expect(internalsOf.get(german)?.ariaRoleDescription).toBe('Karussell')
      await expect.element(slideAt(german, 1)).toHaveAttribute('aria-roledescription', 'Folie')
      // A lang change anywhere above relabels the slides, once that language's pack has loaded.
      german.parentElement!.lang = 'uk'
      await expect.element(slideAt(german, 1)).toHaveAccessibleName('2 з 3')
      expect(internalsOf.get(german)?.ariaRoleDescription).toBe('карусель')

      const { carousel } = setup({ count: 3, attributes: 'label-slide="Photo {index} of {count}"' })
      await mounted(carousel)
      await expect.element(slideAt(carousel, 2)).toHaveAccessibleName('Photo 3 of 3')
      carousel.slideLabel = ''
      await expect.element(slideAt(carousel, 2)).toHaveAccessibleName('3 of 3')
    })

    test('updates the labels it wrote when slides come and go', async () => {
      const { carousel } = setup({ count: 3 })
      await mounted(carousel)
      const extra = document.createElement('div')
      extra.textContent = 'Slide 4'
      carousel.append(extra)
      await expect.element(extra).toHaveAccessibleName('4 of 4')
      await expect.element(slideAt(carousel, 0)).toHaveAccessibleName('1 of 4')

      const removed = slideAt(carousel, 0)
      removed.remove()
      await expect.element(slideAt(carousel, 0)).toHaveAccessibleName('1 of 3')
      expect(removed.hasAttribute('role')).toBe(false)
      expect(removed.hasAttribute('aria-label')).toBe(false)
    })

    test('hidden children are not slides', async () => {
      const { carousel } = setup({ count: 3, slide: (i) => (i === 1 ? '<div hidden>Hidden</div>' : `<div>Slide ${i + 1}</div>`) })
      await mounted(carousel)
      await expect.element(slideAt(carousel, 2)).toHaveAccessibleName('2 of 2')
      slideAt(carousel, 1).hidden = false
      await expect.element(slideAt(carousel, 2)).toHaveAccessibleName('3 of 3')
    })

    test('joins the tab order only without focusable content, and keeps an author tabindex', async () => {
      const plain = setup()
      await mounted(plain.carousel)
      await expect.element(plain.carousel).toHaveAttribute('tabindex', '0')

      const linked = setup({ id: 'linked', slide: (i) => `<div><a href="#s${i}">Read story ${i + 1}</a></div>` })
      await mounted(linked.carousel)
      expect(linked.carousel.hasAttribute('tabindex')).toBe(false)

      const own = setup({ id: 'own', attributes: 'tabindex="-1"' })
      await mounted(own.carousel)
      await expect.element(own.carousel).toHaveAttribute('tabindex', '-1')

      // Content that becomes focusable later takes the host out of the tab order again.
      const link = document.createElement('a')
      link.href = '#late'
      link.textContent = 'Late link'
      slideAt(plain.carousel, 0).append(link)
      await expect.poll(() => plain.carousel.hasAttribute('tabindex')).toBe(false)
    })

    test('has no accessibility violations', async () => {
      const { container, carousel } = setup({ toggle: true, attributes: 'autoplay="6s"' })
      await mounted(carousel)
      await expectNoA11yViolations(container)

      const linked = setup({ id: 'linked', slide: (i) => `<figure><a href="#p${i}">Product ${i + 1}</a><figcaption>Caption ${i + 1}</figcaption></figure>` })
      await mounted(linked.carousel)
      await expectNoA11yViolations(linked.container)
    })
  })

  describe('commands', () => {
    test('--next and --prev move one slide and disable at the edges', async () => {
      const { carousel } = setup({ count: 3 })
      await mounted(carousel)
      const prev = page.getByRole('button', { name: 'Previous slide' })
      const next = page.getByRole('button', { name: 'Next slide' })
      await expect.element(prev).toHaveAttribute('aria-disabled', 'true')
      await expect.element(next).not.toHaveAttribute('aria-disabled')
      expect(carousel.matches(':state(at-start)')).toBe(true)

      // Pointer-initiated: a smooth scroll, which settles on the next slide.
      let settled = scrollEnd(carousel, { timeout: 3000 })
      await userEvent.click(next)
      await settled
      await expect.poll(() => carousel.index).toBe(1)
      expect(carousel.scrollLeft).toBe(WIDTH)
      await expect.element(prev).not.toHaveAttribute('aria-disabled')
      expect(carousel.matches(':state(at-start)')).toBe(false)

      settled = scrollEnd(carousel, { timeout: 3000 })
      await userEvent.click(next)
      await settled
      await expect.poll(() => carousel.index).toBe(2)
      await expect.element(next).toHaveAttribute('aria-disabled', 'true')
      expect(carousel.matches(':state(at-end)')).toBe(true)

      // At the edge the button stays focusable and does nothing (Playwright won't click an
      // aria-disabled button, a script can).
      ;(next.element() as HTMLElement).click()
      await wait(100)
      expect(carousel.index).toBe(2)

      settled = scrollEnd(carousel, { timeout: 3000 })
      await userEvent.click(prev)
      await settled
      await expect.poll(() => carousel.index).toBe(1)
    })

    test('repeated presses count from the slide already on its way', async () => {
      const { carousel } = setup({ count: 5 })
      await mounted(carousel)
      const next = document.querySelector<HTMLButtonElement>('[command="--next"]')!
      next.click()
      next.click()
      await expect.poll(() => carousel.index, { timeout: 3000 }).toBe(2)
    })

    test('--go scrolls to data-index, fires slidechange and moves aria-current', async () => {
      reduceMotion()
      const { container, carousel } = setup()
      await mounted(carousel)
      const markers = [...container.querySelectorAll<HTMLButtonElement>('[command="--go"]')]
      await expect.element(markers[0]!).toHaveAttribute('aria-current', 'true')

      const bubbled: Event[] = []
      container.addEventListener('slidechange', (event) => bubbled.push(event))
      const changed = oneEvent<CustomEvent<{ index: number; previous: number }>>(carousel, 'slidechange')
      await userEvent.click(markers[2]!)
      const event = await changed

      expect(event.detail).toEqual({ index: 2, previous: 0 })
      expect(event.bubbles).toBe(true)
      expect(event.composed).toBe(true)
      expect(event.cancelable).toBe(false)
      expect(bubbled).toHaveLength(1)
      expect(carousel.index).toBe(2)
      await expect.element(markers[2]!).toHaveAttribute('aria-current', 'true')
      expect(markers[0]!.hasAttribute('aria-current')).toBe(false)
      expect(slideAt(carousel, 2).hasAttribute('data-active')).toBe(true)
    })

    test('announces the slide a command moved to', async () => {
      reduceMotion()
      const { carousel } = setup()
      await mounted(carousel)
      await userEvent.click(page.getByRole('button', { name: 'Next slide' }))
      await expect.poll(statusText, { timeout: 2000 }).toBe('2 of 4')
    })

    test('--go without data-index does nothing', async () => {
      reduceMotion()
      const { container, carousel } = setup({ markers: false })
      await mounted(carousel)
      const broken = document.createElement('button')
      broken.type = 'button'
      broken.textContent = 'Broken marker'
      broken.setAttribute('commandfor', 'gallery')
      broken.setAttribute('command', '--go')
      container.append(broken)
      broken.click()
      await wait(100)
      expect(carousel.index).toBe(0)
    })

    test('finds controls added after the carousel, and releases removed ones', async () => {
      reduceMotion()
      const { container, carousel } = setup({ controls: false, markers: false })
      await mounted(carousel)
      expect(carousel.matches(':state(controls)')).toBe(false)

      const prev = document.createElement('button')
      prev.type = 'button'
      prev.textContent = 'Previous slide'
      prev.setAttribute('commandfor', 'gallery')
      prev.setAttribute('command', '--prev')
      container.append(prev)
      await expect.element(prev).toHaveAttribute('aria-disabled', 'true')
      await expect.poll(() => carousel.matches(':state(controls)')).toBe(true)

      prev.remove()
      await expect.poll(() => prev.hasAttribute('aria-disabled')).toBe(false)
      await expect.poll(() => carousel.matches(':state(controls)')).toBe(false)
    })

    test('its controls say what they control (aria-controls), and let go of it when released', async () => {
      const { container, carousel } = setup({ toggle: true, attributes: 'autoplay' })
      await mounted(carousel)
      for (const command of ['--prev', '--next', '--go', '--toggle-autoplay']) {
        for (const button of container.querySelectorAll<HTMLButtonElement>(`[command="${command}"]`)) await expect.element(button).toHaveAttribute('aria-controls', 'gallery')
      }
      // An author value stays.
      const next = container.querySelector<HTMLButtonElement>('[command="--next"]')!
      next.remove()
      next.setAttribute('aria-controls', 'somewhere')
      container.append(next)
      await nextFrame()
      await nextFrame()
      expect(next.getAttribute('aria-controls')).toBe('somewhere')
      carousel.remove()
      await nextFrame()
      expect(container.querySelector('[command="--prev"]')?.hasAttribute('aria-controls')).toBe(false)
    })

    test('controls pointed at a carousel without an id get one to point at', async () => {
      const { container, carousel } = setup({ controls: false, markers: false, id: 'unused' })
      carousel.removeAttribute('id')
      const next = document.createElement('button')
      next.type = 'button'
      next.textContent = 'Next slide'
      next.setAttribute('command', '--next')
      container.append(next)
      await mounted(carousel)
      ;(next as HTMLButtonElement & { commandForElement: Element | null }).commandForElement = carousel
      next.click()
      await expect.poll(() => next.getAttribute('aria-controls')).toBeTruthy()
      expect(carousel.id).toBe(next.getAttribute('aria-controls'))
    })

    test('without overflow, prev and next stay disabled', async () => {
      const { carousel } = setup({ count: 1 })
      await mounted(carousel)
      expect(carousel.matches(':state(overflow)')).toBe(false)
      expect(carousel.matches(':state(at-start)') && carousel.matches(':state(at-end)')).toBe(true)
      await expect.element(page.getByRole('button', { name: 'Previous slide' })).toHaveAttribute('aria-disabled', 'true')
      await expect.element(page.getByRole('button', { name: 'Next slide' })).toHaveAttribute('aria-disabled', 'true')
    })
  })

  describe('loop', () => {
    test('next on the last slide goes to the first, prev on the first to the last', async () => {
      reduceMotion()
      const { carousel } = setup({ count: 3, attributes: 'loop' })
      await mounted(carousel)
      const prev = page.getByRole('button', { name: 'Previous slide' })
      const next = page.getByRole('button', { name: 'Next slide' })
      await expect.element(prev).not.toHaveAttribute('aria-disabled')

      await userEvent.click(prev)
      await expect.poll(() => carousel.index).toBe(2)
      await expect.element(next).not.toHaveAttribute('aria-disabled')

      await userEvent.click(next)
      await expect.poll(() => carousel.index).toBe(0)
      expect(carousel.scrollLeft).toBe(0)
      // No slides were cloned.
      expect(carousel.children).toHaveLength(3)
    })

    test('going around the end fades the slides instead of rewinding past them', async () => {
      const { carousel } = setup({ count: 5, attributes: 'loop' })
      await mounted(carousel)
      carousel.index = 4
      await expect.poll(() => carousel.scrollLeft, { timeout: 3000 }).toBe(4 * WIDTH)
      await scrollEnd(carousel, { timeout: 300 })

      const seen: number[] = []
      let dimmest = 1
      let sampling = true
      carousel.addEventListener('scroll', () => seen.push(carousel.scrollLeft))
      requestAnimationFrame(function sample() {
        dimmest = Math.min(dimmest, Number(getComputedStyle(carousel).opacity))
        if (sampling) requestAnimationFrame(sample)
      })
      const next = page.getByRole('button', { name: 'Next slide' }).element() as HTMLButtonElement
      next.click()
      await expect.poll(() => carousel.index, { timeout: 3000 }).toBe(0)
      expect(carousel.scrollLeft).toBe(0)
      // A jump: none of the slides in between scrolled past.
      expect(seen.filter((left) => left > 1 && left < 4 * WIDTH - 1)).toEqual([])
      await expect.poll(() => carousel.getAnimations().length, { timeout: 3000 }).toBe(0)
      sampling = false
      expect(dimmest).toBeLessThan(0.5)
      expect(getComputedStyle(carousel).opacity).toBe('1')

      // Next again, while the slides are fading out at the end: it counts from the first slide.
      carousel.index = 4
      await expect.poll(() => carousel.scrollLeft, { timeout: 3000 }).toBe(4 * WIDTH)
      await scrollEnd(carousel, { timeout: 300 })
      seen.length = 0
      next.click()
      next.click()
      await expect.poll(() => carousel.index, { timeout: 3000 }).toBe(1)
      expect(carousel.scrollLeft).toBe(WIDTH)
      expect(seen.filter((left) => left > WIDTH + 1 && left < 4 * WIDTH - 1)).toEqual([])
      expect(getComputedStyle(carousel).opacity).toBe('1')
    })
  })

  describe('keyboard', () => {
    test('arrows step, Home and End jump, without animation', async () => {
      const { carousel } = setup()
      await mounted(carousel)
      carousel.focus()

      await userEvent.keyboard('{ArrowRight}')
      // Keyboard steps are instant: the position is already there, no scroll to wait for.
      expect(carousel.scrollLeft).toBe(WIDTH)
      await expect.poll(() => carousel.index).toBe(1)

      await userEvent.keyboard('{End}')
      expect(carousel.scrollLeft).toBe(3 * WIDTH)
      await expect.poll(() => carousel.index).toBe(3)

      await userEvent.keyboard('{ArrowRight}')
      expect(carousel.index).toBe(3)

      await userEvent.keyboard('{ArrowLeft}')
      await expect.poll(() => carousel.index).toBe(2)

      await userEvent.keyboard('{Home}')
      await expect.poll(() => carousel.index).toBe(0)
    })

    test('ignores keys aimed at content and with modifiers', async () => {
      reduceMotion()
      const { carousel } = setup({ slide: (i) => `<div><input aria-label="Field ${i + 1}"></div>` })
      await mounted(carousel)
      const field = carousel.querySelector('input')!
      field.focus()
      await userEvent.keyboard('{ArrowRight}')
      await wait(50)
      expect(carousel.index).toBe(0)

      carousel.setAttribute('tabindex', '0')
      carousel.focus()
      await userEvent.keyboard('{Shift>}{ArrowRight}{/Shift}')
      await wait(50)
      expect(carousel.index).toBe(0)
    })

    test('loop wraps the arrows', async () => {
      const { carousel } = setup({ count: 3, attributes: 'loop' })
      await mounted(carousel)
      carousel.focus()
      await userEvent.keyboard('{ArrowLeft}')
      await expect.poll(() => carousel.index).toBe(2)
      await userEvent.keyboard('{ArrowRight}')
      await expect.poll(() => carousel.index).toBe(0)
    })
  })

  describe('right to left', () => {
    test('commands, markers and arrows follow the reading direction', async () => {
      reduceMotion()
      const { container, carousel } = setup({ attributes: 'dir="rtl"' })
      container.dir = 'rtl'
      await mounted(carousel)
      const next = page.getByRole('button', { name: 'Next slide' })
      await expect.element(page.getByRole('button', { name: 'Previous slide' })).toHaveAttribute('aria-disabled', 'true')

      await userEvent.click(next)
      await expect.poll(() => carousel.index).toBe(1)
      // Right-to-left scrolling runs from 0 to negative offsets.
      expect(carousel.scrollLeft).toBe(-WIDTH)
      expect(slideAt(carousel, 1).getBoundingClientRect().left).toBeCloseTo(carousel.getBoundingClientRect().left, 0)

      carousel.focus()
      await userEvent.keyboard('{ArrowLeft}')
      await expect.poll(() => carousel.index).toBe(2)
      await userEvent.keyboard('{ArrowRight}')
      await expect.poll(() => carousel.index).toBe(1)

      await userEvent.click(page.getByRole('button', { name: 'Show slide 4' }))
      await expect.poll(() => carousel.index).toBe(3)
      await expect.element(next).toHaveAttribute('aria-disabled', 'true')
      expect(carousel.matches(':state(at-end)')).toBe(true)
    })
  })

  describe('mouse drag', () => {
    test('a drag past half a slide snaps to the next one', async () => {
      const { carousel } = setup()
      await mounted(carousel)
      const changes: number[] = []
      carousel.addEventListener('slidechange', (event) => changes.push((event as CustomEvent<{ index: number }>).detail.index))

      // Real mouse input stays inside the carousel (a release outside the test frame is lost in Firefox).
      await drag(carousel, { at: { x: WIDTH - 20, y: 60 }, dx: -200, steps: 12, duration: 300, settle: 120 })
      await expect.poll(() => carousel.matches(':state(dragging)'), { timeout: 3000 }).toBe(false)
      await expect.poll(() => carousel.index).toBe(1)
      expect(carousel.scrollLeft).toBe(WIDTH)
      // Only the resting slide is reported, never the slides the drag passed.
      expect(changes).toEqual([1])
    })

    test('a short slow drag returns to its slide', async () => {
      const { carousel } = setup()
      await mounted(carousel)
      await drag(carousel, { at: { x: WIDTH - 20, y: 60 }, dx: -60, steps: 8, duration: 240, settle: 150 })
      await expect.poll(() => carousel.matches(':state(dragging)'), { timeout: 3000 }).toBe(false)
      expect(carousel.scrollLeft).toBe(0)
      expect(carousel.index).toBe(0)
    })

    test('a flick moves at least one slide the way it was thrown', async () => {
      const { carousel } = setup()
      await mounted(carousel)
      await drag(carousel, { at: { x: WIDTH - 20, y: 60 }, dx: -40, steps: 4, duration: 40 })
      await expect.poll(() => carousel.matches(':state(dragging)'), { timeout: 3000 }).toBe(false)
      expect(carousel.index).toBeGreaterThanOrEqual(1)
      expect(carousel.scrollLeft).toBe(carousel.index * WIDTH)
    })

    test('scroll-snap-stop: always holds a flick to the next slide', async () => {
      const { carousel } = setup({ slide: (i) => `<div style="scroll-snap-stop: always">Slide ${i + 1}</div>` })
      await mounted(carousel)
      await drag(carousel, { at: { x: WIDTH - 20, y: 60 }, dx: -120, steps: 4, duration: 40 })
      await expect.poll(() => carousel.matches(':state(dragging)'), { timeout: 3000 }).toBe(false)
      expect(carousel.index).toBe(1)
      expect(carousel.scrollLeft).toBe(WIDTH)
    })

    test('a press catches a scroll in flight, and the drag carries on from there', async () => {
      const { carousel } = setup({ count: 6 })
      await mounted(carousel)
      let pressedAt: number | undefined
      let released = false
      const held: number[] = []
      const controller = new AbortController()
      restores.push(() => controller.abort())
      const { signal } = controller
      addEventListener('pointerdown', () => (pressedAt ??= carousel.scrollLeft), { capture: true, signal })
      addEventListener('pointerup', () => (released = true), { capture: true, signal })
      carousel.addEventListener('scroll', () => pressedAt !== undefined && !released && held.push(carousel.scrollLeft), { signal })

      carousel.index = 5
      await expect.poll(() => carousel.scrollLeft).toBeGreaterThan(0)
      await drag(carousel, { at: { x: WIDTH - 20, y: 60 }, dx: -40, hold: 150, steps: 6, duration: 120, settle: 150 })
      await expect.poll(() => carousel.matches(':state(dragging)'), { timeout: 3000 }).toBe(false)
      // The press landed while the row was still on its way to the last slide.
      expect(pressedAt).toBeGreaterThan(0)
      expect(pressedAt).toBeLessThan(5 * WIDTH)
      // Held, the row didn't run on toward the last slide and never jumped back: it only followed
      // the mouse (40px). Chromium's compositor stops the scroll a frame or two after the press.
      held.forEach((left, i) => {
        expect(left).toBeGreaterThanOrEqual(Math.max(pressedAt! - 1, (held[i - 1] ?? 0) - 1))
        expect(left).toBeLessThanOrEqual(pressedAt! + 40 + 120)
      })
      await expect.poll(() => carousel.scrollLeft % WIDTH).toBe(0)
      // `index` names the slide it came to rest on, not the one the stopped scroll was heading to.
      await expect.poll(() => carousel.index).toBe(carousel.scrollLeft / WIDTH)
    })

    test('a release lands where the slide rests, even while a slide effect scales it', async () => {
      const sheet = new CSSStyleSheet()
      sheet.replaceSync('@keyframes shrink { 0%, 100% { scale: 0.88 } 50% { scale: 1 } }')
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
      restores.push(() => (document.adoptedStyleSheets = document.adoptedStyleSheets.filter((each) => each !== sheet)))
      const { carousel } = setup({ slide: (i) => `<div style="animation: shrink linear both; animation-timeline: view(inline)">Slide ${i + 1}</div>` })
      await mounted(carousel)
      let released = false
      const after: number[] = []
      const controller = new AbortController()
      restores.push(() => controller.abort())
      addEventListener('pointerup', () => (released = true), { capture: true, signal: controller.signal })
      carousel.addEventListener('scroll', () => released && after.push(carousel.scrollLeft), { signal: controller.signal })

      await drag(carousel, { at: { x: WIDTH - 20, y: 60 }, dx: -200, steps: 12, duration: 300, settle: 120 })
      await expect.poll(() => carousel.matches(':state(dragging)'), { timeout: 3000 }).toBe(false)
      expect(carousel.index).toBe(1)
      // The browser snaps to the painted box: a scale a hair under 1 can leave a fraction of a pixel.
      expect(Math.abs(carousel.scrollLeft - WIDTH)).toBeLessThan(0.5)
      // The glide never passes the resting point, so snapping back on doesn't pull it back.
      expect(Math.max(...after)).toBeLessThanOrEqual(WIDTH + 1)
    })

    test('under reduced motion a release still glides, on the gentler spring', async () => {
      reduceMotion()
      const { carousel } = setup()
      await mounted(carousel)
      let released = false
      const after: number[] = []
      const controller = new AbortController()
      restores.push(() => controller.abort())
      addEventListener('pointerup', () => (released = true), { capture: true, signal: controller.signal })
      carousel.addEventListener('scroll', () => released && after.push(carousel.scrollLeft), { signal: controller.signal })

      await drag(carousel, { at: { x: WIDTH - 20, y: 60 }, dx: -200, steps: 12, duration: 300, settle: 150 })
      await expect.poll(() => carousel.matches(':state(dragging)'), { timeout: 3000 }).toBe(false)
      expect(carousel.scrollLeft).toBe(WIDTH)
      // Several frames between where the mouse let go and the slide: a glide, not a jump.
      expect(after.filter((left) => left > 201 && left < WIDTH - 1).length).toBeGreaterThanOrEqual(2)
    })

    test('the click that ends a drag does not reach the slide', async () => {
      const { carousel } = setup({ slide: (i) => `<div><button type="button" style="inline-size: 100%; block-size: 100%">Buy ${i + 1}</button></div>` })
      await mounted(carousel)
      let clicks = 0
      carousel.addEventListener('click', () => clicks++)
      const button = carousel.querySelector('button')!
      await drag(button, { at: { x: WIDTH - 20, y: 60 }, dx: -220, steps: 12, duration: 240, settle: 100 })
      await expect.poll(() => carousel.matches(':state(dragging)'), { timeout: 3000 }).toBe(false)
      expect(clicks).toBe(0)
      expect(carousel.index).toBe(1)
    })
  })

  describe('autoplay', () => {
    test('advances on its own and wraps around at the end', async () => {
      const { carousel } = setup({ count: 3, toggle: true, attributes: 'autoplay="1s"' })
      await mounted(carousel)
      await parkPointer()
      await expect.poll(() => carousel.matches(':state(playing)')).toBe(true)
      expect(internalsOf.get(carousel)?.ariaLive).toBe('off')
      await expect.element(page.getByRole('button', { name: 'Autoplay' })).toHaveAttribute('aria-pressed', 'true')

      await expect.poll(() => carousel.index, { timeout: 4000 }).toBe(1)
      await expect.poll(() => carousel.index, { timeout: 4000 }).toBe(2)
      await expect.poll(() => carousel.index, { timeout: 4000 }).toBe(0)
    })

    test('the pause button stops and restarts it', async () => {
      const { carousel } = setup({ count: 3, toggle: true, attributes: 'autoplay="1s"' })
      await mounted(carousel)
      await parkPointer()
      const toggle = page.getByRole('button', { name: 'Autoplay' })

      await userEvent.click(toggle)
      await expect.element(toggle).toHaveAttribute('aria-pressed', 'false')
      expect(carousel.matches(':state(playing)')).toBe(false)
      expect(internalsOf.get(carousel)?.ariaLive).toBe('polite')
      await wait(1400)
      expect(carousel.index).toBe(0)

      await userEvent.click(toggle)
      await expect.element(toggle).toHaveAttribute('aria-pressed', 'true')
      await expect.poll(() => carousel.matches(':state(playing)')).toBe(true)
      await expect.poll(() => carousel.index, { timeout: 4000 }).toBe(1)
    })

    test('pauses while hovered, and on the arrows too', async () => {
      const { carousel } = setup({ count: 3, toggle: true, attributes: 'autoplay="1s"' })
      await mounted(carousel)
      await parkPointer()
      await userEvent.hover(carousel)
      await expect.poll(() => carousel.matches(':state(playing)')).toBe(false)
      await wait(1400)
      expect(carousel.index).toBe(0)

      await userEvent.hover(page.getByRole('button', { name: 'Next slide' }))
      expect(carousel.matches(':state(playing)')).toBe(false)

      await userEvent.hover(page.getByRole('button', { name: 'Autoplay' }))
      await expect.poll(() => carousel.matches(':state(playing)')).toBe(true)
      await expect.poll(() => carousel.index, { timeout: 4000 }).toBe(1)
    })

    test('keyboard focus inside stops it until the pause button starts it again (APG)', async () => {
      // Text fields: WebKit's Tab skips links and buttons, as Safari does by default.
      const { carousel } = setup({ count: 3, toggle: true, attributes: 'autoplay="1s"', slide: (i) => `<div><input aria-label="Note ${i + 1}"></div>` })
      await mounted(carousel)
      await parkPointer()
      const toggle = page.getByRole('button', { name: 'Autoplay' })
      await expect.element(toggle).toHaveAttribute('aria-pressed', 'true')
      toggle.element().focus()
      await userEvent.keyboard('{Tab}')
      if (!carousel.contains(document.activeElement)) await userEvent.keyboard('{Tab}')
      expect(carousel.contains(document.activeElement)).toBe(true)
      await expect.poll(() => carousel.matches(':state(playing)')).toBe(false)
      await expect.element(toggle).toHaveAttribute('aria-pressed', 'false')

      // Focus leaving doesn't start it again: it stays stopped, and says so.
      toggle.element().focus()
      await wait(1400)
      expect(carousel.index).toBe(0)
      expect(carousel.matches(':state(playing)')).toBe(false)
      await expect.element(toggle).toHaveAttribute('aria-pressed', 'false')

      await userEvent.keyboard('{Enter}')
      await expect.element(toggle).toHaveAttribute('aria-pressed', 'true')
      await expect.poll(() => carousel.matches(':state(playing)')).toBe(true)
    })

    test('pauses while the page is hidden', async () => {
      const { carousel } = setup({ count: 3, toggle: true, attributes: 'autoplay="1s"' })
      await mounted(carousel)
      await parkPointer()
      // An own property shadows Document.prototype's getter until it is deleted again.
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' })
      restores.push(() => {
        delete (document as { visibilityState?: unknown }).visibilityState
        document.dispatchEvent(new Event('visibilitychange'))
      })
      document.dispatchEvent(new Event('visibilitychange'))
      await expect.poll(() => carousel.matches(':state(playing)')).toBe(false)
      await wait(1400)
      expect(carousel.index).toBe(0)
    })

    test('stays off under reduced motion until the pause button starts it', async () => {
      reduceMotion()
      const { carousel } = setup({ count: 3, toggle: true, attributes: 'autoplay="1s"' })
      await mounted(carousel)
      await parkPointer()
      const toggle = page.getByRole('button', { name: 'Autoplay' })
      await expect.element(toggle).toHaveAttribute('aria-pressed', 'false')
      expect(carousel.matches(':state(playing)')).toBe(false)
      await wait(1400)
      expect(carousel.index).toBe(0)

      await userEvent.click(toggle)
      await userEvent.unhover(toggle)
      await expect.poll(() => carousel.matches(':state(playing)')).toBe(true)
    })

    test('an empty autoplay attribute means 6s; a bare number is milliseconds', async () => {
      const { carousel } = setup({ count: 3, toggle: true, attributes: 'autoplay' })
      await mounted(carousel)
      await parkPointer()
      await expect.poll(() => carousel.matches(':state(playing)')).toBe(true)
      carousel.autoplay = '1000'
      await expect.poll(() => carousel.index, { timeout: 4000 }).toBe(1)
      carousel.removeAttribute('autoplay')
      carousel.autoplay = ''
      await expect.poll(() => carousel.matches(':state(playing)')).toBe(false)
    })
  })

  describe('lifecycle', () => {
    test('keeps its slide across a move and restores it after a detach', async () => {
      reduceMotion()
      const { container, carousel } = setup()
      await mounted(carousel)
      carousel.index = 2
      await expect.poll(() => carousel.scrollLeft).toBe(2 * WIDTH)

      // Removed and inserted in the same task: the behavior survives.
      carousel.remove()
      container.append(carousel)
      await nextFrame()
      expect(carousel.index).toBe(2)
      expect(slideAt(carousel, 2).hasAttribute('data-active')).toBe(true)

      // A real detach unmounts; reattached, it comes back to the same slide.
      carousel.remove()
      await nextFrame()
      expect(slideAt(carousel, 2).hasAttribute('data-active')).toBe(false)
      container.append(carousel)
      await mounted(carousel)
      await expect.poll(() => carousel.scrollLeft).toBe(2 * WIDTH)
      expect(slideAt(carousel, 2).hasAttribute('data-active')).toBe(true)
    })

    test('releases the attributes it wrote when disconnected', async () => {
      const { container, carousel } = setup({ count: 2 })
      await mounted(carousel)
      const prev = container.querySelector<HTMLButtonElement>('[command="--prev"]')!
      await expect.element(prev).toHaveAttribute('aria-disabled', 'true')
      carousel.remove()
      await nextFrame()
      expect(prev.hasAttribute('aria-disabled')).toBe(false)
      expect(slideAt(carousel, 0).hasAttribute('role')).toBe(false)
      expect(carousel.hasAttribute('tabindex')).toBe(false)
    })
  })

  describe('native controls', () => {
    test('leaves invokers alone where the browser draws ::scroll-button', async () => {
      reduceMotion()
      const { carousel } = setup({ attributes: 'native-controls' })
      await mounted(carousel)
      const supported = CSS.supports('selector(::scroll-button(*))')
      const prev = page.getByRole('button', { name: 'Previous slide' })
      expect(carousel.matches(':state(controls)')).toBe(true)
      if (supported) {
        expect(prev.element().hasAttribute('aria-disabled')).toBe(false)
      } else {
        await expect.element(prev).toHaveAttribute('aria-disabled', 'true')
      }
      // Commands still work either way.
      await userEvent.click(page.getByRole('button', { name: 'Next slide' }))
      await expect.poll(() => carousel.index).toBe(1)
    })
  })

  describe('slide effects', () => {
    test('scrubs slide animations from scroll where timelines are missing', async () => {
      const sheet = new CSSStyleSheet()
      sheet.replaceSync(`
        @keyframes carousel-test-fade { from { opacity: 0.2 } to { opacity: 1 } }
        @keyframes carousel-test-spin { to { rotate: 1turn } }
        scroll-carousel:state(overflow) > * { animation: carousel-test-fade linear both; }
        scroll-carousel .spinner { display: inline-block; animation: carousel-test-spin 800ms linear infinite; }
        @supports (animation-timeline: view()) and (animation-range: entry) {
          scroll-carousel:state(overflow) > * { animation-timeline: view(inline); }
        }
      `)
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
      restores.push(() => (document.adoptedStyleSheets = document.adoptedStyleSheets.filter((item) => item !== sheet)))

      const { carousel } = setup({ slide: (i) => `<div>Slide ${i + 1} <span class="spinner">Loading</span></div>` })
      await mounted(carousel)
      const animation = slideAt(carousel, 0).getAnimations()[0]
      expect(animation).toBeDefined()
      // A time-based animation inside a slide keeps running either way.
      const spinner = slideAt(carousel, 0).querySelector('.spinner')!.getAnimations()[0]
      expect(spinner?.playState).toBe('running')
      if (CSS.supports('(animation-timeline: view()) and (animation-range: entry)')) {
        expect(animation?.timeline).not.toBe(document.timeline)
        return
      }
      // The fallback pauses the animation and holds it at the slide's view progress: a slide
      // that fills the carousel is halfway through (0.5 of its 1000 ms scrub range).
      expect(animation?.playState).toBe('paused')
      await expect.poll(() => Number(animation?.currentTime)).toBeCloseTo(500, -1)

      carousel.scrollTo({ left: WIDTH, behavior: 'instant' })
      await expect.poll(() => Number(animation?.currentTime), { timeout: 3000 }).toBeCloseTo(1000, -1)
      expect(spinner?.playState).toBe('running')
    })
  })
})
