import { expect, test } from 'vite-plus/test'
import { userEvent } from 'vite-plus/test/browser'
import { point, stage, until, wait } from '../../test/stage.ts'

const button = () => {
  const $ = stage('<button confirm style="--hold: 200ms">Delete</button>')
  const pressed: Event[] = []
  $('button').addEventListener('click', (event) => pressed.push(event))
  return { button: $('button'), pressed }
}

test('counts only when it was held to the end', async () => {
  const { button: delete_, pressed } = button()
  await userEvent.click(delete_)
  expect(pressed).toHaveLength(0)

  point('pointerdown', delete_)
  expect(delete_.hasAttribute('holding')).toBe(true)
  await until(() => pressed.length)
  point('pointerup', delete_)
  await wait(20)
  expect(pressed).toHaveLength(1)
  expect(delete_.hasAttribute('holding')).toBe(false)
})

test('letting go too early cancels it', async () => {
  const { button: delete_, pressed } = button()
  point('pointerdown', delete_)
  await wait(60)
  point('pointerup', delete_)
  await wait(250)
  expect(pressed).toHaveLength(0)
  expect(delete_.hasAttribute('holding')).toBe(false)
})

test('Enter and Space are held the same way', async () => {
  const { button: delete_, pressed } = button()
  delete_.focus()
  await userEvent.keyboard('{Enter}')
  await wait(250)
  expect(pressed).toHaveLength(0)
  await userEvent.keyboard('{ >}')
  await until(() => pressed.length)
  await userEvent.keyboard('{/ }')
  expect(pressed).toHaveLength(1)
})

test('a click without a pointer or a key, as a screen reader sends it, is enough', () => {
  const { button: delete_, pressed } = button()
  delete_.click()
  expect(pressed).toHaveLength(1)
})

test('confirm="twice" asks first, counts on the second press, forgets by itself', async () => {
  const $ = stage(
    '<button confirm="twice"><span>Delete</span><b part="question">Really?</b></button><i tabindex="0"></i>',
  )
  const pressed: Event[] = []
  $('button').addEventListener('click', (event) => pressed.push(event))
  await wait(0)
  $('button').click()
  $('button').click()
  expect(pressed).toHaveLength(0)
  expect($('button').innerText).toBe('Really?')
  await wait(450)
  $('button').click()
  expect(pressed).toHaveLength(1)
  expect($('button').innerText).toBe('Delete')
  $('button').focus()
  $('button').click()
  $('i').focus()
  expect($('button').hasAttribute('asking')).toBe(false)
})

test('a value that is not ours is left alone', async () => {
  const $ = stage('<button data-confirm="Are you sure?">Delete</button>')
  const pressed: Event[] = []
  $('button').addEventListener('click', (event) => pressed.push(event))
  await wait(0)
  $('button').click()
  expect(pressed).toHaveLength(1)
})
