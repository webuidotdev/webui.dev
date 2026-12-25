import { expect, test } from 'vite-plus/test'
import { page } from 'vite-plus/test/browser'
import { stage } from '../../test/stage.ts'

test('a closed layer stays closed with a layout class on it', () => {
  const $ = stage('<div popover class="card stack">A</div><dialog class="row">B</dialog><p hidden class="row">C</p>')
  expect($('[popover]').checkVisibility()).toBe(false)
  expect($('dialog').checkVisibility()).toBe(false)
  expect($('p').checkVisibility()).toBe(false)
})

test('a word that is wider than the screen breaks, and a button beside it stays whole', async () => {
  await page.viewport(320, 700)
  const word = 'Rechtsschutzversicherungsgesellschaften'
  const $ =
    stage(`<main class="stack"><div class="card stack"><h2>${word}</h2><p>${word}</p><button>${word}</button></div>
    <ul class="list"><li><span class="grow">${word}</span><button class="sm">Löschen</button></li></ul>
    <label class="field">${word}<input></label></main>`)
  document.documentElement.style.fontSize = '200%'
  const wide = document.documentElement.scrollWidth
  const lines = $('.sm').getClientRects().length && $('.sm').offsetHeight
  document.documentElement.style.fontSize = ''
  await page.viewport(414, 896)
  expect(wide).toBeLessThanOrEqual(320)
  expect(lines).toBeLessThan(90)
})
