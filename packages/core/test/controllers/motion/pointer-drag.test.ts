import { afterEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import { usePointerDrag, type DragEndInfo, type DragInfo, type PointerDragOptions } from '../../../src/controllers/pointer-drag'
import { cleanup, css, h, inScope, mouseReaches, NO_MOUSE } from './harness'

afterEach(cleanup)

// `userEvent.dragAndDrop` drives the real Playwright mouse: down, `steps` interpolated moves, up.

function surface(options: PointerDragOptions = {}) {
  css(`
    .surface { position: absolute; inset-block-start: 0; inset-inline-start: 0; width: 300px; height: 120px; touch-action: none; user-select: none; }
    .surface button { position: absolute; inset-block-start: 8px; inset-inline-start: 8px; }
  `)
  const button = h('button', {}, 'Inside')
  const el = h('div', { class: 'surface' }, button)
  document.body.append(el)
  const log = { start: [] as DragInfo[], move: [] as DragInfo[], end: [] as DragEndInfo[] }
  const { result, stop } = inScope(() =>
    usePointerDrag(el, {
      axis: 'x',
      onStart: (info) => log.start.push(info),
      onMove: (info) => log.move.push(info),
      onEnd: (info) => log.end.push(info),
      ...options,
    }),
  )
  return { ...result, el, button, log, stop }
}

describe('usePointerDrag', () => {
  it('starts after the direction lock, follows the pointer 1:1 and reports the release', async ({ skip }) => {
    const { el, log, dragging } = surface()
    if (!(await mouseReaches(el))) return skip(NO_MOUSE)
    const states: boolean[] = []
    log.start.length = 0
    const clicks = vi.fn()
    document.addEventListener('click', clicks)
    el.addEventListener('pointermove', () => states.push(dragging.value))

    await userEvent.dragAndDrop(el, el, { sourcePosition: { x: 250, y: 60 }, targetPosition: { x: 50, y: 60 }, steps: 20 })

    expect(log.start).toHaveLength(1)
    const [start] = log.start
    expect(start?.axis).toBe('x')
    expect(Math.hypot(start?.dx ?? 0, start?.dy ?? 0)).toBeGreaterThanOrEqual(10)
    expect(log.move.length).toBeGreaterThan(5)
    // dx grows monotonically toward the left: 1:1 from the grab point.
    const dxs = log.move.map((info) => info.dx)
    expect(dxs.every((dx, i) => i === 0 || dx <= (dxs[i - 1] ?? 0))).toBe(true)
    expect(log.end).toHaveLength(1)
    const [end] = log.end
    expect(end?.dx).toBeCloseTo(-200, 0)
    expect(end?.dy).toBeCloseTo(0, 0)
    expect(end?.canceled).toBe(false)
    expect(end?.velocity.x).toBeLessThan(0)
    expect(end?.projection.x).toBeLessThan(0)
    expect(states).toContain(true)
    expect(dragging.value).toBe(false)
    // The click that follows a drag doesn't reach the page.
    expect(clicks).not.toHaveBeenCalled()
    document.removeEventListener('click', clicks)
  })

  it('lets taps through as clicks', async ({ skip }) => {
    const { el, button, log } = surface()
    if (!(await mouseReaches(el))) return skip(NO_MOUSE)
    const clicks = vi.fn()
    button.addEventListener('click', clicks)
    await userEvent.click(button)
    expect(log.start).toHaveLength(0)
    expect(log.end).toHaveLength(0)
    expect(clicks).toHaveBeenCalledTimes(1)
  })

  it('leaves gestures along the other axis alone', async ({ skip }) => {
    const { el, log, dragging } = surface()
    if (!(await mouseReaches(el))) return skip(NO_MOUSE)
    await userEvent.dragAndDrop(el, el, { sourcePosition: { x: 150, y: 10 }, targetPosition: { x: 153, y: 110 }, steps: 10 })
    expect(log.start).toHaveLength(0)
    expect(log.end).toHaveLength(0)
    expect(dragging.value).toBe(false)
  })

  it('ignores other pointers while a drag is active', async ({ skip }) => {
    const foreign: number[] = []
    const { el, log } = surface({
      onStart: (info) => {
        log.start.push(info)
        // A second finger lands far away: neither a new drag nor a jump.
        const target = info.event.target ?? el
        target.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 77, isPrimary: false, bubbles: true, clientX: 5, clientY: 5 }))
        window.dispatchEvent(new PointerEvent('pointermove', { pointerId: 77, bubbles: true, clientX: 5, clientY: 5 }))
      },
      onMove: (info) => {
        log.move.push(info)
        if (info.x === 5) foreign.push(info.x)
      },
    })
    if (!(await mouseReaches(el))) return skip(NO_MOUSE)
    await userEvent.dragAndDrop(el, el, { sourcePosition: { x: 250, y: 60 }, targetPosition: { x: 100, y: 60 }, steps: 12 })
    expect(log.start).toHaveLength(1)
    expect(foreign).toEqual([])
    expect(log.end[0]?.dx).toBeCloseTo(-150, 0)
  })

  it('reports a canceled end when cancel() runs mid-drag', async ({ skip }) => {
    let moves = 0
    const { el, log, cancel } = surface({
      onMove: () => {
        moves += 1
        if (moves === 3) cancel()
      },
    })
    if (!(await mouseReaches(el))) return skip(NO_MOUSE)
    await userEvent.dragAndDrop(el, el, { sourcePosition: { x: 250, y: 60 }, targetPosition: { x: 50, y: 60 }, steps: 12 })
    expect(moves).toBe(3)
    expect(log.end).toHaveLength(1)
    expect(log.end[0]?.canceled).toBe(true)
    expect(log.end[0]?.velocity).toEqual({ x: 0, y: 0 })
  })

  it('drags a scroller 1:1 with the mouse', async ({ skip }) => {
    css(`
      .scroller { width: 200px; height: 80px; overflow-x: auto; scrollbar-width: none; user-select: none; }
      .scroller > div { width: 800px; height: 80px; }
    `)
    const scroller = h('div', { class: 'scroller' }, h('div', {}, 'Wide content'))
    document.body.append(scroller)
    const ends: DragEndInfo[] = []
    inScope(() => usePointerDrag(scroller, { axis: 'x', scroll: scroller, onEnd: (info) => ends.push(info) }))
    if (!(await mouseReaches(scroller))) return skip(NO_MOUSE)
    await userEvent.dragAndDrop(scroller, scroller, { sourcePosition: { x: 180, y: 40 }, targetPosition: { x: 20, y: 40 }, steps: 16 })
    expect(ends).toHaveLength(1)
    expect(scroller.scrollLeft).toBeGreaterThan(150)
    expect(scroller.scrollLeft).toBeLessThanOrEqual(165)
  })

  it('stops listening when its scope is disposed', async ({ skip }) => {
    const { el, log, stop } = surface()
    if (!(await mouseReaches(el))) return skip(NO_MOUSE)
    stop()
    await userEvent.dragAndDrop(el, el, { sourcePosition: { x: 250, y: 60 }, targetPosition: { x: 50, y: 60 }, steps: 8 })
    expect(log.start).toHaveLength(0)
  })
})
