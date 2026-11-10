import { afterEach, describe, expect, it, vi } from 'vitest'
import { useViewTransition } from '../../../src/controllers/view-transition'
import { anchorCorner, morph, transition } from '../../../src/modules/transitions'
import { cleanup, h, hide, inScope, stubMatchMedia } from './harness'

const restores: (() => void)[] = []

afterEach(() => {
  for (const restore of restores.splice(0)) restore()
  vi.restoreAllMocks()
  cleanup()
})

/** Polyfill mode: an engine without view transitions. */
function withoutViewTransitions() {
  restores.push(hide(document, 'startViewTransition'), hide(Element.prototype, 'startViewTransition'))
}

const supportsTypes = () => typeof ViewTransition !== 'undefined' && 'types' in ViewTransition.prototype
const supportsScoped = () => 'startViewTransition' in Element.prototype

/** A list whose update moves its focused first item to the end with a plain insert, which blurs it. */
function list() {
  const first = h('button', {}, 'First')
  const ul = h('ul', {}, h('li', {}, first), h('li', {}, h('button', {}, 'Second')))
  document.body.append(ul)
  first.focus()
  const update = () => {
    const item = first.parentElement
    if (item) ul.append(item)
  }
  return { ul, first, update }
}

describe('useViewTransition', () => {
  it('updates instantly where view transitions are missing', async () => {
    withoutViewTransitions()
    const update = vi.fn()
    const { result } = inScope(() => useViewTransition())
    const run = result.run(update, { types: ['forward'] })
    await run.updateCallbackDone
    expect(update).toHaveBeenCalledTimes(1)
    await expect(run.ready).rejects.toMatchObject({ name: 'AbortError' })
    await run.finished
    expect(result.running.value).toBe(false)
  })

  it('restores focus the update dropped', async () => {
    withoutViewTransitions()
    const { first, update } = list()
    const { result } = inScope(() => useViewTransition())
    await result.run(update).updateCallbackDone
    expect(document.activeElement).toBe(first)
  })

  it('skips the animation under reduced motion', async () => {
    stubMatchMedia((query) => query.includes('reduce'))
    const start = vi.spyOn(document, 'startViewTransition')
    const update = vi.fn()
    const { result } = inScope(() => useViewTransition())
    await result.run(update).finished
    expect(update).toHaveBeenCalledTimes(1)
    expect(start).not.toHaveBeenCalled()
  })

  it('runs a document transition with types where supported', async () => {
    const scope = h('div', {}, 'Scope')
    document.body.append(scope)
    restores.push(hide(Element.prototype, 'startViewTransition'))
    const start = vi.spyOn(document, 'startViewTransition')
    const update = vi.fn()
    const { result } = inScope(() => useViewTransition())
    const run = result.run(update, { scope, types: ['forward'] })
    expect(result.running.value).toBe(true)
    await run.finished
    expect(update).toHaveBeenCalledTimes(1)
    expect(start).toHaveBeenCalledTimes(1)
    const [argument] = start.mock.calls[0] ?? []
    if (supportsTypes()) expect(argument).toMatchObject({ types: ['forward'] })
    else expect(typeof argument).toBe('function')
    expect(result.running.value).toBe(false)
  })

  it('prefers an element-scoped transition on `scope`', async () => {
    const scope = h('div', {}, 'Scope')
    document.body.append(scope)
    const update = vi.fn()
    const documentStart = vi.spyOn(document, 'startViewTransition')
    if (!supportsScoped()) {
      // This engine has no scoped transitions: the document transitions instead.
      await transition(update, { scope }).finished
      expect(documentStart).toHaveBeenCalledTimes(1)
      return
    }
    // explicit: element-scoped transitions are not in the DOM typings yet
    const scopedStart = vi.spyOn(scope as unknown as { startViewTransition: () => ViewTransition }, 'startViewTransition')
    await transition(update, { scope }).finished
    expect(scopedStart).toHaveBeenCalledTimes(1)
    expect(documentStart).not.toHaveBeenCalled()
    expect(update).toHaveBeenCalledTimes(1)
  })

  it('restores focus inside a real transition too', async () => {
    const { first, update } = list()
    await transition(update).finished
    expect(document.activeElement).toBe(first)
  })

  it('skips a running transition when its scope is disposed', async () => {
    const { result, stop } = inScope(() => useViewTransition())
    const run = result.run(() => {})
    stop()
    await run.finished
    await expect(run.ready).rejects.toMatchObject({ name: 'AbortError' })
  })

  it('reports an update that throws through updateCallbackDone', async () => {
    withoutViewTransitions()
    const run = transition(() => {
      throw new Error('boom')
    })
    await expect(run.updateCallbackDone).rejects.toThrow('boom')
  })
})

