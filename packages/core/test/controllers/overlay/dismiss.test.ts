import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { nextTick, ref } from '../../../src/reactivity'
import { useDismiss } from '../../../src/controllers/dismiss'
import { openLayers } from '../../../src/controllers/layers'
import type { DismissOptions } from '../../../src/controllers/dismiss'
import { cleanup, h, inScope } from './harness'

afterEach(cleanup)

const hasCloseWatcher = 'CloseWatcher' in globalThis

/** An open layer that closes itself when dismissed, like an element that honours the intent. */
function layer(name: string, log: string[], options: Partial<DismissOptions> = {}) {
  const el = h('div', { id: name, tabindex: '-1' }, h('button', {}, `Inside ${name}`))
  document.body.append(el)
  const open = ref(true)
  const { result } = inScope(() =>
    useDismiss(el, {
      enabled: open,
      onDismiss: (reason) => {
        log.push(`${name}:${reason}`)
        open.value = false
      },
      ...options,
    }),
  )
  return { el, open, ...result }
}

/** A pointer press on `target`, as the page sees it (the controller does not need trusted events). */
function pressOn(target: Element, init: PointerEventInit = {}) {
  target.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true, pointerType: 'mouse', ...init }))
}

/** Gives the test frame real focus, so keyboard input reaches this document. */
async function focusPage() {
  const start = h('button', {}, 'Start')
  document.body.prepend(start)
  await userEvent.click(start)
  return start
}

