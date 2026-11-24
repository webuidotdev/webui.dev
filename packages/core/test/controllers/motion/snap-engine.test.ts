import { afterEach, describe, expect, it, vi } from 'vitest'
import { shallowRef } from '../../../src/reactivity'
import { useSnapEngine, type SnapChangeInfo, type SnapEngineOptions } from '../../../src/controllers/snap-engine'
import { cleanup, css, frame, h, hide, inScope, stubMatchMedia } from './harness'

afterEach(() => {
  vi.restoreAllMocks()
  cleanup()
})

/** A 200 px wide carousel of four 100% slides, snapping at their start. */
function carousel({ start = 0 }: { start?: number } = {}) {
  css(`
    .snap { display: flex; width: 200px; height: 80px; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; }
    .snap > div { flex: 0 0 100%; height: 80px; scroll-snap-align: start; }
  `)
  const scroller = h('div', { class: 'snap' }, ...[1, 2, 3, 4].map((n) => h('div', {}, `Slide ${n}`)))
  document.body.append(scroller)
  scroller.scrollLeft = start
  const targets = [...scroller.children]
  const changes: [number, number][] = []
  const { result, stop } = inScope(() =>
    useSnapEngine(scroller, { targets, axis: 'inline', onChange: (index, previous) => changes.push([index, previous]) }),
  )
  return { ...result, scroller, targets, changes, stop }
}

describe('useSnapEngine', () => {
  it('syncs the resting target on setup without reporting a change', () => {
    const { index, changes, positions, indexAt } = carousel({ start: 400 })
    expect(index.value).toBe(2)
    expect(changes).toEqual([])
    expect(positions()).toEqual([0, 200, 400, 600])
    expect(indexAt(290)).toBe(1)
    expect(indexAt(310)).toBe(2)
  })

  it('scrolls smoothly to a target and reports it once scrolling settles', async () => {
    const { scroller, index, changes, snapTo } = carousel()
    expect(snapTo(2)).toBe(2)
    await expect.poll(() => index.value, { timeout: 3000 }).toBe(2)
    expect(scroller.scrollLeft).toBe(400)
    expect(changes).toEqual([[2, 0]])
  })

  it('jumps and reports at once with `instant`, and clamps the index', () => {
    const { scroller, index, changes, snapTo } = carousel()
    expect(snapTo(9, { instant: true })).toBe(3)
    expect(scroller.scrollLeft).toBe(600)
    expect(index.value).toBe(3)
    expect(changes).toEqual([[3, 0]])
  })

  it('is always instant under reduced motion', () => {
    stubMatchMedia((query) => query.includes('reduce'))
    const { scroller, index, snapTo } = carousel()
    snapTo(1)
    expect(scroller.scrollLeft).toBe(200)
    expect(index.value).toBe(1)
  })

  it('follows a user scroll to the target native snapping rests on', async () => {
    const { scroller, index, changes } = carousel()
    // Mandatory snapping settles 390 on the third slide.
    scroller.scrollTo({ left: 390 })
    await expect.poll(() => index.value, { timeout: 3000 }).toBe(2)
    expect(scroller.scrollLeft).toBe(400)
    expect(changes).toEqual([[2, 0]])
  })

  it('finds the nearest target on scrollend where scrollsnapchange is missing', async () => {
    const restore = hide(HTMLElement.prototype, 'onscrollsnapchange')
    try {
      const { scroller, index } = carousel()
      scroller.scrollTo({ left: 610 })
      await expect.poll(() => index.value, { timeout: 3000 }).toBe(3)
      expect(scroller.scrollLeft).toBe(600)
    } finally {
      restore()
    }
  })

  it('re-snaps to the current target when the scroller resizes', async () => {
    const { scroller, index, snapTo } = carousel()
    snapTo(2, { instant: true })
    scroller.style.width = '300px'
    await expect.poll(() => scroller.scrollLeft, { timeout: 3000 }).toBe(600)
    expect(index.value).toBe(2)
  })

  it('tracks targets that change, and stops listening when disposed', async () => {
    const { scroller, targets, index, stop } = carousel()
    const list = shallowRef<Element[]>(targets.slice(0, 2))
    const { result } = inScope(() => useSnapEngine(scroller, { targets: list, axis: 'x' }))
    expect(result.positions()).toEqual([0, 200])
    list.value = targets
    expect(result.positions()).toHaveLength(4)
    stop()
    scroller.scrollTo({ left: 200 })
    await expect.poll(() => result.index.value, { timeout: 3000 }).toBe(1)
    // The disposed engine kept its last index.
    expect(index.value).toBe(0)
  })

  it('works on the block axis', async () => {
    css(`
      .column { height: 100px; overflow-y: auto; scroll-snap-type: y mandatory; scrollbar-width: none; }
      .column > div { height: 100px; scroll-snap-align: start; }
    `)
    const scroller = h('div', { class: 'column' }, h('div', {}, 'A'), h('div', {}, 'B'), h('div', {}, 'C'))
    document.body.append(scroller)
    const { result } = inScope(() => useSnapEngine(scroller, { targets: [...scroller.children] }))
    result.snapTo(1)
    await expect.poll(() => result.index.value, { timeout: 3000 }).toBe(1)
    expect(scroller.scrollTop).toBe(100)
  })
})

