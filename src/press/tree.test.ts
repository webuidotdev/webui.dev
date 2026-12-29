import { expect, test } from 'vite-plus/test'
import { userEvent } from 'vite-plus/test/browser'
import { next, stage, wait } from '../../test/stage.ts'

const tree = async () => {
  const $ = stage(`<button id="before">Before</button>
    <ul role="tree" aria-label="Files">
      <li><button id="photos">Photos</button><ul>
        <li><button id="naoshima">Naoshima</button><ul hidden><li><a id="pumpkin" href="#p">Pumpkin</a></li><li><a href="#q">Pier</a></li></ul></li>
        <li><a id="ferry" href="#f">Ferry</a></li></ul></li>
      <li><button id="tickets">Tickets</button><ul hidden><li><a href="#u">Uno</a></li></ul></li>
      <li><a id="plan" href="#plan">Plan</a></li>
    </ul><button id="after">After</button>`)
  await wait(0)
  return $
}
const here = () => document.activeElement!.id
const press = async (keys: string) => {
  await userEvent.keyboard(keys)
  return here()
}

test('a screen reader hears folders, their depth and how many there are', async () => {
  const $ = await tree()
  const heard = ({ role, ariaLevel, ariaPosInSet, ariaSetSize, ariaExpanded }: HTMLElement) =>
    [role, ariaLevel, ariaPosInSet, ariaSetSize, ariaExpanded].join(' ')
  expect(heard($('#photos'))).toBe('treeitem 1 1 3 true')
  expect(heard($('#naoshima'))).toBe('treeitem 2 1 2 false')
  expect(heard($('#pumpkin'))).toBe('treeitem 3 1 2 ')
  expect($('#photos + ul').role).toBe('group')
  expect($('#photos').ariaOwnsElements).toEqual([$('#photos + ul')])
  expect($('li').role).toBe('none')
})

test('one stop for Tab, and it comes back to where the person was', async () => {
  const $ = await tree()
  $('#before').focus()
  expect(await press('{Tab}')).toBe('photos')
  expect(await press('{ArrowDown}{ArrowDown}')).toBe('ferry')
  expect(await press('{Tab}')).toBe('after')
  expect(await press('{Shift>}{Tab}{/Shift}')).toBe('ferry')
})

test('Tab comes to the current one first', async () => {
  const $ = stage(
    '<ul role="tree" aria-label="Pages"><li><a href="#a">A</a></li><li><a id="b" href="#b" aria-current="page">B</a></li></ul>',
  )
  await wait(0)
  expect($('#b').tabIndex).toBe(0)
  expect($('a').tabIndex).toBe(-1)
})

test('arrows open, go in, go out and close', async () => {
  const $ = await tree()
  $('#naoshima').focus()
  const opened = next<ToggleEvent>('toggle')
  expect(await press('{ArrowRight}')).toBe('naoshima')
  expect((await opened).newState).toBe('open')
  expect((await opened).target).toBe($('#naoshima + ul'))
  expect($('#naoshima').ariaExpanded).toBe('true')
  expect(await press('{ArrowRight}')).toBe('pumpkin')
  expect(await press('{ArrowRight}')).toBe('pumpkin')
  expect(await press('{ArrowLeft}')).toBe('naoshima')
  expect(await press('{ArrowLeft}')).toBe('naoshima')
  expect($('#naoshima').ariaExpanded).toBe('false')
  expect(await press('{ArrowDown}')).toBe('ferry')
  expect(await press('{ArrowLeft}{ArrowLeft}{ArrowLeft}')).toBe('photos')
})

test('Home, End, letters and the star', async () => {
  const $ = await tree()
  $('#photos').focus()
  expect(await press('{End}')).toBe('plan')
  expect(await press('{Home}')).toBe('photos')
  expect(await press('p')).toBe('plan')
  await wait(750)
  expect(await press('ph')).toBe('photos')
  await userEvent.keyboard('*')
  expect($('#tickets').ariaExpanded).toBe('true')
  // Only the folders beside this one.
  expect($('#naoshima').ariaExpanded).toBe('false')
})

test('a press opens and closes, and the focus never stays in what is closed', async () => {
  const $ = await tree()
  $('#naoshima').click()
  $('#pumpkin').focus()
  $('#photos').click()
  expect($('#photos').ariaExpanded).toBe('false')
  expect(here()).toBe('photos')
  // The browser can still find a word in it.
  expect($('#photos + ul').getAttribute('hidden')).toBe('until-found')
})

test('a word found by the browser opens the folders above it', async () => {
  const $ = await tree()
  $('#tickets + ul').dispatchEvent(new Event('beforematch', { bubbles: true }))
  expect($('#tickets').ariaExpanded).toBe('true')
  expect($('#naoshima').ariaExpanded).toBe('false')
})

test('what comes later becomes a part of the tree', async () => {
  const $ = await tree()
  $('#tickets + ul').insertAdjacentHTML('beforeend', '<li><a id="late" href="#l">Late</a></li>')
  await wait(0)
  expect($('#late').ariaLevel).toBe('2')
  expect($('#late').ariaSetSize).toBe('2')
  expect($('#late').tabIndex).toBe(-1)
  // The place of Tab is not lost with its row.
  $('#photos').parentElement!.remove()
  await wait(0)
  expect($('#tickets').tabIndex).toBe(0)
})

test('right to left', async () => {
  document.documentElement.dir = 'rtl'
  const $ = await tree()
  $('#naoshima').focus()
  await userEvent.keyboard('{ArrowLeft}')
  expect($('#naoshima').ariaExpanded).toBe('true')
  await userEvent.keyboard('{ArrowRight}')
  expect($('#naoshima').ariaExpanded).toBe('false')
})
