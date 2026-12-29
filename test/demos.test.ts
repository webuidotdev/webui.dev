import axe from 'axe-core'
import { afterAll, afterEach, describe, expect, test } from 'vite-plus/test'
import { page } from 'vite-plus/test/browser'
import { demos } from './demos.ts'
import { stage, until, wait } from './stage.ts'

const violations = async () => {
  const { violations } = await axe.run(document, {
    runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
    rules: { 'document-title': { enabled: false }, 'html-has-lang': { enabled: false } },
    resultTypes: ['violations'],
  })
  return violations.map(
    ({ id, nodes }) => `${id}: ${nodes.map(({ html, failureSummary }) => `${html} ${failureSummary}`).join(' ')}`,
  )
}
/** Transitions on their way. Scroll-driven and endless animations don't count. */
const moving = () =>
  document
    .getAnimations()
    .filter(
      ({ timeline, effect, playState }) =>
        timeline === document.timeline && effect?.getTiming().iterations !== Infinity && playState !== 'finished',
    )

/** What a person changes about text: twice the size, or more space for easier reading (WCAG 1.4.4 and 1.4.12). */
const reading = document.head.appendChild(document.createElement('style'))
const twice = 'html { font-size: 200% }'
const loose = `* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important }
  p { margin-block-end: 2em !important }`
/** Text that no longer fits its box and can't be scrolled to. A closed panel of tabs is as low as the open one. */
const cut = () =>
  [...document.querySelectorAll('main *:not(input, textarea, .visually-hidden, .reel.tabs, [hidden], [hidden] *)')]
    .filter((element) => {
      const { overflowX, overflowY } = getComputedStyle(element)
      return (
        element.checkVisibility() &&
        ((/hidden|clip/.test(overflowX) && element.scrollWidth > element.clientWidth + 1) ||
          (/hidden|clip/.test(overflowY) && element.scrollHeight > element.clientHeight + 1))
      )
    })
    .map((element) => element.outerHTML.slice(0, 90))

afterEach(() => reading.replaceChildren())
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
      // A browser may start the transition a frame later.
      await wait(50)
      await until(() => !moving().length)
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

  test.each([twice, loose])(`${name}: ${example} fits a phone with %s`, async (text) => {
    await page.viewport(390, 800)
    reading.textContent = text
    stage(html)
    document.body.style.margin = '1rem'
    await wait(50)
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(390)
    expect(cut()).toEqual([])
  })
})

test('examples show the short spelling, sortable and not data-sortable', () => {
  for (const { html } of demos) expect(html).not.toMatch(/\sdata-/)
})
