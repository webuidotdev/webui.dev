import { expect, test } from 'vite-plus/test'
import { userEvent } from 'vite-plus/test/browser'
import { next, stage, wait } from '../../test/stage.ts'

const grid = async () => {
  const $ = stage(`<button id="before">Before</button><table role="grid" aria-label="Costs">
    <thead><tr><th>What</th><th>Days</th><th><button id="sort">Price</button></th></tr></thead>
    <tbody>${[1, 2, 3]
      .map(
        (row) =>
          `<tr><th id="a${row}" scope="row">Ferry ${row}</th><td id="b${row}"><input aria-label="Days" value="${row}"></td><td id="c${row}"><button id="d${row}">Remove</button></td></tr>`,
      )
      .join('')}</tbody></table><button id="after">After</button>`)
  await wait(0)
  return $
}
const here = () => document.activeElement!.id || document.activeElement!.localName
const press = async (keys: string) => {
  await userEvent.keyboard(keys)
  return here()
}

test('one stop for Tab, arrows go between cells and stay in the table', async () => {
  const $ = await grid()
  $('#before').focus()
  expect(await press('{Tab}')).toBe('a1')
  expect(await press('{ArrowRight}')).toBe('b1')
  // One button in a cell takes the focus itself.
  expect(await press('{ArrowRight}')).toBe('d1')
  expect(await press('{ArrowRight}')).toBe('d1')
  expect(await press('{ArrowDown}')).toBe('d2')
  expect(await press('{Tab}')).toBe('after')
  expect(await press('{Shift>}{Tab}{/Shift}')).toBe('d2')
  // The head of a column is a place only when it does something.
  expect(await press('{ArrowUp}{ArrowUp}')).toBe('sort')
  expect(await press('{ArrowLeft}')).toBe('sort')
})

test('Home, End and with Ctrl the corners', async () => {
  const $ = await grid()
  $('#d2').focus()
  expect(await press('{Home}')).toBe('a2')
  expect(await press('{End}')).toBe('d2')
  expect(await press('{Control>}{End}{/Control}')).toBe('d3')
  expect(await press('{Control>}{Home}{/Control}')).toBe('a1')
  expect(await press('{PageDown}')).toBe('a3')
  expect(await press('{PageUp}')).toBe('a1')
})

test('Enter writes, Escape brings the old value back, Enter again goes down', async () => {
  const $ = await grid()
  $('#a1').focus()
  await userEvent.keyboard('{ArrowRight}{Enter}')
  const field = $<HTMLInputElement>('#b1 input')
  expect(document.activeElement).toBe(field)
  await userEvent.keyboard('7')
  expect(field.value).toBe('7')
  expect(await press('{Escape}')).toBe('b1')
  expect(field.value).toBe('1')
  await userEvent.keyboard('{F2}5')
  expect(field.value).toBe('15')
  expect(await press('{Enter}')).toBe('b2')
  expect(field.value).toBe('15')
})

test('a letter starts writing over what is there', async () => {
  const $ = await grid()
  $('#a1').focus()
  await userEvent.keyboard('{ArrowRight}42')
  expect($<HTMLInputElement>('#b1 input').value).toBe('42')
  // While writing the arrows belong to the field, and Tab goes to the next one.
  expect(await press('{ArrowLeft}')).toBe('input')
  await userEvent.keyboard('{Tab}')
  expect(document.activeElement).toBe($('#b2 input'))
})

test('right to left', async () => {
  document.documentElement.dir = 'rtl'
  const $ = await grid()
  $('#a1').focus()
  expect(await press('{ArrowLeft}')).toBe('b1')
  expect(await press('{ArrowRight}')).toBe('a1')
})

test('several buttons in a cell: Enter goes in, arrows between them, Escape out', async () => {
  const $ = stage(`<table role="grid" aria-label="Places"><tbody><tr><td id="cell"><button id="x">Edit</button>
    <button id="y">Copy</button></td><td id="next">Uno</td></tr></tbody></table>`)
  await wait(0)
  $('#cell').focus()
  expect(await press('{Enter}')).toBe('x')
  expect(await press('{ArrowRight}')).toBe('y')
  expect(await press('{ArrowDown}')).toBe('x')
  expect(await press('{ArrowLeft}')).toBe('y')
  expect(await press('{Escape}{ArrowRight}')).toBe('next')
})

const budget = async () => {
  const $ = stage(`<table role="treegrid" aria-label="Budget"><thead><tr><th>Place</th><th>€</th></tr></thead><tbody>
    <tr id="one" aria-level="1" aria-expanded="true"><td id="name">Naoshima</td><td id="sum">240</td></tr>
    <tr id="two" aria-level="2" aria-expanded="false"><td>Museums</td><td>60</td></tr>
    <tr id="three" aria-level="3" hidden><td>Chichu</td><td>20</td></tr>
    <tr id="four" aria-level="1" aria-expanded="false"><td>Teshima</td><td><input type="checkbox" aria-label="Paid"><button id="pay">Pay</button></td></tr>
    <tr id="five" aria-level="2" hidden><td>Bicycle</td><td>15</td></tr></tbody></table>`)
  await wait(0)
  return $
}
const shown = () => [...document.querySelectorAll('tbody tr:not([hidden])')].map(({ id }) => id).join(' ')

test('rows open and close with arrows, however deep', async () => {
  const $ = await budget()
  $('#one').focus()
  // The names of the columns are not a row to go to.
  expect(await press('{ArrowUp}{Home}')).toBe('one')
  expect(await press('{ArrowDown}')).toBe('two')
  const opened = next<ToggleEvent>('toggle')
  await userEvent.keyboard('{ArrowRight}')
  expect((await opened).newState).toBe('open')
  expect(shown()).toBe('one two three four')
  expect(await press('{ArrowUp}{ArrowLeft}')).toBe('one')
  expect(shown()).toBe('one four')
  // Opened again, the row inside is still open.
  await userEvent.keyboard('{ArrowRight}')
  expect(shown()).toBe('one two three four')
})

test('from the row to its cells and back', async () => {
  const $ = await budget()
  $('#one').focus()
  expect(await press('{ArrowRight}')).toBe('name')
  expect(await press('{ArrowRight}')).toBe('sum')
  expect(await press('{ArrowLeft}{ArrowLeft}')).toBe('one')
  expect($('#one').ariaExpanded).toBe('true')
  expect(await press('{Enter}')).toBe('one')
  expect(shown()).toBe('one four')
  expect(await press('{End}')).toBe('four')
  await userEvent.keyboard('{Shift>} {/Shift}')
  expect($<HTMLInputElement>('input').checked).toBe(true)
  // Tab goes through what is in this row, and then out.
  expect(await press('{Tab}')).toBe('input')
  expect(await press('{Tab}')).toBe('pay')
  $('#one').focus()
  expect($('#pay').tabIndex).toBe(-1)
})

test('a press on the first cell opens the row, and the focus is not lost with it', async () => {
  const $ = await budget()
  $('#four td').click()
  expect(shown()).toBe('one two four five')
  $('#sum').click()
  expect($('#one').ariaExpanded).toBe('true')
  $('#two').focus()
  $('#name').click()
  expect(shown()).toBe('one four five')
  expect(here()).toBe('one')
})
