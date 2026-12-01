/// <reference types="@vitest/browser-playwright" />
// Server-side browser commands. They run in Node next to Playwright:
// - gestures drive real input (trusted pointer, wheel and touch events), which synthetic events
//   can't replace: pointer capture, native scrolling, scroll snap and momentum only react to
//   real input. Tests call them through gestures.ts.
// - `emulateMedia` sets user preferences (reduced motion, forced colors, contrast, color scheme)
//   that a page can't fake: CSS media queries and matchMedia() both follow it. See media.ts.
// - `screenshotPath` names a file in the ignored visual QA folder. See screenshots.ts.
// Register them in a Vitest browser config: `browser: { commands }` (tooling/test/config.ts does).
import { join, relative, resolve as resolvePath, sep } from 'node:path'
import type { BrowserCommand, BrowserCommandContext } from 'vitest/node'
import type { DragOptions, GestureInput, LongPressOptions, Point, SwipeOptions, WheelOptions } from './gesture-options.ts'
import { MEDIA_FEATURES, type MediaOptions } from './media-options.ts'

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

// Touch input without touch emulation: Input.dispatchTouchEvent delivers touch and pointer events
// (pointerType "touch") on its own. Turning emulation on and off would change the whole page's
// pointer media, and turning it off restores the machine's own, which on a CI runner without a
// mouse is (pointer: none) and (hover: none) for every later test.
async function withTouch<T>(ctx: BrowserCommandContext, run: (touch: (type: 'touchStart' | 'touchMove' | 'touchEnd', x?: number, y?: number) => Promise<unknown>) => Promise<T>) {
  const session = await ctx.context.newCDPSession(ctx.page)
  try {
    return await run((type, x = 0, y = 0) =>
      session.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1, radiusX: 1, radiusY: 1, force: 1 }],
      }),
    )
  } finally {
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

const MEDIA_VALUES: { [K in keyof MediaOptions]-?: readonly Exclude<MediaOptions[K], undefined>[] } = {
  reducedMotion: ['reduce', 'no-preference', null],
  forcedColors: ['active', 'none', null],
  contrast: ['more', 'no-preference', null],
  colorScheme: ['light', 'dark', null],
  media: ['screen', 'print', null],
}

/**
 * Emulates media features for the whole test page (every frame) through Playwright's
 * `page.emulateMedia()`. Keys left out keep their value; `null` turns one off.
 */
export const emulateMedia: BrowserCommand<[options: MediaOptions]> = async (ctx, options) => {
  const settings: MediaOptions = {} // explicit: filled key by key
  for (const [key, value] of Object.entries(options ?? {})) {
    const feature = MEDIA_FEATURES.find((name) => name === key)
    if (!feature) throw new Error(`emulateMedia: unknown media feature "${key}". Use ${MEDIA_FEATURES.join(', ')}.`)
    if (value === undefined) continue
    const allowed: readonly unknown[] = MEDIA_VALUES[feature] // explicit: widened so includes() takes any value
    if (!allowed.includes(value)) throw new Error(`emulateMedia: ${feature} can't be ${JSON.stringify(value)}. Use ${allowed.map((item) => JSON.stringify(item)).join(', ')}.`)
    Object.assign(settings, { [feature]: value })
  }
  await ctx.page.emulateMedia(settings)
}

/** The repository's ignored folder for ad-hoc visual QA screenshots (see screenshots.ts). */
export const screenshotDir = resolvePath(import.meta.dirname, '../visual/qa')

const FILE_NAME = /^[\w.-]+$/

/**
 * Absolute path for a QA screenshot: `tooling/visual/qa/<test file>/<name>-<engine>.png`, with
 * the test file relative to the repository. Only names inside that folder are handed out.
 */
export const screenshotPath: BrowserCommand<[name: string], string> = (ctx, name) => {
  if (!FILE_NAME.test(name)) throw new Error(`screenshotPath: "${name}" isn't a plain file name (letters, digits, ".", "_", "-").`)
  const repository = resolvePath(import.meta.dirname, '../..')
  const testFile = ctx.testPath ? relative(repository, ctx.testPath) : 'unknown'
  const path = join(screenshotDir, testFile, `${name}-${ctx.project.config.browser.name}.png`)
  if (!path.startsWith(screenshotDir + sep)) throw new Error(`screenshotPath: ${path} is outside ${screenshotDir}.`)
  return path
}

export const commands = { pointerDrag, touchSwipe, pointerWheel, pointerLongPress, emulateMedia, screenshotPath }
