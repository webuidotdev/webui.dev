import { expect, test } from 'vite-plus/test'
import { userEvent } from 'vite-plus/test/browser'
import { next, stage, until, wait } from '../../test/stage.ts'
import type { SwipeTabs } from './tabs.ts'

const tabs = () =>
  stage(`<swipe-tabs><div aria-label="T"><button>A</button><button>B</button><button>C</button></div>
    <p>One</p><p>Two</p><p><a id="deep" href="#x">Three</a></p></swipe-tabs>`)
const open = () =>
  [...document.querySelectorAll('p')].filter((panel) => !panel.hidden).map((panel) => panel.textContent)

test('a press opens a panel and says which', async () => {
  const $ = tabs()
  const change = next('tabchange')
  await userEvent.click($('button:nth-child(2)'))
  expect((await change).detail).toEqual({ index: 1 })
  expect(open()).toEqual(['Two'])
  expect($('swipe-tabs').getAttribute('selected')).toBe('1')
})

test('arrows move between tabs', async () => {
  const $ = tabs()
  // A polyfilled focusgroup starts with the next frame.
  await wait(50)
  $('button').focus()
  await userEvent.keyboard('{ArrowRight}')
  await until(() => open()[0] === 'Two')
})

test('the attribute and the property are one', () => {
  const $ = tabs()
  $<SwipeTabs>('swipe-tabs').selected = 2
  expect(open()).toEqual(['Three'])
  $('swipe-tabs').setAttribute('selected', '0')
  expect(open()).toEqual(['One'])
})

test('a link to something inside opens its tab', async () => {
  tabs()
  location.hash = 'deep'
  await until(() => open()[0] === 'Three')
  location.hash = ''
})

test('find in page opens a closed panel', () => {
  const $ = tabs()
  expect($('p:last-child').getAttribute('hidden')).toBe('until-found')
  $('p:last-child').dispatchEvent(new Event('beforematch'))
  expect(open()).toEqual(['Three'])
})

test('a swipe on the panel changes the tab', async () => {
  const $ = tabs()
  await wait(50)
  const track = $('swipe-tabs').shadowRoot!.querySelector('[part="panels"]')!
  const change = next('tabchange')
  track.scrollTo({ left: track.scrollWidth, behavior: 'smooth' })
  await until(() => open()[0] === 'Two')
  expect((await change).detail).toEqual({ index: 2 })
  expect(open()).toEqual(['Three'])
})

test('the open panel sets the height', async () => {
  const $ = stage(`<swipe-tabs><div aria-label="T"><button>A</button><button>B</button></div>
    <p style="block-size: 40px">One</p><p style="block-size: 400px">Two</p></swipe-tabs>`)
  await wait(50)
  expect($('swipe-tabs').offsetHeight).toBeLessThan(200)
  await userEvent.click($('button:nth-child(2)'))
  expect($('swipe-tabs').offsetHeight).toBeGreaterThan(400)
})

test('tabs come and go, and the open one stays open', async () => {
  const $ = tabs()
  $<SwipeTabs>('swipe-tabs').selected = 1
  await wait(20)
  $('swipe-tabs > div').prepend(Object.assign(document.createElement('button'), { textContent: 'New' }))
  $('swipe-tabs > div').after(Object.assign(document.createElement('p'), { textContent: 'Zero' }))
  await until(() => $('button').role === 'tab')
  await wait(500)
  expect(open()).toEqual(['Two'])
  expect($<SwipeTabs>('swipe-tabs').selected).toBe(2)
  await userEvent.click($('button'))
  expect(open()).toEqual(['Zero'])

  // The open one goes, its neighbor takes its place.
  $('button').remove()
  $('swipe-tabs p').remove()
  await until(() => open()[0] === 'One')

  // A new one that the app opens at once.
  $<SwipeTabs>('swipe-tabs').selected = 1
  $('swipe-tabs > div').prepend(document.createElement('button'))
  $('swipe-tabs > div').after(Object.assign(document.createElement('p'), { textContent: 'New' }))
  await until(() => $('button').role === 'tab')
  expect(open()).toEqual(['One'])
  // It stays so when the panels have come to rest.
  await wait(500)
  expect(open()).toEqual(['One'])
})

test('an empty one waits for its tabs', async () => {
  const $ = stage('<swipe-tabs selected="1"></swipe-tabs>')
  await wait(20)
  $('swipe-tabs').innerHTML = '<div aria-label="T"><button>A</button><button>B</button></div><p>One</p><p>Two</p>'
  await until(() => open()[0] === 'Two' && open().length === 1)
})

test('a tab says which panel it opens, and only panels are on the way of Tab', async () => {
  const $ = tabs()
  expect($('button').ariaControlsElements).toEqual([$('p')])
  $('button').focus()
  await userEvent.keyboard('{Tab}')
  expect(document.activeElement).toBe($('p'))
})
