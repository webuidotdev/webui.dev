import { expect, test } from 'vite-plus/test'
import { userEvent } from 'vite-plus/test/browser'
import { stage, until, wait } from '../../test/stage.ts'

const post = (name: string) =>
  `<article id="${name}" style="block-size: 300px"><h3>${name}</h3><a href="#${name}">Open</a></article>`
const feed = async (more = '') => {
  const $ = stage(
    `<a id="before" href="#b">Before</a><section id="feed" role="feed" aria-label="Notes">${['A', 'B', 'C'].map(post).join('')}</section>${more}<a id="after" href="#a">After</a>`,
  )
  await wait(0)
  return $
}
const here = () => document.activeElement!.id
const press = async (keys: string) => {
  await userEvent.keyboard(keys)
  return here()
}

test('Page Down and Page Up go from post to post, also from a link in one', async () => {
  const $ = await feed()
  $('#A').focus()
  expect(await press('{PageDown}')).toBe('B')
  $('#B a').focus()
  expect(await press('{PageDown}')).toBe('C')
  expect(await press('{PageDown}')).toBe('C')
  expect(await press('{PageUp}{PageUp}')).toBe('A')
})

test('Ctrl+End and Ctrl+Home leave the feed', async () => {
  const $ = await feed()
  $('#B').focus()
  expect(await press('{Control>}{End}{/Control}')).toBe('after')
  $('#B a').focus()
  expect(await press('{Control>}{Home}{/Control}')).toBe('before')
})

test('a screen reader hears the name of a post and its number', async () => {
  const $ = await feed()
  expect($('#B').ariaPosInSet).toBe('2')
  expect($('#B').ariaSetSize).toBe('3')
  expect($('#B').ariaLabelledByElements).toEqual([$('#B h3')])
})

test('the button brings more by itself until the page is full, and then waits', async () => {
  const $ = await feed('<button command="--more" commandfor="feed" disabled>More</button>')
  expect($('#A').ariaSetSize).toBe('-1')
  let asked = 0
  $('#feed').addEventListener('command', () => {
    asked++
    $('#feed').insertAdjacentHTML('beforeend', post(`more${asked}`))
  })
  $<HTMLButtonElement>('[command]').disabled = false
  $('#feed').insertAdjacentHTML('beforeend', post('D'))
  await until(() => $('[command]').getBoundingClientRect().top > innerHeight * 2)
  await wait(100)
  const enough = asked
  await wait(200)
  expect(asked).toBe(enough)
  scrollTo(0, document.documentElement.scrollHeight)
  await until(() => asked > enough)
})

test('while posts are on the way it does not ask again', async () => {
  const $ = await feed('<button command="--more" commandfor="feed" aria-busy="true">More</button>')
  let asked = 0
  $('#feed').addEventListener('command', () => asked++)
  $('#feed').insertAdjacentHTML('beforeend', post('D'))
  await wait(200)
  expect(asked).toBe(0)
})

test('in a box that scrolls it asks one box before the end, also with faded edges', async () => {
  const $ = stage(`<div class="scroll" style="block-size: 300px"><section id="feed" role="feed" aria-label="Notes">
    ${['A', 'B', 'C'].map(post).join('')}</section><button command="--more" commandfor="feed">More</button></div>`)
  let asked = 0
  $('#feed').addEventListener('command', () => asked++)
  await wait(200)
  expect(asked).toBe(0)
  $('.scroll').scrollTop = 400
  await until(() => asked === 1)
  expect($('[command]').getBoundingClientRect().top).toBeGreaterThan($('.scroll').getBoundingClientRect().bottom)
})
