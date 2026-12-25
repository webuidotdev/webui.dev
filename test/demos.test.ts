import axe from 'axe-core'
import { afterAll, describe, expect, test } from 'vite-plus/test'
import { page } from 'vite-plus/test/browser'
import { demos } from './demos.ts'
import { stage, until, wait } from './stage.ts'

const violations = async () => {
  const { violations } = await axe.run(document, {
    runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
    rules: { 'document-title': { enabled: false }, 'html-has-lang': { enabled: false } },
    resultTypes: ['violations'],
  })
  return violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ html, failureSummary }) => `${html} ${failureSummary}`).join(' ')}`)
}
/** Resolves when transitions are over. Scroll-driven and endless animations don't count. */
const still = () =>
  Promise.allSettled(
    document
      .getAnimations()
      .filter(({ timeline, effect }) => timeline === document.timeline && effect?.getTiming().iterations !== Infinity)
      .map((animation) => animation.finished),
  )

afterAll(() => page.viewport(414, 896))

describe.each(demos)('$name', ({ name, example, html }) => {
  test.each(['light', 'dark'])(`${name}: ${example} has no accessibility violations, %s`, async (scheme) => {
    stage(html)
    document.body.className = `ui ${scheme}`
    await wait(50)
    expect(await violations()).toEqual([])

    // Again with each layer open.
    for (const button of document.querySelectorAll<HTMLButtonElement>(
      '[command="show-modal"], [command$="-popover"]',
    )) {
      const layer = document.getElementById(button.getAttribute('commandfor')!)!
      if (layer.contains(button)) continue
      button.click()
      await until(() => layer.matches(':popover-open, [open]'))
      await still()
      expect(await violations()).toEqual([])
      if (layer instanceof HTMLDialogElement) layer.close()
      else layer.hidePopover()
    }
    document.body.className = 'ui'
  })

  test.each(['ltr', 'rtl'])(`${name}: ${example} fits 320 px, %s`, async (dir) => {
    await page.viewport(320, 700)
    document.documentElement.dir = dir
    stage(html)
    document.body.style.margin = '1rem'
    await wait(50)
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(320)
  })
})

test('no example uses a data attribute, so none belongs to the library', () => {
  for (const { html } of demos) expect(html).not.toMatch(/\sdata-/)
})
