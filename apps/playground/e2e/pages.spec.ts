// Smoke tests for every element playground page, discovered like the pages themselves:
// the page loads without errors, the element gets defined, it keeps working without CSS and
// in polyfill mode, and axe finds no serious or critical violations.
import { createRequire } from 'node:module'
import { expect, test, type Page } from '@playwright/test'
import { discoverPages } from '../pages.ts'

const axeScript = createRequire(import.meta.url).resolve('axe-core/axe.min.js')
const pages = discoverPages(Boolean(process.env.UI_PLAYGROUND_TEMPLATE))

/** Collects page errors and console errors while the page is open. */
function watchErrors(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  return errors
}

async function open(page: Page, path: string) {
  await page.goto(path)
  await expect(page.locator('html[data-ready]')).toBeAttached()
}

test('the index links every element page', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: 'Playground' })).toBeVisible()
  await expect(page.locator('[data-elements] a')).toHaveCount(pages.length)
})

for (const { tag } of pages) {
  test.describe(`<${tag}>`, () => {
    for (const [variant, query] of [['default', ''], ['without CSS', '?bare'], ['in polyfill mode', '?polyfills'], ['right to left, dark', '?dir=rtl&scheme=dark']]) {
      test(`loads and defines the element (${variant})`, async ({ page }) => {
        const errors = watchErrors(page)
        await open(page, `/elements/${tag}/${query}`)

        expect(await page.evaluate((name) => customElements.get(name) !== undefined, tag)).toBe(true)
        expect(await page.locator(`${tag}:not(:defined)`).count()).toBe(0)
        expect(errors).toEqual([])
      })
    }

    test('has no serious or critical accessibility violations', async ({ page }) => {
      await open(page, `/elements/${tag}/`)
      // Lazy chunks (behaviors, dnd-kit) write roles and names when they arrive, and dnd-kit
      // writes them in an animation frame: scan after the chunks and two frames.
      await page.waitForLoadState('networkidle')
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
      await page.addScriptTag({ path: axeScript })

      const violations = await page.evaluate(async () => {
        // explicit: axe-core is injected as a global script, not imported
        const { axe } = window as unknown as { axe: { run: (context: Element | null, options: object) => Promise<{ violations: { id: string; impact: string | null; help: string; nodes: { target: unknown[] }[] }[] }> } }
        const results = await axe.run(document.querySelector('main'), { resultTypes: ['violations'] })
        return results.violations
          .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
          .map((violation) => `${violation.id} (${violation.impact}): ${violation.help}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`)
      })

      expect(violations).toEqual([])
    })
  })
}