describe('morph', () => {
  const name = (el: Element) => getComputedStyle(el).viewTransitionName

  it('names `from` before the update and `to` after it, then cleans up', async () => {
    const from = h('button', {}, 'Share')
    const to = h('div', { hidden: true }, 'Share sheet')
    document.body.append(from, to)
    let during = ''
    const run = morph(from, to, () => {
      during = name(from)
      to.hidden = false
    })
    expect(name(from)).toMatch(/^ui-morph-\d+$/)
    await run.updateCallbackDone
    expect(during).toBe(name(to))
    expect(name(from)).toBe('none')
    await run.finished
    expect(name(to)).toBe('none')
    // Temporary ids are gone and the style attribute was never written.
    expect(from.hasAttribute('id')).toBe(false)
    expect(to.hasAttribute('id')).toBe(false)
    expect(from.hasAttribute('style')).toBe(false)
    expect(to.hasAttribute('style')).toBe(false)
    expect(document.adoptedStyleSheets).toHaveLength(0)
  })

  it('keeps existing ids and accepts a target that only exists after the update', async () => {
    const from = h('button', { id: 'open-photo' }, 'Photo')
    document.body.append(from)
    const run = morph(
      from,
      () => document.querySelector('#photo'),
      () => document.body.append(h('img', { id: 'photo', alt: 'Photo' })),
    )
    await run.updateCallbackDone
    const photo = document.querySelector('#photo')
    expect(photo).not.toBeNull()
    if (photo) expect(name(photo)).toMatch(/^ui-morph-\d+$/)
    await run.finished
    expect(from.id).toBe('open-photo')
    expect(photo?.id).toBe('photo')
    expect(document.adoptedStyleSheets).toHaveLength(0)
  })

  it('updates without naming anything under reduced motion', async () => {
    stubMatchMedia((query) => query.includes('reduce'))
    const from = h('button', {}, 'Share')
    const to = h('div', {}, 'Sheet')
    document.body.append(from, to)
    const update = vi.fn()
    const run = morph(from, to, update)
    expect(name(from)).toBe('none')
    await run.finished
    expect(update).toHaveBeenCalledTimes(1)
  })
})

describe('morph geometry and fallbacks', () => {
  const box = (left: number, top: number, width: number, height: number) => new DOMRect(left, top, width, height)

  it('pins to the corner the smaller box holds in the larger one, the same both ways', () => {
    const button = box(100, 100, 80, 32)
    expect(anchorCorner(button, box(100, 136, 240, 200))).toBe('left top')
    expect(anchorCorner(box(100, 136, 240, 200), button)).toBe('left top')
    // Flipped above and aligned to the end.
    expect(anchorCorner(button, box(-60, -110, 240, 200))).toBe('right bottom')
    // A sheet along the bottom edge: the button sits above its middle.
    expect(anchorCorner(box(150, 40, 80, 32), box(0, 400, 400, 300))).toBe('center top')
  })

  it('pins both snapshots while the transition runs, and removes the rule afterwards', async () => {
    if (typeof document.startViewTransition !== 'function') return
    const from = h('button', {}, 'Open')
    const to = h('div', { hidden: true }, 'Panel')
    document.body.append(from, to)
    let rules = ''
    const run = morph(from, to, () => {
      to.hidden = false
    })
    await run.updateCallbackDone
    rules = document.adoptedStyleSheets.flatMap((sheet) => [...sheet.cssRules].map((rule) => rule.cssText)).join(' ')
    await run.finished
    expect(rules).toMatch(/object-position: left top/)
    expect(document.adoptedStyleSheets).toHaveLength(0)
  })

  it('grows the target out of the source with Web Animations where view transitions are missing', async () => {
    withoutViewTransitions()
    const from = h('button', {}, 'Open')
    const to = h('div', { hidden: true }, 'Panel')
    document.body.append(from, to)
    const run = morph(from, to, () => {
      to.hidden = false
    })
    await run.updateCallbackDone
    expect(to.getAnimations()).toHaveLength(1)
    await run.ready
    run.skipTransition()
    await run.finished
    expect(to.getAnimations()).toHaveLength(0)
    expect(to.hasAttribute('style')).toBe(false)

    // Closing mirrors it: the button grows back out of the panel's box.
    const close = morph(to, from, () => {
      to.hidden = true
    })
    await close.updateCallbackDone
    await close.ready
    expect(from.getAnimations()).toHaveLength(1)
    close.skipTransition()
    await close.finished

    // A target that is gone after the update just updates.
    const gone = morph(from, () => null, () => {})
    await expect(gone.ready).rejects.toThrow()
  })
})
