import { expect, test } from 'vite-plus/test'
import { stage } from '../../test/stage.ts'

test('keeps its width while busy', () => {
  const $ = stage('<button>Save the ticket</button>')
  const { width } = $('button').getBoundingClientRect()
  $('button').ariaBusy = 'true'
  expect($('button').getBoundingClientRect().width).toBe(width)
  expect(getComputedStyle($('button')).pointerEvents).toBe('none')
})

test('every class is a look, and none changes what it does', () => {
  const $ = stage('<button class="solid soft plain danger sm lg icon round">A</button>')
  expect($('button').attributes).toHaveLength(1)
})
