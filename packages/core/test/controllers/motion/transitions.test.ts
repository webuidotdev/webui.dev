import { afterEach, describe, expect, it, vi } from 'vitest'
import { morph, transition } from '../../../src/modules/transitions'
import { cleanup, css, h, stubMatchMedia } from './harness'

afterEach(() => {
  vi.restoreAllMocks()
  cleanup()
})

const documentTransitions = () => typeof document.startViewTransition === 'function'

/** Every rule adopted in the document right now, as text. */
const adoptedText = () => document.adoptedStyleSheets.flatMap((sheet) => [...sheet.cssRules].map((rule) => rule.cssText)).join('\n')

/**
 * Gives `scope` an element-scoped `startViewTransition` that the engine aborts the way Chromium
 * does ("prepaint layout check failed"): `ready` rejects with InvalidStateError, then the update runs.
 */
function abortingScope(scope: Element) {
  const start = vi.fn((argument: (() => unknown) | { update: () => unknown }) => {
    const update = typeof argument === 'function' ? argument : argument.update
    const ready = Promise.reject(new DOMException('Transition was aborted because of invalid state', 'InvalidStateError'))
    ready.catch(() => {})
    const updateCallbackDone = new Promise<void>((resolve, reject) => {
      setTimeout(() => {
        Promise.resolve(update()).then(() => resolve(), reject)
      }, 0)
    })
    return { ready, updateCallbackDone, finished: updateCallbackDone.then(() => {}), skipTransition: () => {}, types: new Set() }
  })
  Object.defineProperty(scope, 'startViewTransition', { value: start, configurable: true })
  return start
}

describe('transition options', () => {
  it('gives both morph elements a class with their name, `morph` by default', async () => {
    if (!documentTransitions()) return
    const from = h('button', {}, 'Open')
    const to = h('div', { hidden: true }, 'Panel')
    document.body.append(from, to)
    const classOf = (el: Element) => getComputedStyle(el).getPropertyValue('view-transition-class').trim()
    let during = ''
    const run = morph(from, to, () => {
      to.hidden = false
      during = classOf(from)
    })
    if (CSS.supports('view-transition-class', 'morph')) expect(classOf(from)).toBe('morph')
    await run.updateCallbackDone
    if (CSS.supports('view-transition-class', 'morph')) expect(classOf(to)).toBe('morph')
    expect(during).toBeDefined()
    await run.finished
    const custom = morph(from, to, () => {}, { className: 'stack-zoom' })
    if (CSS.supports('view-transition-class', 'morph')) expect(classOf(from)).toBe('stack-zoom')
    await custom.finished
    expect(document.adoptedStyleSheets).toHaveLength(0)
  })

  it('forwards custom properties from the scope to the document transition', async () => {
    if (!documentTransitions()) return
    css(`.tokens { --duration-x: 321ms; --shift-x: 12px; }`)
    const scope = h('div', { class: 'tokens' }, 'Scope')
    document.body.append(scope)
    let during = ''
    const run = transition(() => (during = adoptedText()), { scope, scoped: false, forward: ['--duration-x', '--shift-x', '--missing'] })
    await run.updateCallbackDone
    expect(during).toContain('::view-transition')
    expect(during).toContain('--duration-x: 321ms')
    expect(during).toContain('--shift-x: 12px')
    expect(during).not.toContain('--missing')
    await run.finished
    expect(adoptedText()).not.toContain('--duration-x')
  })

  it('keeps the page live while an interruptible transition plays', async () => {
    if (!documentTransitions()) return
    let during = ''
    const run = transition(() => (during = adoptedText()), { interruptible: true })
    await run.updateCallbackDone
    expect(during).toMatch(/::view-transition\s*\{\s*pointer-events: none/)
    await run.finished
    expect(document.adoptedStyleSheets).toHaveLength(0)
  })

  it('runs a document transition for a scope with `scoped: false`', async () => {
    if (!documentTransitions()) return
    const scope = h('div', {}, 'Scope')
    document.body.append(scope)
    const scoped = vi.fn()
    Object.defineProperty(scope, 'startViewTransition', { value: scoped, configurable: true })
    const start = vi.spyOn(document, 'startViewTransition')
    await transition(() => {}, { scope, scoped: false }).finished
    expect(scoped).not.toHaveBeenCalled()
    expect(start).toHaveBeenCalledTimes(1)
  })

  it('falls back to a document transition when the engine aborts a scoped one, and remembers it', async () => {
    if (!documentTransitions()) return
    const scope = h('div', {}, 'Scope')
    document.body.append(scope)
    const scoped = abortingScope(scope)
    const start = vi.spyOn(document, 'startViewTransition')
    const update = vi.fn()
    const run = transition(update, { scope, types: ['forward'] })
    await run.updateCallbackDone
    // The update ran once, inside the document transition that took over.
    expect(update).toHaveBeenCalledTimes(1)
    expect(scoped).toHaveBeenCalledTimes(1)
    expect(start).toHaveBeenCalledTimes(1)
    await run.ready.catch(() => {})
    await run.finished
    // The scope transitions document-wide from now on.
    await transition(update, { scope }).finished
    expect(scoped).toHaveBeenCalledTimes(1)
    expect(start).toHaveBeenCalledTimes(2)
    expect(update).toHaveBeenCalledTimes(2)
  })

  it('still updates instantly under reduced motion, whatever the options', async () => {
    stubMatchMedia((query) => query.includes('reduce'))
    const update = vi.fn()
    const run = transition(update, { interruptible: true, forward: ['--x'], scope: document.body })
    await run.finished
    expect(update).toHaveBeenCalledTimes(1)
    expect(document.adoptedStyleSheets).toHaveLength(0)
  })
})
