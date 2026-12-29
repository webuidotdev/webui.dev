import { expect, test } from 'vite-plus/test'
import { page, userEvent } from 'vite-plus/test/browser'
import { stage, until, wait } from '../../test/stage.ts'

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

test('an alert says its first paragraph, unless the author chose another text', async () => {
  const $ = stage(`<dialog id="a" role="alertdialog"><h2>Cancel?</h2><p>You get ¥600 back</p></dialog>
    <dialog id="b" role="alertdialog" aria-describedby="c"><h2>Cancel?</h2><p>One</p><p id="c">Two</p></dialog>
    <dialog id="d"><h2>Trip</h2><p>9:22</p></dialog>`)
  for (const id of ['a', 'b', 'd']) $<HTMLDialogElement>(`#${id}`).showModal()
  await until(() => $('#d').ariaLabelledByElements?.length)
  expect($('#a').ariaDescribedByElements).toEqual([$('#a p')])
  expect($('#b').ariaDescribedByElements).toEqual([$('#c')])
  expect($('#d').ariaDescribedByElements?.length).toBeFalsy()
})

test('the page behind a modal dialog does not scroll', async () => {
  const $ = stage(`<div style="block-size: 4000px"></div><dialog aria-label="D"><button>OK</button></dialog>`)
  scrollTo(0, 100)
  $<HTMLDialogElement>('dialog').showModal()
  await page.getByRole('button').hover()
  await userEvent.wheel($('button'), { delta: { y: 300 } })
  await wait(200)
  expect(scrollY).toBe(100)
  $<HTMLDialogElement>('dialog').close()
  scrollTo(0, 0)
})
