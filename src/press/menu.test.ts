import { expect, test } from 'vite-plus/test'
import { userEvent } from 'vite-plus/test/browser'
import { next, point, stage, until, wait } from '../../test/stage.ts'

const menu = (items = '<button>Rename</button><button>Duplicate</button><button>Delete</button>') =>
  stage(`<button id="file" command="toggle-popover" commandfor="m">File</button>
    <div id="m" popover focusgroup="menu">${items}</div>`)
const focused = () => document.activeElement?.textContent
const open = async ($: ReturnType<typeof menu>) => {
  // The focusgroup polyfill sees new markup a frame later.
  await wait(50)
  const opened = next('toggle')
  $('#file').focus()
  await userEvent.keyboard('{ArrowDown}')
  await opened
  await until(() => focused() === 'Rename')
}

test('opens with the arrow down, on the first item', async () => {
  await open(menu())
})

test('arrows, Home, End and letters move', async () => {
  const $ = menu()
  await open($)
  await userEvent.keyboard('{ArrowDown}')
  expect(focused()).toBe('Duplicate')
  await userEvent.keyboard('{End}')
  expect(focused()).toBe('Delete')
  await userEvent.keyboard('{Home}')
  expect(focused()).toBe('Rename')
  await userEvent.keyboard('d')
  expect(focused()).toBe('Duplicate')
  await userEvent.keyboard('d')
  expect(focused()).toBe('Delete')
})

test('Escape closes it and gives the focus back', async () => {
  const $ = menu()
  await open($)
  await userEvent.keyboard('{Escape}')
  await until(() => !$('#m').matches(':popover-open'))
  expect(document.activeElement).toBe($('#file'))
})

test('its items keep their look while it fades out', async () => {
  const $ = menu('<button>Rename</button><hr><button>Delete</button>')
  $('#file').click()
  await until(() => $('#m').matches(':popover-open'))
  $('#m').style.transitionDuration = '1s'
  const look = () => [$('#m button'), $('#m hr')].map((item) => item.getBoundingClientRect().height)
  const [before, align] = [look(), getComputedStyle($('#m button')).justifyContent]
  $('#m').hidePopover()
  await wait(50)
  expect(getComputedStyle($('#m button')).justifyContent).toBe(align)
  // Safari and Firefox take a popover away at once.
  if (!CSS.supports('overlay', 'auto')) return
  expect(getComputedStyle($('#m')).display).toBe('grid')
  expect(look()[0]! / look()[1]!).toBeCloseTo(before[0]! / before[1]!, 1)
})

test('choosing an item closes it, a checkbox item keeps it open', async () => {
  const $ = menu('<button role="menuitemcheckbox">Grid</button><button>Close</button>')
  await userEvent.click($('#file'))
  $('[role="menuitemcheckbox"]').click()
  expect($('#m').matches(':popover-open')).toBe(true)
  $('#m button:last-child').click()
  expect($('#m').matches(':popover-open')).toBe(false)
})

test('the button says it opens a menu, and names it', async () => {
  const $ = menu()
  await until(() => $('#file').ariaHasPopup === 'menu')
  expect($('#m').ariaLabelledByElements).toEqual([$('#file')])
})

test('press the button, slide to an item and let go on it, in one move', async () => {
  const $ = menu()
  const chosen: string[] = []
  await until(() => $('#file').ariaHasPopup === 'menu')
  $('#m').addEventListener('click', ({ target }) => chosen.push((target as Element).textContent))
  point('pointerdown', $('#file'), { pointerType: 'mouse' })
  expect($('#m').matches(':popover-open')).toBe(true)
  point('pointermove', $('#m button:nth-child(2)'), { pointerType: 'mouse' })
  expect(focused()).toBe('Duplicate')
  point('pointerup', $('#m button:nth-child(2)'), { pointerType: 'mouse' })
  expect(chosen).toEqual(['Duplicate'])
  expect($('#m').matches(':popover-open')).toBe(false)
})

test('a finger does the same after a short stay, and a quick tap leaves it open', async () => {
  const $ = menu()
  const chosen: string[] = []
  await until(() => $('#file').ariaHasPopup === 'menu')
  $('#m').addEventListener('click', ({ target }) => chosen.push((target as Element).textContent))
  point('pointerdown', $('#file'))
  await until(() => $('#m').matches(':popover-open'))
  point('pointermove', $('#m button:nth-child(3)'))
  point('pointerup', $('#m button:nth-child(3)'))
  expect(chosen).toEqual(['Delete'])
  await wait(0)
  point('pointerdown', $('#file'))
  point('pointerup', $('#file'))
  $('#file').click()
  await wait(300)
  expect($('#m').matches(':popover-open')).toBe(true)
})

