import { expect, test } from 'vite-plus/test'
import { userEvent } from 'vite-plus/test/browser'
import { stage, until } from '../../test/stage.ts'

test('a button opens it, Escape closes it, focus returns', async () => {
  const $ = stage(
    '<button command="show-modal" commandfor="d">Open</button><dialog id="d" aria-label="D"><button>Yes</button></dialog>',
  )
  await userEvent.click($('button'))
  expect($('dialog').matches(':modal')).toBe(true)
  await userEvent.keyboard('{Escape}')
  await until(() => !$('dialog').matches('[open]'))
  expect(document.activeElement).toBe($('button'))
})

test('a popover hangs under its button and stays on screen', async () => {
  const $ = stage('<button command="toggle-popover" commandfor="p">Open</button><div id="p" popover>Details</div>')
  $('button').click()
  await until(() => getComputedStyle($('#p')).opacity === '1')
  const key = $('button').getBoundingClientRect()
  const panel = $('#p').getBoundingClientRect()
  expect(panel.top).toBeGreaterThanOrEqual(key.bottom)
  expect(panel.top - key.bottom).toBeLessThan(12)
})

test('its first heading names it, unless it has a name', async () => {
  const $ = stage(`<dialog id="a"><h2>Cancel the trip?</h2><button>No</button></dialog>
    <dialog id="b" aria-label="Seats"><h2>Row 4</h2><button>OK</button></dialog>`)
  for (const id of ['a', 'b']) {
    $<HTMLDialogElement>(`#${id}`).showModal()
    await until(() => $(`#${id}`).matches(':modal'))
  }
  await until(() => $('#a').ariaLabelledByElements?.[0] === $('#a h2'))
  expect($('#b').ariaLabelledByElements?.length).toBeFalsy()
})
