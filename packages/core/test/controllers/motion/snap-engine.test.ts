import { afterEach, describe, expect, it, vi } from 'vitest'
import { shallowRef } from 'vue'
import { useSnapEngine } from '../../../src/controllers/snap-engine'
import { cleanup, css, h, hide, inScope, stubMatchMedia } from './harness'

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
