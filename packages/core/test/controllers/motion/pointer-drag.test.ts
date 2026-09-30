import { afterEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import { COMMIT_VELOCITY, project, velocity, VELOCITY_WINDOW, type VelocitySample } from '../../../src/controllers/gesture'
import { usePointerDrag, type DragEndInfo, type DragInfo, type PointerDragOptions } from '../../../src/controllers/pointer-drag'
import { busyWait, cleanup, css, h, inScope, mouseReaches, NO_MOUSE, pointer } from './harness'

afterEach(cleanup)

// `userEvent.dragAndDrop` drives the real Playwright mouse: down, `steps` interpolated moves, up.
// Its timing is the browser's: moves arrive on frames (about 16 ms apart in Chromium, bursts
// elsewhere), and a loaded machine drops frames. Assertions on real input therefore never depend
// on how fast the moves came. Timing-sensitive results (the release velocity) are checked against
// the samples the page actually received, and exactly with synthetic sequences whose spacing is
// set by busy waits (`busyWait`, `pointer`).

/** Records what the drag saw from trusted pointer input: the press, every move sample, the release. */
function recordInput() {
  const down: VelocitySample[] = []
  const moves: { event: PointerEvent; samples: VelocitySample[] }[] = []
  const up: VelocitySample[] = []
  const sample = (event: PointerEvent) => ({ x: event.clientX, y: event.clientY, t: event.timeStamp })
  const controller = new AbortController()
  const options = { capture: true, signal: controller.signal }
  addEventListener('pointerdown', (event) => down.push(sample(event)), options)
  addEventListener(
    'pointermove',
    (event) => {
      const coalesced = typeof event.getCoalescedEvents === 'function' ? event.getCoalescedEvents() : []
      moves.push({ event, samples: (coalesced.length ? coalesced : [event]).map(sample) })
    },
    options,
  )
  addEventListener('pointerup', (event) => up.push(sample(event)), options)
  return { down, moves, up, stop: () => controller.abort() }
}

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
    const input = recordInput()

    await userEvent.dragAndDrop(el, el, { sourcePosition: { x: 250, y: 60 }, targetPosition: { x: 50, y: 60 }, steps: 20 })
    input.stop()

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
    // The release velocity covers the samples of the last 100 ms before the release: the press
    // and every move from the lock on. How many fall in that window depends on how fast the
    // browser delivered them, so it is compared with what arrived, not with a fixed value (a
    // loaded machine that delivers the last moves over 100 ms apart rightly reports a rest).
    const lock = input.moves.findIndex((move) => move.event === start?.event)
    expect(lock).toBeGreaterThanOrEqual(0)
    const samples = [...input.down, ...input.moves.slice(lock).flatMap((move) => move.samples)]
    const released = velocity(samples, input.up[0]?.t)
    expect(end?.velocity.x).toBeCloseTo(released.x, 6)
    expect(end?.velocity.x).toBeLessThanOrEqual(0)
    expect(end?.velocity.y).toBe(0)
    expect(end?.projection.x).toBeCloseTo(project((end?.velocity.x ?? 0) * 1000), 6)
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

  it('hands a flick on with its release velocity and projection', () => {
    const { el, log } = surface()
    // A synthetic sequence 8 ms apart: its timeStamps are set by the busy waits, not by frames.
    pointer(el, 'pointerdown', 250, 60)
    for (const x of [230, 210, 190, 170, 150]) {
      busyWait(8)
      pointer(el, 'pointermove', x, 60)
    }
    pointer(el, 'pointerup', 150, 60)

    expect(log.start).toHaveLength(1)
    expect(log.end).toHaveLength(1)
    const [end] = log.end
    expect(end?.canceled).toBe(false)
    expect(end?.dx).toBe(-100)
    // 100 px over at least 40 ms (35 allows for coarse event clocks), well under the 100 ms
    // window: a flick to the left.
    expect(end?.velocity.x).toBeLessThan(-COMMIT_VELOCITY)
    expect(end?.velocity.x).toBeGreaterThanOrEqual(-100 / 35)
    expect(end?.velocity.y).toBe(0)
    expect(end?.projection.x).toBeCloseTo(project((end?.velocity.x ?? 0) * 1000), 6)
  })

  it('reports no velocity when the pointer rested before the release', () => {
    const { el, log } = surface()
    pointer(el, 'pointerdown', 250, 60)
    for (const x of [230, 210, 190]) {
      busyWait(8)
      pointer(el, 'pointermove', x, 60)
    }
    busyWait(VELOCITY_WINDOW + 20)
    pointer(el, 'pointerup', 190, 60)

    expect(log.end).toHaveLength(1)
    expect(log.end[0]?.canceled).toBe(false)
    expect(log.end[0]?.velocity).toEqual({ x: 0, y: 0 })
    expect(log.end[0]?.projection).toEqual({ x: 0, y: 0 })
  })

  it('ends as canceled when the surface loses the pointer capture', () => {
    const { el, log } = surface({
      onStart: (info) => {
        log.start.push(info)
        el.dispatchEvent(new PointerEvent('lostpointercapture', { pointerId: 41, bubbles: true, composed: true }))
      },
    })
    pointer(el, 'pointerdown', 250, 60)
    pointer(el, 'pointermove', 230, 60)
    pointer(el, 'pointermove', 210, 60)
    pointer(el, 'pointerup', 210, 60)

    expect(log.start).toHaveLength(1)
    expect(log.end).toHaveLength(1)
    expect(log.end[0]?.canceled).toBe(true)
  })

  // #140: a touch is captured implicitly by the element under the finger. The drag moves the
  // capture to the surface at the lock, so that descendant loses it on the next move, and its
  // lostpointercapture bubbles to the surface. That is not the surface losing the drag.
  it('ignores a capture lost by a descendant', () => {
    const { button, log } = surface({
      onStart: (info) => {
        log.start.push(info)
        button.dispatchEvent(new PointerEvent('lostpointercapture', { pointerId: 41, bubbles: true, composed: true }))
      },
    })
    pointer(button, 'pointerdown', 250, 60)
    for (const x of [230, 210, 190]) pointer(button, 'pointermove', x, 60)
    pointer(button, 'pointerup', 190, 60)

    expect(log.start).toHaveLength(1)
    expect(log.move).toHaveLength(3)
    expect(log.end).toHaveLength(1)
    expect(log.end[0]?.canceled).toBe(false)
    expect(log.end[0]?.dx).toBe(-60)
  })

  it('ignores a capture lost inside its shadow tree', () => {
    const { el, log } = surface()
    const inner = h('span', {}, 'Handle')
    el.attachShadow({ mode: 'open' }).append(inner, h('slot'))
    const lose = () => inner.dispatchEvent(new PointerEvent('lostpointercapture', { pointerId: 41, bubbles: true, composed: true }))
    pointer(inner, 'pointerdown', 250, 60)
    pointer(inner, 'pointermove', 230, 60)
    lose()
    pointer(inner, 'pointermove', 210, 60)
    pointer(inner, 'pointerup', 210, 60)

    expect(log.end).toHaveLength(1)
    expect(log.end[0]?.canceled).toBe(false)
    expect(log.end[0]?.dx).toBe(-40)
  })

  it('keeps dragging when a descendant held the pointer capture, as a touch does', async ({ skip }) => {
    const { el, button, log } = surface()
    if (!(await mouseReaches(el))) return skip(NO_MOUSE)
    // A mouse has no implicit capture: take it on the pressed descendant, as touch input does.
    const captured: boolean[] = []
    button.addEventListener('pointerdown', (event) => {
      button.setPointerCapture(event.pointerId)
      captured.push(button.hasPointerCapture(event.pointerId))
    })
    const lost: EventTarget[] = []
    el.addEventListener('lostpointercapture', (event) => lost.push(event.composedPath()[0] ?? el))

    await userEvent.dragAndDrop(el, el, { sourcePosition: { x: 20, y: 20 }, targetPosition: { x: 220, y: 20 }, steps: 12 })

    expect(captured).toEqual([true])
    // The button lost the capture to the surface at the lock; the drag went on to the release.
    expect(lost[0]).toBe(button)
    expect(log.start).toHaveLength(1)
    expect(log.move.length).toBeGreaterThan(3)
    expect(log.end).toHaveLength(1)
    expect(log.end[0]?.canceled).toBe(false)
    expect(log.end[0]?.dx).toBeCloseTo(200, 0)
  })

  // #31: a mouse press doesn't stop a scroll that is still gliding (momentum, a smooth scroll,
  // snapping). Counting from the offset at the press would throw the row back on the first move.
  it('drags a scroller from where it is at the lock, not at the press', () => {
    css(`
      .scroller { width: 200px; height: 80px; overflow-x: auto; scrollbar-width: none; }
      .scroller > div { width: 800px; height: 80px; }
    `)
    const scroller = h('div', { class: 'scroller' }, h('div', {}, 'Wide content'))
    document.body.append(scroller)
    const starts: number[] = []
    inScope(() => usePointerDrag(scroller, { axis: 'x', scroll: scroller, onStart: () => starts.push(scroller.scrollLeft) }))

    pointer(scroller, 'pointerdown', 180, 40)
    // The glide carries on after the press.
    scroller.scrollLeft = 100
    pointer(scroller, 'pointermove', 170, 40)
    expect(starts).toEqual([100])
    // 1:1 from the grab point, on top of where the glide had got to.
    expect(scroller.scrollLeft).toBe(110)
    pointer(scroller, 'pointermove', 120, 40)
    expect(scroller.scrollLeft).toBe(160)
    pointer(scroller, 'pointerup', 120, 40)
    expect(scroller.scrollLeft).toBe(160)
  })

  it('stops listening when its scope is disposed', async ({ skip }) => {
    const { el, log, stop } = surface()
    if (!(await mouseReaches(el))) return skip(NO_MOUSE)
    stop()
    await userEvent.dragAndDrop(el, el, { sourcePosition: { x: 250, y: 60 }, targetPosition: { x: 50, y: 60 }, steps: 8 })
    expect(log.start).toHaveLength(0)
  })
})
