import { afterEach, expect, test, vi } from 'vite-plus/test'
import { userEvent } from 'vite-plus/test/browser'
import { next, stage, until, wait } from '../../test/stage.ts'

afterEach(() => vi.restoreAllMocks())
const answer = (ok: boolean, ms = 0) =>
  vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
    await wait(ms)
    return new Response('', { status: ok ? 200 : 500 })
  })

test('async sends without a reload and is busy until the answer', async () => {
  const fetch = answer(true, 50)
  const $ = stage('<form method="post" action="/save" async><input name="a" value="1"><button>Save</button></form>')
  const end = next('actionend')
  $('button').click()
  expect($('button').ariaBusy).toBe('true')
  expect((await end).detail.ok).toBe(true)
  expect($('button').ariaBusy).toBe(null)
  expect((fetch.mock.calls[0]![1]!.body as FormData).get('a')).toBe('1')
})

test('Enter pressed twice sends once', async () => {
  const fetch = answer(true, 50)
  const $ = stage('<form method="post" action="/buy" async><input name="a"><button>Buy</button></form>')
  const end = next('actionend')
  $('input').focus()
  await userEvent.keyboard('{Enter}{Enter}')
  $('button').focus()
  $<HTMLFormElement>('form').requestSubmit($('button'))
  await end
  expect(fetch).toHaveBeenCalledTimes(1)
  $<HTMLFormElement>('form').requestSubmit()
  expect(fetch).toHaveBeenCalledTimes(2)
})

const row = (extra = '') =>
  stage(`<ul><li><form method="post" action="/return" optimistic="remove" ${extra}><button>Return</button></form></li></ul>
    <toast-region popover="manual" aria-label="News"><template name="undo"><p></p><button value="undo">Undo</button></template></toast-region>`)

test('optimistic removes the row at once', async () => {
  answer(true, 50)
  const $ = row()
  const end = next('actionend')
  $('li button').click()
  expect($('li').hidden).toBe(true)
  // The page hears it, although the form goes with its row.
  expect((await end).detail.ok).toBe(true)
  await until(() => !$('li'))
})

test('the row comes back when the request fails', async () => {
  answer(false)
  const $ = row()
  const end = next('actionend')
  $('li button').click()
  expect((await end).detail.ok).toBe(false)
  expect($('li').hidden).toBe(false)
})

test('undo sends nothing and brings the row back', async () => {
  const fetch = answer(true)
  const $ = row('undo="Returned"')
  const end = next('actionend')
  $('li button').click()
  expect($('[part="card"] p').textContent).toBe('Returned')
  $('[value="undo"]').click()
  expect((await end).detail).toEqual({ ok: false, undone: true })
  expect($('li').hidden).toBe(false)
  expect(fetch).not.toHaveBeenCalled()
})

test('autosave keeps a draft, without secrets, until it is sent', async () => {
  const html = `<form id="review" method="post" action="/x" async autosave><textarea name="text"></textarea>
    <input type="password" name="secret"><button>Send</button></form>`
  answer(true)
  const $ = stage(html)
  await userEvent.fill($('textarea'), 'Good trip')
  await userEvent.fill($('input'), 'hunter2')
  await until(() => localStorage.length)
  expect(JSON.stringify(localStorage)).toContain('Good trip')
  expect(JSON.stringify(localStorage)).not.toContain('hunter2')
  $('button').click()
  await until(() => !localStorage.length)
})

const field = (message = '') =>
  stage(`<form><input id="mail" type="email" required aria-describedby="help" aria-errormessage="error"><small id="help">Help</small>
    <small id="error" part="error">${message}</small><button>Send</button></form>`)

test('an error waits until the user leaves the field, then uses the words of the browser', async () => {
  const $ = field()
  await userEvent.click($('input'))
  await userEvent.keyboard('bad')
  await wait(50)
  expect($('#error').textContent).toBe('')
  await userEvent.tab()
  await until(() => $('#error').textContent)
  expect($('#error').textContent).toBe($<HTMLInputElement>('input').validationMessage)
  expect($('input').ariaInvalid).toBe('true')
  expect($('input').getAttribute('aria-describedby')).toBe('help error')
})

test('it goes as soon as the value is right', async () => {
  const $ = field()
  await userEvent.click($('input'))
  await userEvent.keyboard('bad')
  await userEvent.tab()
  await until(() => $('input').ariaInvalid)
  await userEvent.fill($('input'), 'a@b.co')
  await until(() => !$('input').ariaInvalid)
  expect($('#error').textContent).toBe('')
  expect($('input').getAttribute('aria-describedby')).toBe('help')
})

test('your own words stay, and sending moves the focus to the field', async () => {
  const $ = field('We need it for the ticket')
  await userEvent.click($('button'))
  await until(() => $('input').ariaInvalid)
  expect($('#error').textContent).toBe('We need it for the ticket')
  expect(document.activeElement).toBe($('input'))
})

test('what waits for undo is sent when the person leaves the page', async () => {
  const fetch = answer(true)
  const $ = row('undo="Returned"')
  $('li button').click()
  await wait(50)
  expect(fetch).not.toHaveBeenCalled()
  dispatchEvent(new PageTransitionEvent('pagehide'))
  await Promise.resolve()
  await until(() => fetch.mock.calls.length === 1)
  expect(fetch.mock.calls[0]![1]!.keepalive).toBe(true)
})

test('a photo is sent too, and fields may be called action and method', async () => {
  const fetch = answer(true)
  const $ =
    stage(`<form method="post" action="/photo" async><input name="action" value="add"><input name="method" value="m">
    <input type="file" name="photo"><button>Send</button></form>`)
  const files = new DataTransfer()
  files.items.add(new File([new Uint8Array(100_000)], 'uno.jpg'))
  $<HTMLInputElement>('[type="file"]').files = files.files
  $('button').click()
  await until(() => fetch.mock.calls.length)
  const [url, { method, keepalive }] = fetch.mock.calls[0] as [string, RequestInit]
  // A browser refuses to keep a request of more than 64 kB alive.
  expect({ url, method, keepalive }).toEqual({ url: '/photo', method: 'post', keepalive: false })
})

test('a draft comes back in a form that arrives later', async () => {
  const html = '<form id="late" autosave><input name="text" aria-label="T"></form>'
  const $ = stage(html)
  await userEvent.fill($('input'), 'Good trip')
  await until(() => $('form').getAttribute('autosave') === 'saved')
  document.body.replaceChildren()
  await wait(20)
  document.body.innerHTML = html
  await until(() => $<HTMLInputElement>('input').value === 'Good trip')
  expect($('form').getAttribute('autosave')).toBe('restored')
})