test('in a sheet it is a list of actions from edge to edge', async () => {
  const $ = stage(`<button id="file" command="toggle-popover" commandfor="m">File</button>
    <swipe-sheet id="m" popover><h2>File</h2><div focusgroup="menu"><button>Rename</button></div></swipe-sheet>`)
  // The click that ended the last gesture is swallowed until the next task.
  await wait(0)
  $('#file').click()
  const panel = $('#m').shadowRoot!.querySelector('[part="panel"]')!
  await until(() => Math.abs(panel.getBoundingClientRect().bottom - innerHeight) < 2)
  expect(panel.getBoundingClientRect().width).toBe(Math.min(innerWidth, 640))
  $('#m button').click()
  await until(() => !$('#m').matches(':popover-open'))
})

test('in a bar, left and right go on to the menu beside', async () => {
  const bar = (dir: string) =>
    stage(`<div dir="${dir}" focusgroup="menubar" aria-label="App">
      <button id="one" command="toggle-popover" commandfor="m1">File</button>
      <button id="two" command="toggle-popover" commandfor="m2">Edit</button><button id="three">Help</button></div>
      <div dir="${dir}" id="m1" popover focusgroup="menu"><button>New</button></div>
      <div dir="${dir}" id="m2" popover focusgroup="menu"><button>Undo</button></div>`)
  for (const [dir, on, back] of [
    ['ltr', '{ArrowRight}', '{ArrowLeft}'],
    ['rtl', '{ArrowLeft}', '{ArrowRight}'],
  ] as const) {
    const $ = bar(dir)
    await wait(50)
    $('#one').focus()
    await userEvent.keyboard('{ArrowDown}')
    await until(() => focused() === 'New')
    await userEvent.keyboard(on)
    await until(() => focused() === 'Undo')
    expect($('#m1').matches(':popover-open')).toBe(false)
    await userEvent.keyboard(back)
    await until(() => focused() === 'New')
    // Around the end, to a button without a menu.
    await userEvent.keyboard(back)
    await until(() => document.activeElement === $('#three') && !$('#m1').matches(':popover-open'))
  }
})

const named = (...items: string[]) =>
  stage(`<button id="b" commandfor="m" command="toggle-popover">File</button><a id="after" href="#after">After</a>
    <div id="m" popover focusgroup="menu">${items.map((item) => `<button>${item}</button>`).join('')}</div>`)

test('several letters find a whole word, and a space can be in the middle of it', async () => {
  const $ = named('New folder', 'Export', 'Delete', 'New window', 'Éditer')
  let presses = 0
  $('#m').addEventListener('click', () => presses++)
  $('#b').focus()
  await userEvent.keyboard('{ArrowDown}')
  await userEvent.keyboard('de')
  expect(focused()).toBe('Delete')
  await wait(1050)
  await userEvent.keyboard('new w')
  expect(focused()).toBe('New window')
  expect(presses).toBe(0)
  await wait(1050)
  await userEvent.keyboard('ed')
  expect(focused()).toBe('Éditer')
  // No item goes on with a space, so it is a press.
  await userEvent.keyboard(' ')
  expect(presses).toBe(1)
})

test('the same letter again goes on to the next item with it', async () => {
  const $ = named('Delete', 'Duplicate', 'Rename', 'Download')
  $('#b').focus()
  await userEvent.keyboard('{ArrowDown}')
  const seen = []
  for (const letter of 'dddd') {
    await userEvent.keyboard(letter)
    seen.push(focused())
  }
  expect(seen).toEqual(['Duplicate', 'Download', 'Delete', 'Duplicate'])
})

test('a letter that begins no item is still a shortcut', async () => {
  const $ = named('Delete', 'Archive <kbd aria-hidden="true">E</kbd>')
  $('#m button:last-child').ariaKeyShortcuts = 'e'
  const texts: string[] = []
  $('#m').addEventListener('click', ({ target }) => texts.push((target as Element).textContent))
  $('#b').focus()
  await userEvent.keyboard('{ArrowDown}e')
  expect(texts).toEqual(['Archive E'])
})

test('Tab closes it and goes on from its button', async () => {
  const $ = named('Rename', 'Delete')
  $('#b').focus()
  await userEvent.keyboard('{ArrowDown}')
  await userEvent.tab()
  await until(() => !$('#m').matches(':popover-open'))
  expect(document.activeElement).toBe($('#after'))
})

test('in a sheet Tab goes to the other things in it', async () => {
  const $ = stage(`<button id="b" commandfor="s" command="toggle-popover">File</button>
    <swipe-sheet id="s" popover><h2>Trip</h2><div focusgroup="menu"><button>Rename</button></div><input id="x" aria-label="Note"></swipe-sheet>`)
  const opened = next('toggle')
  $('#s').showPopover()
  await opened
  $('#s [focusgroup] button').focus()
  await userEvent.tab()
  expect($('#s').matches(':popover-open')).toBe(true)
  expect(document.activeElement).toBe($('#x'))
})
