import { expect, test } from 'vite-plus/test'
import { drag, stage, until, wait } from '../../test/stage.ts'
import type { ToastRegion } from './toast-region.ts'

const region = (extra = '') =>
  stage(`${extra}<toast-region id="t" popover="manual" aria-label="News">
    <template><p></p><button value="closed">Close</button></template>
    <template name="undo"><p></p><button value="undo">Undo</button></template></toast-region>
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
  const answer = $<ToastRegion>('#t').show('Returned', 'undo')
  $('[value="undo"]').click()
  expect(await answer).toBe('undo')
  await until(() => !$('#t').matches(':popover-open'))
})

test('goes away by itself, after --toast-duration', async () => {
  const $ = region()
  $('#t').style.setProperty('--toast-duration', '0.3s')
  expect(await $<ToastRegion>('#t').show('Saved')).toBe('')
  await until(() => toasts().length === 0)
})

test('waits while it has the focus', async () => {
  const $ = region()
  $('#t').style.setProperty('--toast-duration', '0.3s')
  void $<ToastRegion>('#t').show('Saved')
  $('[part="card"] button').focus()
  await wait(600)
  expect(toasts()).toHaveLength(1)
  $<HTMLElement>('[part="card"] button').blur()
  await until(() => toasts().length === 0)
})

test('can be thrown aside', async () => {
  const $ = region()
  const answer = $<ToastRegion>('#t').show('Saved')
  await wait(400)
  await drag($('[part="card"]'), 300, 0)
  expect(await answer).toBe('')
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
  void $<ToastRegion>('#t').show('Saved')
  expect($('#t').parentElement).toBe($('#d'))
  $<HTMLDialogElement>('#d').close()
  await until(() => $('#t').parentElement === document.body)
  expect(toasts()).toHaveLength(1)
})