/** The same carousel, with engine options and the reasons of every change. */
function row(options: Partial<SnapEngineOptions> = {}) {
  css(`
    .snap { display: flex; width: 200px; height: 80px; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; }
    .snap > div { flex: 0 0 100%; height: 80px; scroll-snap-align: start; }
    .snap.free { scroll-snap-type: none; }
  `)
  const scroller = h('div', { class: 'snap' }, ...[1, 2, 3, 4].map((n) => h('div', {}, `Slide ${n}`)))
  document.body.append(scroller)
  const targets = [...scroller.children]
  const changes: [number, number, SnapChangeInfo][] = []
  const { result } = inScope(() =>
    useSnapEngine(scroller, { targets, axis: 'inline', onChange: (index, previous, info) => changes.push([index, previous, info]), ...options }),
  )
  return { ...result, scroller, targets, changes }
}

describe('useSnapEngine: what moved the scroller', () => {
  it('reports its own moves as `engine`', () => {
    const { changes, snapTo } = row()
    snapTo(2, { instant: true })
    expect(changes).toEqual([[2, 0, { reason: 'engine' }]])
  })

  it('reports a scroll that follows input as `user`', async () => {
    const { scroller, index, changes } = row()
    // A sideways wheel reached the scroller, then it scrolled.
    scroller.dispatchEvent(new WheelEvent('wheel', { deltaX: 120, bubbles: true }))
    scroller.scrollTo({ left: 200 })
    await expect.poll(() => index.value, { timeout: 3000 }).toBe(1)
    expect(changes).toEqual([[1, 0, { reason: 'user' }]])
  })

  it('reports a scroll nobody asked for as `layout`', async () => {
    const { scroller, index, changes } = row()
    scroller.scrollTo({ left: 400 })
    await expect.poll(() => index.value, { timeout: 3000 }).toBe(2)
    expect(changes).toEqual([[2, 0, { reason: 'layout' }]])
  })

  it('undoes a `layout` scroll with userOnly', async () => {
    const { scroller, index, changes, snapTo } = row({ userOnly: true })
    snapTo(1, { instant: true })
    changes.length = 0
    // The browser (or a script) moved it without any input: it goes back.
    scroller.scrollTo({ left: 600 })
    await expect.poll(() => scroller.scrollLeft, { timeout: 3000 }).toBe(200)
    await frame()
    expect(index.value).toBe(1)
    expect(changes).toEqual([])
    // A person's scroll still counts.
    scroller.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }))
    scroller.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'touch' }))
    scroller.scrollTo({ left: 400 })
    await expect.poll(() => index.value, { timeout: 3000 }).toBe(2)
    expect(changes).toEqual([[2, 1, { reason: 'user' }]])
  })

  it('marks its own smooth scroll', async () => {
    const { isOwnScroll, source, snapTo, index } = row()
    expect(isOwnScroll()).toBe(false)
    snapTo(3)
    expect(isOwnScroll()).toBe(true)
    expect(source()).toBe('engine')
    await expect.poll(() => index.value, { timeout: 3000 }).toBe(3)
    expect(isOwnScroll()).toBe(false)
    expect(source()).toBe(null)
  })

  it('reports the target a scroll is heading for (scrollsnapchanging)', () => {
    const pending: number[] = []
    const { scroller, targets } = row({ onPending: (index) => pending.push(index) })
    if (!('onscrollsnapchanging' in scroller)) return
    const event = new Event('scrollsnapchanging')
    Object.defineProperty(event, 'snapTargetInline', { value: targets[2] })
    Object.defineProperty(event, 'snapTargetBlock', { value: null })
    scroller.dispatchEvent(event)
    scroller.dispatchEvent(event)
    expect(pending).toEqual([2])
  })
})

describe('useSnapEngine: glides and layout positions', () => {
  it('glides with snapping off, past `scroll-snap-stop: always`', async () => {
    css(`.stop > div { scroll-snap-stop: always; }`)
    const calls: boolean[] = []
    let scroller!: HTMLElement
    const engine = row({
      setSnapping: (on) => {
        calls.push(on)
        scroller.classList.toggle('free', !on)
      },
    })
    scroller = engine.scroller
    scroller.classList.add('stop')
    expect(engine.snapTo(3, { velocity: 0.5 })).toBe(3)
    expect(calls).toEqual([false])
    expect(scroller.classList.contains('free')).toBe(true)
    await expect.poll(() => engine.index.value, { timeout: 3000 }).toBe(3)
    expect(scroller.scrollLeft).toBe(600)
    expect(calls).toEqual([false, true])
    expect(engine.changes).toEqual([[3, 0, { reason: 'engine' }]])
  })

  it('stops a glide when a person takes over', async () => {
    let scroller!: HTMLElement
    const engine = row({ setSnapping: (on) => scroller.classList.toggle('free', !on) })
    scroller = engine.scroller
    engine.snapTo(3, { glide: true })
    await frame()
    await frame()
    scroller.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    expect(scroller.classList.contains('free')).toBe(false)
    expect(engine.isOwnScroll()).toBe(false)
  })

  it('reads positions from layout, ignoring transforms, with `measure: layout`', () => {
    css(`.snap > div:nth-child(2) { transform: translateX(37px) scale(0.8); }`)
    const rendered = row()
    const layout = row({ measure: 'layout' })
    expect(layout.positions()).toEqual([0, 200, 400, 600])
    expect(rendered.positions()[1]).not.toBe(200)
  })

  it('handles right-to-left rows in layout mode', () => {
    css(`.rtl { direction: rtl; }`)
    const engine = row({ measure: 'layout' })
    engine.scroller.classList.add('rtl')
    expect(engine.positions()).toEqual([0, -200, -400, -600])
    engine.snapTo(2, { instant: true })
    expect(engine.scroller.scrollLeft).toBe(-400)
  })
})