describe('useDismiss', () => {
  it('Escape dismisses only the topmost layer', { retry: 2 }, async () => {
    const log: string[] = []
    await focusPage()
    const a = layer('a', log)
    const b = layer('b', log)
    expect(b.isTopmost()).toBe(true)
    expect(a.isTopmost()).toBe(false)
    // Chrome and Firefox route Escape through close watchers; Safari through the keydown fallback.
    expect(openLayers.map((open) => open.watchesClose())).toEqual([hasCloseWatcher, hasCloseWatcher])

    await userEvent.keyboard('{Escape}')
    await expect.poll(() => log).toEqual(['b:escape'])
    await nextTick()
    expect(a.open.value).toBe(true)
    expect(a.isTopmost()).toBe(true)

    await userEvent.keyboard('{Escape}')
    await expect.poll(() => log).toEqual(['b:escape', 'a:escape'])
    expect(openLayers).toHaveLength(0)
  })

  it('uses the keydown fallback when close watchers are turned off, one layer per key', { retry: 2 }, async () => {
    const log: string[] = []
    await focusPage()
    layer('a', log, { closeWatcher: false })
    layer('b', log, { closeWatcher: false })
    const seen: boolean[] = []
    document.addEventListener('keydown', (event) => seen.push(event.defaultPrevented), { once: true })
    await userEvent.keyboard('{Escape}')
    await expect.poll(() => log).toEqual(['b:escape'])
    // Consumed, so native popovers below do not close on the same key either.
    expect(seen).toEqual([true])
  })

  it('skips layers that do not handle Escape', { retry: 2 }, async () => {
    const log: string[] = []
    await focusPage()
    layer('a', log)
    layer('b', log, { escape: false })
    await userEvent.keyboard('{Escape}')
    await expect.poll(() => log).toEqual(['a:escape'])
  })

  it.runIf(hasCloseWatcher)('keeps watching when the owner keeps the layer open', { retry: 2 }, async () => {
    const log: string[] = []
    await focusPage()
    const el = h('div')
    document.body.append(el)
    inScope(() => useDismiss(el, { onDismiss: (reason) => log.push(reason) }))
    await userEvent.keyboard('{Escape}')
    await expect.poll(() => log).toEqual(['escape'])
    await new Promise((resolve) => setTimeout(resolve, 20))
    await userEvent.keyboard('{Escape}')
    await expect.poll(() => log).toEqual(['escape', 'escape'])
  })

  it('a press outside dismisses only the topmost layer', async () => {
    const log: string[] = []
    const outside = h('button', {}, 'Outside')
    document.body.append(outside)
    const a = layer('a', log)
    layer('b', log)

    // Inside the lower layer is still outside the topmost one.
    pressOn(a.el.querySelector('button')!)
    expect(log).toEqual(['b:outside'])
    await nextTick()

    pressOn(outside)
    expect(log).toEqual(['b:outside', 'a:outside'])
  })

  it('presses inside the layer, on its invokers or on ignored nodes do not dismiss', async () => {
    const log: string[] = []
    const anchor = h('button', {}, 'Anchor')
    const invoker = h('button', { commandfor: 'b', command: '--toggle' }, 'Invoker')
    document.body.append(anchor, invoker)
    const b = layer('b', log, { ignore: [anchor] })
    pressOn(b.el.querySelector('button')!)
    pressOn(anchor)
    if ('commandForElement' in HTMLButtonElement.prototype) pressOn(invoker)
    expect(log).toEqual([])
  })

  it('a press inside a higher layer counts as inside the lower ones', () => {
    const log: string[] = []
    const a = layer('a', log, { outside: false })
    const b = layer('b', log)
    // `a` ignores outside presses, so `b` is the topmost layer that handles them.
    pressOn(b.el.querySelector('button')!)
    pressOn(a.el.querySelector('button')!)
    expect(log).toEqual(['b:outside'])
  })

  it('touch presses dismiss on lift, not when a scroll takes over', () => {
    const log: string[] = []
    layer('a', log)
    const touch = { bubbles: true, composed: true, pointerType: 'touch', pointerId: 7, isPrimary: true }
    pressOn(document.body, touch)
    document.body.dispatchEvent(new PointerEvent('pointercancel', touch))
    expect(log).toEqual([])
    pressOn(document.body, touch)
    expect(log).toEqual([])
    document.body.dispatchEvent(new PointerEvent('pointerup', touch))
    expect(log).toEqual(['a:outside'])
  })

  it('focus moving outside dismisses when focusOut is on', async () => {
    const log: string[] = []
    const outside = h('button', {}, 'Outside')
    document.body.append(outside)
    const a = layer('a', log, { focusOut: true, outside: false })
    const b = layer('b', log, { outside: false })
    a.el.querySelector('button')!.focus()
    // Into a layer above: still inside.
    b.el.querySelector('button')!.focus()
    expect(log).toEqual([])
    a.el.querySelector('button')!.focus()
    outside.focus()
    expect(log).toEqual(['a:focus'])
  })

  it('leaves the stack when disabled or disposed, and joins again when reopened', async () => {
    const log: string[] = []
    const a = layer('a', log)
    expect(openLayers.map((open) => open.el)).toEqual([a.el])
    a.open.value = false
    await nextTick()
    expect(openLayers).toHaveLength(0)
    a.open.value = true
    await nextTick()
    expect(openLayers.map((open) => open.el)).toEqual([a.el])
    cleanup()
    expect(openLayers).toHaveLength(0)
  })

  it("escape: 'focus-within' handles Escape on the element only, without joining the stack", { retry: 2 }, async () => {
    const log: string[] = []
    await focusPage()
    const row = layer('row', log, { escape: 'focus-within', closeWatcher: false })
    // Focus elsewhere: Escape isn't for the row.
    await userEvent.keyboard('{Escape}')
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(log).toEqual([])
    expect(openLayers.every((open) => !open.escape())).toBe(true)
    row.el.querySelector('button')!.focus()
    await userEvent.keyboard('{Escape}')
    await expect.poll(() => log).toEqual(['row:escape'])
  })

  it('leaves Escape and presses to a native popover opened above the topmost layer', { retry: 2 }, async () => {
    const log: string[] = []
    await focusPage()
    layer('a', log, { closeWatcher: false })
    const native = h('div', { popover: 'auto' }, h('button', {}, 'In the popover'))
    document.body.append(native)
    native.showPopover()
    const seen: boolean[] = []
    document.addEventListener('keydown', (event) => seen.push(event.defaultPrevented), { once: true })
    native.querySelector('button')!.focus()
    // A press inside it is not outside the layer below.
    pressOn(native.querySelector('button')!)
    expect(log).toEqual([])
    await userEvent.keyboard('{Escape}')
    await expect.poll(() => native.matches(':popover-open')).toBe(false)
    // The native close request wasn't canceled, and the layer below stayed open.
    expect(seen).toEqual([false])
    expect(log).toEqual([])
  })
})
