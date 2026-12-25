import { expect, test } from 'vite-plus/test'
import { stage } from '../../test/stage.ts'

test('steps after the current one look unfinished', () => {
  const $ = stage('<ol class="steps"><li>A</li><li aria-current="step">B</li><li id="c">C</li></ol>')
  expect(getComputedStyle($('#c')).color).not.toBe(getComputedStyle($('li')).color)
})

test('slashes between breadcrumbs are not read aloud', () => {
  const $ = stage('<ol class="crumbs"><li><a href="#a">A</a></li><li><a href="#b">B</a></li></ol>')
  expect(getComputedStyle($('li'), '::after').content).toBe('"/" / ""')
})
