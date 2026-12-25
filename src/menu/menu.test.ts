import { expect, test } from 'vite-plus/test'
import { userEvent } from 'vite-plus/test/browser'
import { stage, until } from '../../test/stage.ts'

const menu = (items = '<button>Rename</button><button>Duplicate</button><button>Delete</button>') =>
  stage(`<button id="file" command="toggle-popover" commandfor="m">File</button>
    <div id="m" popover><div focusgroup="menu nomemory">${items}</div></div>`)
const focused = () => document.activeElement?.textContent

test('opens with the arrow down, on the first item', async () => {
  const $ = menu()
  $('#file').focus()
  await userEvent.keyboard('{ArrowDown}')
  await until(() => focused() === 'Rename')
})

test('arrows, Home, End and letters move', async () => {
  const $ = menu()
  $('#file').focus()
  await userEvent.keyboard('{ArrowDown}')
  await until(() => focused() === 'Rename')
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
  $('#file').focus()
  await userEvent.keyboard('{ArrowDown}')
  await until(() => focused() === 'Rename')
  await userEvent.keyboard('{Escape}')
  await until(() => !$('#m').matches(':popover-open'))
  expect(document.activeElement).toBe($('#file'))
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
  expect($('[focusgroup]').ariaLabelledByElements).toEqual([$('#file')])
})
