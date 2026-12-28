import { createRequire } from 'node:module'
import { chromium, type Page } from 'playwright'
import type axeCore from 'axe-core'
import { readDocs } from './docs.ts'

// Opens every page of the built site and says what a person or a search engine would complain about: Core
// Web Vitals, accessibility, errors in the console, files that are not there.
//
// The vitals are from a phone with a processor four times slower than this one and a slow 4G network. The
// limits are the ones Google calls good. INP needs real people and a real screen, so what stands for it
// here is the longest frame after the page has loaded: a press never waits longer than that for the script
// and the layout.
const limits = { LCP: 2500, CLS: 0.1, frame: 200 }
type Vitals = typeof limits

const port = (process.env.PORT ??= '4001')
await import('./serve.ts')
const watch = () => {
  const vitals = ((globalThis as unknown as { vitals: Vitals }).vitals = { LCP: 0, CLS: 0, frame: 0 })
  const see = (type: string, run: (entry: PerformanceEntry & Record<string, number>) => void) =>
    new PerformanceObserver((list) => list.getEntries().forEach((entry) => run(entry as never))).observe({
      type,
      buffered: true,
    } as PerformanceObserverInit)
  see('largest-contentful-paint', ({ startTime }) => (vitals.LCP = startTime))
  see('layout-shift', ({ value, hadRecentInput }) => (vitals.CLS += hadRecentInput ? 0 : value!))
  see('long-animation-frame', ({ startTime, duration }) => {
    if (document.readyState === 'complete' && startTime > vitals.LCP) vitals.frame = Math.max(vitals.frame, duration)
  })
}

/** Reads to the end, comes back, presses what the first example has, and looks for another page. */
async function use(page: Page) {
  await page.evaluate(async () => {
    for (let top = 0; top < document.documentElement.scrollHeight; top += 700) {
      scrollTo(0, top)
      await new Promise(requestAnimationFrame)
    }
    scrollTo(0, 0)
  })
  for (const button of (
    await page.locator('.play :is(button, input:not([type="file"]), summary, select):visible').all()
  ).slice(0, 4)) {
    await button.tap({ timeout: 500, force: true, noWaitAfter: true }).catch(() => {})
    // A person looks at what happened before the next press.
    await page.waitForTimeout(100)
    await page.keyboard.press('Escape')
    await page.waitForTimeout(100)
  }
  await page.locator('.top button').tap({ force: true })
  await page.locator('#all-pages input').focus()
  await page.keyboard.type('men', { delay: 100 })
  await page.waitForTimeout(100)
}

const axe = createRequire(import.meta.url).resolve('axe-core/axe.min.js')
/** What axe finds on the page, in both themes, on a wide screen where everything is there. */
async function violations(page: Page) {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.addScriptTag({ path: axe })
  const found: string[] = []
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    const { violations } = await page.evaluate(() =>
      (globalThis as unknown as { axe: typeof axeCore }).axe.run(document, { resultTypes: ['violations'] }),
    )
    for (const { id, nodes } of violations) found.push(`${colorScheme}, ${id}: ${nodes[0]!.html.slice(0, 100)}`)
  }
  return found
}

const measured = new Map<string, Vitals>()
const wrong = new Set<string>()
async function measure(pages: string[]) {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true })
  await context.addInitScript(watch)
  for (let address = pages.shift(); address !== undefined; address = pages.shift()) {
    const page = await context.newPage()
    const say = (words: string) => wrong.add(`/${address} ${words}`)
    page.on('pageerror', ({ message }) => say(message))
    page.on('console', (line) => /error|warning/.test(line.type()) && say(line.text()))
    page.on('response', (file) => file.status() >= 400 && say(`${file.status()} ${file.url()}`))
    const devtools = await context.newCDPSession(page)
    await devtools.send('Emulation.setCPUThrottlingRate', { rate: 4 })
    await devtools.send('Network.enable')
    const network = (latency: number, downloadThroughput: number) =>
      devtools.send('Network.emulateNetworkConditions', {
        offline: false,
        latency,
        downloadThroughput,
        uploadThroughput: downloadThroughput,
      })
    await network(150, 200_000)
    await page.goto(`http://localhost:${port}/${address}`)
    await page.evaluate(() => document.fonts.ready)
    await use(page)
    measured.set(address, await page.evaluate(() => (globalThis as unknown as { vitals: Vitals }).vitals))
    // The rest is not about speed.
    await devtools.send('Emulation.setCPUThrottlingRate', { rate: 1 })
    await network(0, -1)
    await page.reload()
    for (const violation of await violations(page)) say(violation)
    await page.close()
  }
  await browser.close()
}
const names = Object.keys(limits) as (keyof Vitals)[]
const slow = () => [...measured].filter(([, vitals]) => names.some((name) => vitals[name] > limits[name]))

const pages = readDocs().map(({ address }) => address)
await Promise.all([measure(pages), measure(pages), measure(pages)])
// Three browsers at once get into each other's way, so what was slow has another try on its own.
await measure(slow().map(([address]) => address))

for (const name of names) {
  const write = (vitals: Vitals) => vitals[name].toFixed(name === 'CLS' ? 3 : 0)
  const sorted = [...measured].toSorted(([, a], [, b]) => b[name] - a[name])
  const worst = sorted.slice(0, 3).map(([address, vitals]) => `${write(vitals)} on /${address}`)
  console.log(
    `${name}: ${write(sorted[measured.size >> 1]![1])} in the middle, ${worst.join(', ')}. The limit is ${limits[name]}`,
  )
}
for (const [address] of slow()) wrong.add(`/${address} is too slow or jumps`)
console.log(wrong.size ? [...wrong].join('\n') : `Nothing wrong on ${measured.size} pages`)
process.exit(wrong.size ? 1 : 0)
