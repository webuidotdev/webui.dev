import { expect, test } from 'vite-plus/test'
import css from '../src/index.css?inline'
import { demos } from './demos.ts'
import { wait } from './stage.ts'

// A script comes after the first paint, on a slow network a second later. A person may be reading by
// then, so every row, tab and button has to be at its place already.
const script = new URL('../src/index.ts', import.meta.url).href

/** Where things are, and how high. A key that is written into an empty <kbd> only makes its button wider. */
const places = (page: Document) =>
  [...page.querySelectorAll('main *:not(script, style, template, template *)')]
    .filter((element) => element.checkVisibility({ visibilityProperty: true }))
    .map((element) => {
      const { y, height } = element.getBoundingClientRect()
      return { element, y, height }
    })

/** What comes in with the scroll moves because the page scrolls, not because of the script. */
const still = '* { animation: none !important }'

async function jumps({ name, html }: (typeof demos)[number]) {
  const frame = document.createElement('iframe')
  // Wherever the pointer was left by the test before, a card under it would rise by 2 px.
  frame.style.cssText = 'position: absolute; inline-size: 390px; block-size: 800px; border: 0; pointer-events: none'
  frame.srcdoc = `<!DOCTYPE html><html lang="en"><style>${css}${still}</style><body class="ui">${html}</body></html>`
  document.body.append(frame)
  await new Promise((done) => (frame.onload = done))
  const page = frame.contentDocument!
  await page.fonts.ready
  const before = places(page)
  await new Promise((done, fail) => {
    const late = Object.assign(page.createElement('script'), { type: 'module', src: script, onload: done })
    late.onerror = fail
    page.head.append(late)
  })
  await wait(150)
  const moved = before.flatMap(({ element, y, height }) => {
    const now = element.getBoundingClientRect()
    const far = Math.max(Math.abs(now.y - y), element.checkVisibility() ? Math.abs(now.height - height) : 0)
    return far > 1 ? [`${name}: ${Math.round(far)} px ${element.outerHTML.slice(0, 60)}`] : []
  })
  frame.remove()
  return moved
}

test('nothing jumps when the script arrives', async () => {
  document.body.replaceChildren()
  const moved: string[] = []
  // A few at a time: every page loads the whole library.
  for (let at = 0; at < demos.length; at += 6)
    moved.push(...(await Promise.all(demos.slice(at, at + 6).map(jumps))).flat())
  expect(moved).toEqual([])
}, 60_000)
