import { expect, test } from 'vite-plus/test'
import { userEvent } from 'vite-plus/test/browser'
import { next, point, stage, until, wait } from '../../test/stage.ts'

test('arrow keys move it and the output follows', async () => {
  const $ = stage('<input id="r" type="range" min="0" max="10" value="5" aria-label="R"><output for="r">5</output>')
  $('input').focus()
  await userEvent.keyboard('{ArrowRight}')
  expect($('output').textContent).toBe('6')
})

const range = async (low = 80, high = 220) => {
  const $ = stage(
    `<form><fieldset class="range" style="inline-size: 424px; padding: 0; margin: 0; border: 0"><legend>Price</legend>
    <label>From <input id="low" name="from" type="range" max="400" step="10" value="${low}"><output for="low"></output></label>
    <label>To <input id="high" name="to" type="range" max="400" step="10" value="${high}"><output for="high"></output></label>
    </fieldset></form>`,
  )
  await wait(0)
  const [from, to] = [$<HTMLInputElement>('#low'), $<HTMLInputElement>('#high')]
  return { $, from, to, box: $('fieldset') }
}

test('the knobs never pass each other, and everyone hears the right value', async () => {
  const { $, from, to } = await range(200, 220)
  const heard: string[] = []
  $('form').addEventListener('input', ({ target }) => heard.push((target as HTMLInputElement).value))
  from.focus()
  await userEvent.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}')
  expect(from.value).toBe('220')
  expect(heard.every((value) => +value <= 220)).toBe(true)
  to.focus()
  await userEvent.keyboard('{Home}')
  expect(to.value).toBe('220')
  expect($('output').textContent).toBe('220')
  expect([...new FormData($<HTMLFormElement>('form'))]).toEqual([
    ['from', '220'],
    ['to', '220'],
  ])
})

test('a press on the line moves the nearer knob', async () => {
  const { $, from, to, box } = await range()
  const line = from.getBoundingClientRect()
  expect(line).toEqual(to.getBoundingClientRect())
  const y = line.y + line.height / 2 - box.getBoundingClientRect().y - box.getBoundingClientRect().height / 2
  const changed = next('change')
  // The line is 400 long between the middles of the knobs, so one pixel is one euro.
  point('pointerdown', box, { x: 100, y, pointerType: 'mouse' })
  expect([from.value, to.value]).toEqual(['80', '300'])
  expect(document.activeElement).toBe(to)
  point('pointermove', box, { x: 140, y, pointerType: 'mouse' })
  point('pointerup', box, { x: 140, y, pointerType: 'mouse' })
  expect((await changed).target).toBe(to)
  expect(to.value).toBe('340')
  point('pointerdown', box, { x: -190, y, pointerType: 'mouse' })
  point('pointerup', box, { x: -190, y, pointerType: 'mouse' })
  expect(from.value).toBe('10')
  expect($('output').textContent).toBe('10')
})

test('a reset redraws the line', async () => {
  const { $, from, box } = await range()
  from.focus()
  await userEvent.keyboard('{Home}')
  expect(box.style.getPropertyValue('--low')).toBe('0')
  $<HTMLFormElement>('form').reset()
  await until(() => box.style.getPropertyValue('--low') === '0.2')
})

test('when both are at the end, the one that can still move lies on top', async () => {
  const { from, to } = await range(400, 400)
  const { right, y, height } = from.getBoundingClientRect()
  expect(document.elementFromPoint(right - 12, y + height / 2)).toBe(from)
  from.focus()
  await userEvent.keyboard('{Home}')
  to.focus()
  await userEvent.keyboard('{Home}')
  const { left } = from.getBoundingClientRect()
  expect(document.elementFromPoint(left + 12, y + height / 2)).toBe(to)
})
