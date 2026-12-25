import { expect, test } from 'vite-plus/test'
import { stage } from '../../test/stage.ts'

test('a closed layer stays closed with a layout class on it', () => {
  const $ = stage('<div popover class="card stack">A</div><dialog class="row">B</dialog><p hidden class="row">C</p>')
  expect($('[popover]').checkVisibility()).toBe(false)
  expect($('dialog').checkVisibility()).toBe(false)
  expect($('p').checkVisibility()).toBe(false)
})
