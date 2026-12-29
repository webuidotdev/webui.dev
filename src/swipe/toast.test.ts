import { expect, test, vi } from 'vite-plus/test'
import { page, userEvent } from 'vite-plus/test/browser'
import { drag, stage, until, wait } from '../../test/stage.ts'
import type { SwipeToast } from './toast.ts'

const region = (extra = '') =>
  stage(`${extra}<swipe-toast id="t" popover="manual" aria-label="News">
    <template><p></p><button value="closed">Close</button></template>
    <template name="undo"><p></p><button value="undo">Undo</button></template></swipe-toast>
    <button id="save" command="--toast" commandfor="t" value="Saved">Save</button>`)
const toasts = () => document.querySelectorAll('[part="toast"]')

test('a command shows a message with your words and buttons', async () => {
  const $ = region()
  $('#save').click()
  await until(() => toasts().length === 1)
  expect($('[part="card"] p').textContent).toBe('Saved')
  expect($('#t').matches(':popover-open')).toBe(true)
})

test('resolves with the value of the pressed button', async () => {
  const $ = region()
  const answer = $<SwipeToast>('#t').show('Returned', 'undo')
  $('[value="undo"]').click()
  expect(await answer).toBe('undo')
  await until(() => !$('#t').matches(':popover-open'))
})

test('goes away by itself, after --toast-duration', async () => {
  const $ = region()
  $('#t').style.setProperty('--toast-duration', '0.3s')
  expect(await $<SwipeToast>('#t').show('Saved')).toBe('')
  await until(() => toasts().length === 0)
})

test('waits while it has the focus', async () => {
  const $ = region()
  $('#t').style.setProperty('--toast-duration', '0.3s')
  void $<SwipeToast>('#t').show('Saved')
  $('[part="card"] button').focus()
  await wait(600)
  expect(toasts()).toHaveLength(1)
  $<HTMLElement>('[part="card"] button').blur()
  await until(() => toasts().length === 0)
})

test('can be thrown aside', async () => {
  const $ = region()
  const answer = $<SwipeToast>('#t').show('Saved')
  await wait(400)
  await drag($('[part="card"]'), 300, 0)
  expect(await answer).toBe('')
})

test('flies away in one piece, and the page beside it stays in reach', async () => {
  await page.viewport(1400, 800)
  const $ = region()
  void $<SwipeToast>('#t').show('Saved')
  await wait(400)
  const card = $('[part="card"]')
  const still = card.getBoundingClientRect()
  expect(still.left + still.width / 2).toBeCloseTo(700, 0)
  expect(getComputedStyle(card).opacity).toBe('1')
  const beside = (x: number) => document.elementFromPoint(x, still.top + still.height / 2)
  expect(card.contains(beside(still.left + 8))).toBe(true)
  expect($('#t').contains(beside(still.left - 60))).toBe(false)
  expect($('#t').contains(beside(still.right + 60))).toBe(false)

  await drag(card, -180, 0, { drop: false })
  const { left, width } = card.getBoundingClientRect()
  expect(left).toBeCloseTo(still.left - 180, 0)
  expect(card.contains(beside(left + 8))).toBe(true)
  expect(card.contains(beside(left + width - 8))).toBe(true)
  expect(Number(getComputedStyle(card).opacity)).toBeLessThan(0.7)
  await page.viewport(414, 896)
})

test('several lie in a stack, and part for a hand or the keyboard', async () => {
  const $ = region()
  for (let i = 0; i < 5; i++) $('#save').click()
  const card = () => $('[part="card"]').getBoundingClientRect().height
  const height = () => $('#t').getBoundingClientRect().height
  await wait(500)
  expect(toasts()).toHaveLength(5)
  expect(height()).toBeGreaterThan(card())
  expect(height()).toBeLessThan(card() * 3)
  // The newest is in front, in the middle, and it can be read and pressed.
  const newest = [...document.querySelectorAll('[part="card"]')].at(-1)!
  const { left, top, width } = newest.getBoundingClientRect()
  expect(left + width / 2).toBeCloseTo(innerWidth / 2, 0)
  expect(getComputedStyle(newest).opacity).toBe('1')
  expect(newest.contains(document.elementFromPoint(innerWidth / 2, top + 10))).toBe(true)
  $('[part="card"] button').focus()
  await until(() => height() > card() * 5)
})

test('several stack up, each on its own', async () => {
  const $ = region()
  $('#save').click()
  $('#save').click()
  await wait(500)
  expect(toasts()).toHaveLength(2)
  $('[part="card"] button').click()
  await until(() => toasts().length === 1)
})

test('shows above an open dialog, and comes back after it', async () => {
  const $ = region('<dialog id="d" aria-label="D">A</dialog>')
  $<HTMLDialogElement>('#d').showModal()
  void $<SwipeToast>('#t').show('Saved')
  expect($('#t').parentElement).toBe($('#d'))
  $<HTMLDialogElement>('#d').close()
  await until(() => $('#t').parentElement === document.body)
  expect(toasts()).toHaveLength(1)
})

test('a sheet that is removed with it gives it back', async () => {
  const $ = region('<swipe-sheet id="s" popover><h2>S</h2></swipe-sheet>')
  $('#s').showPopover()
  void $<SwipeToast>('#t').show('Saved')
  expect($('#t').parentElement).toBe($('#s'))
  $('#s').remove()
  expect($('#t').parentElement).toBe(document.body)
  expect(toasts()).toHaveLength(1)
  expect($('#t').matches(':popover-open')).toBe(true)
  // Removed on purpose, it stays away.
  $('#t').remove()
  expect($('#t')).toBe(null)
})

test('the keyboard reaches its button', async () => {
  const $ = region()
  $('#save').focus()
  await userEvent.keyboard('{Enter}')
  await until(() => toasts().length === 1)
  const button = $('[part="card"] button')
  for (let i = 0; i < 3 && document.activeElement !== button; i++) await userEvent.tab({ shift: true })
  expect(document.activeElement).toBe(button)
  await userEvent.keyboard('{Enter}')
  await until(() => toasts().length === 0)
})

test('its time stands still while the person is in another tab', async () => {
  const $ = region()
  $('#t').style.setProperty('--toast-duration', '0.3s')
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  document.dispatchEvent(new Event('visibilitychange', { bubbles: true }))
  void $<SwipeToast>('#t').show('Saved')
  await wait(600)
  expect(toasts()).toHaveLength(1)
  hidden.mockRestore()
  document.dispatchEvent(new Event('visibilitychange', { bubbles: true }))
  await until(() => toasts().length === 0)
})

test('F6 goes to its button and back to the work', async () => {
  const $ = region('<input id="name" aria-label="Name">')
  const key = new KeyboardEvent('keydown', { key: 'F6', bubbles: true, cancelable: true })
  document.body.dispatchEvent(key)
  // With no toast it belongs to the browser.
  expect(key.defaultPrevented).toBe(false)
  $('#name').focus()
  $('#save').click()
  await until(() => toasts().length === 1)
  await userEvent.keyboard('{F6}')
  expect(document.activeElement).toBe($('[part="card"] button'))
  await userEvent.keyboard('{F6}')
  expect(document.activeElement).toBe($('#name'))
  // The button goes with its toast, and the focus must not go with it.
  await userEvent.keyboard('{F6}{Enter}')
  expect(document.activeElement).toBe($('#name'))
})
