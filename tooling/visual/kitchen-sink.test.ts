/// <reference types="vite/client" />
// The CSS kitchen sink as the page renders it (the built bundle, the themes, the page chrome),
// one screenshot per section and color scheme. The page's own script only drives its toolbar;
// the scheme is pinned here with the same meta tag it writes.
import { beforeAll, describe, expect, test } from 'vitest'
import { page } from 'vitest/browser'
import indexCss from '../../packages/css/dist/index.css?raw'
import defaultTheme from '../../packages/css/dist/themes/default.css?raw'
import flatTheme from '../../packages/css/dist/themes/flat.css?raw'
import depthTheme from '../../packages/css/dist/themes/depth.css?raw'
import monoTheme from '../../packages/css/dist/themes/mono.css?raw'
import kitchenSink from '../../packages/css/test/kitchen-sink.html?raw'

const source = new DOMParser().parseFromString(kitchenSink, 'text/html')
// Each section is named after its heading id: `buttons-heading` → `buttons`.
const sections = [...source.querySelectorAll('main > section.sink-section')].map((section) => (section.getAttribute('aria-labelledby') ?? '').replace(/-heading$/, ''))

function addStyle(css: string) {
  const style = document.createElement('style')
  style.textContent = css
  document.head.append(style)
}

const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))

// `<meta name="color-scheme">` pins the page scheme, as in the kitchen sink's toolbar.
const scheme = document.createElement('meta')
scheme.name = 'color-scheme'

beforeAll(async () => {
  // The page's order: the bundle, then flat, depth and mono before default. <style> elements, not
  // adopted sheets, so @property rules register document-wide.
  for (const css of [indexCss, flatTheme, depthTheme, monoTheme, defaultTheme]) addStyle(css)
  for (const style of source.head.querySelectorAll('style')) addStyle(style.textContent ?? '')
  // A settled page: nothing mid-transition, no looping animation, no caret.
  addStyle('*, *::before, *::after { transition: none !important; animation: none !important; caret-color: transparent !important; }')
  document.head.append(scheme)
  for (const node of source.body.children) {
    if (node.localName !== 'script') document.body.append(document.importNode(node, true))
  }
  // What the page script does besides the toolbar.
  for (const box of document.querySelectorAll<HTMLInputElement>('[data-indeterminate]')) box.indeterminate = true
  // A sticky bar would cover the sections as they scroll into view for their screenshots.
  document.querySelector('.navbar')?.removeAttribute('data-sticky')
  await document.fonts.ready
})

describe.each(['light', 'dark'])('%s', (name) => {
  beforeAll(async () => {
    scheme.content = name
    await frame()
    await frame()
  })

  test('navbar', async () => {
    await expect.element(page.elementLocator(document.querySelector('.navbar')!)).toMatchScreenshot(`navbar-${name}`)
  })

  test.each(sections)('%s', async (section) => {
    const element = document.getElementById(`${section}-heading`)!.closest('section')!
    await expect.element(page.elementLocator(element)).toMatchScreenshot(`${section}-${name}`)
  })
})
