import { expect, test } from 'vite-plus/test'
import { userEvent } from 'vite-plus/test/browser'
import { stage, until, wait } from '../../test/stage.ts'

test('steps after the current one look unfinished', () => {
  const $ = stage('<ol class="steps"><li>A</li><li aria-current="step">B</li><li id="c">C</li></ol>')
  expect(getComputedStyle($('#c')).color).not.toBe(getComputedStyle($('li')).color)
})

test('slashes between breadcrumbs are not read aloud', () => {
  const $ = stage('<ol class="crumbs"><li><a href="#a">A</a></li><li><a href="#b">B</a></li></ol>')
  expect(getComputedStyle($('li'), '::after').content).toBe('"/" / ""')
})

const lines = '<p>Text</p>'.repeat(60)

test('the skip link is seen when it has the focus and brings to the content', async () => {
  const $ = stage(`<a class="skip" href="#content">To the content</a><nav class="bar sticky" aria-label="Main">
    <a href="#x">Tickets</a></nav><main id="content" tabindex="-1">${lines}<button>Buy</button></main>`)
  expect($('.skip').getBoundingClientRect().bottom).toBeLessThan(0)
  $('.skip').focus()
  await until(() => $('.skip').getBoundingClientRect().top > 0)
  await userEvent.keyboard('{Enter}{Tab}')
  history.replaceState(null, '', location.pathname + location.search)
  expect(document.activeElement).toBe($('button'))
})

test('a sticky bar covers neither what has the focus nor what a link leads to', async () => {
  const $ = stage(`<nav class="bar sticky" aria-label="Main"><a href="#there">Prices</a></nav>
    <main>${lines}<h2 id="there">Prices</h2><button id="up">Up</button>${lines}<button id="last">Last</button></main>`)
  const bar = () => $('nav').getBoundingClientRect().bottom
  $('a').click()
  await until(() => scrollY > 0)
  history.replaceState(null, '', location.pathname + location.search)
  expect($('h2').getBoundingClientRect().top).toBeGreaterThanOrEqual(bar())

  $('#last').focus()
  await userEvent.keyboard('{Shift>}{Tab}{/Shift}')
  await wait(50)
  expect(document.activeElement).toBe($('#up'))
  expect($('#up').getBoundingClientRect().top).toBeGreaterThanOrEqual(bar())
})
