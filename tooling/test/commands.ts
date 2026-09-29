/// <reference types="@vitest/browser-playwright" />
// Server-side browser commands for gesture tests. They run in Node next to Playwright and
// drive real input (trusted pointer, wheel and touch events), which synthetic events can't
// replace: pointer capture, native scrolling, scroll snap and momentum only react to real input.
// Register them in a Vitest browser config: `browser: { commands }`. Tests call them through
// the helpers in gestures.ts.
import type { BrowserCommand, BrowserCommandContext } from 'vitest/node'
import type { DragOptions, GestureInput, LongPressOptions, Point, SwipeOptions, WheelOptions } from './gesture-options.ts'

const wait = (ms: number) => (ms > 0 ? new Promise<void>((resolve) => setTimeout(resolve, ms)) : Promise.resolve())

function isChromium(ctx: BrowserCommandContext) {
  return ctx.project.config.browser.name === 'chromium'
}

/** Resolves the press point in main-frame pixels and the scale of the test iframe. */
async function locate(ctx: BrowserCommandContext, selector: string, at?: Point) {
  const locator = ctx.iframe.locator(selector)
  const box = await locator.boundingBox()
  if (!box) throw new Error(`The gesture target isn't rendered: ${selector}`)
  const width = await locator.evaluate((element) => element.getBoundingClientRect().width)
  const scale = width > 0 ? box.width / width : 1
  const point = at
    ? { x: box.x + at.x * scale, y: box.y + at.y * scale }
    : { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  return { point, scale }
}

async function travel(steps: number, duration: number, move: (progress: number) => Promise<unknown>) {
  const count = Math.max(1, Math.round(steps))
  for (let step = 1; step <= count; step++) {
    await move(step / count)
    await wait(duration / count)
  }
}

async function withTouch<T>(ctx: BrowserCommandContext, run: (touch: (type: 'touchStart' | 'touchMove' | 'touchEnd', x?: number, y?: number) => Promise<unknown>) => Promise<T>) {
  const session = await ctx.context.newCDPSession(ctx.page)
  try {
    await session.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 })
    return await run((type, x = 0, y = 0) =>
      session.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1, radiusX: 1, radiusY: 1, force: 1 }],
      }),
    )
  } finally {
    await session.send('Emulation.setTouchEmulationEnabled', { enabled: false }).catch(() => {})
    await session.detach().catch(() => {})
  }
}

/** Mouse press, move in steps, release. */
export const pointerDrag: BrowserCommand<[selector: string, options?: DragOptions]> = async (ctx, selector, options = {}) => {
  const { dx = 0, dy = 0, steps = 10, duration = 0, hold = 0, settle = 0, at } = options
  const { point, scale } = await locate(ctx, selector, at)
  const { mouse } = ctx.page
  await mouse.move(point.x, point.y)
  await mouse.down()
  await wait(hold)
  await travel(steps, duration, (progress) => mouse.move(point.x + dx * scale * progress, point.y + dy * scale * progress))
  await wait(settle)
  await mouse.up()
}

/** Touch swipe on Chromium (CDP touch input, so native touch scrolling runs); a mouse drag elsewhere. */
export const touchSwipe: BrowserCommand<[selector: string, options?: SwipeOptions], GestureInput> = async (ctx, selector, options = {}) => {
  if (!isChromium(ctx)) {
    await pointerDrag(ctx, selector, options)
    return 'mouse'
  }
  const { dx = 0, dy = 0, steps = 10, duration = 120, settle = 0, at } = options
  const { point, scale } = await locate(ctx, selector, at)
  return withTouch(ctx, async (touch) => {
    await touch('touchStart', point.x, point.y)
    await travel(steps, duration, (progress) => touch('touchMove', point.x + dx * scale * progress, point.y + dy * scale * progress))
    await wait(settle)
    await touch('touchEnd')
    return 'touch' as const
  })
}

/** Rests the pointer over the target and dispatches wheel events (trackpad or mouse wheel). */
export const pointerWheel: BrowserCommand<[selector: string, options?: WheelOptions]> = async (ctx, selector, options = {}) => {
  const { dx = 0, dy = 0, steps = 1, at } = options
  const { point } = await locate(ctx, selector, at)
  const count = Math.max(1, Math.round(steps))
  await ctx.page.mouse.move(point.x, point.y)
  for (let step = 0; step < count; step++) await ctx.page.mouse.wheel(dx / count, dy / count)
}

/** Press and hold without moving. `pointer: 'touch'` uses real touch input on Chromium. */
export const pointerLongPress: BrowserCommand<[selector: string, options?: LongPressOptions], GestureInput> = async (ctx, selector, options = {}) => {
  const { duration = 600, at, pointer = 'mouse' } = options
  const { point } = await locate(ctx, selector, at)
  if (pointer === 'touch' && isChromium(ctx)) {
    return withTouch(ctx, async (touch) => {
      await touch('touchStart', point.x, point.y)
      await wait(duration)
      await touch('touchEnd')
      return 'touch' as const
    })
  }
  await ctx.page.mouse.move(point.x, point.y)
  await ctx.page.mouse.down()
  await wait(duration)
  await ctx.page.mouse.up()
  return 'mouse'
}

export const commands = { pointerDrag, touchSwipe, pointerWheel, pointerLongPress }
