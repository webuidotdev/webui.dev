import { type MockInstance, afterEach, beforeEach, expect, test, vi } from 'vite-plus/test'
import { cdp, server, userEvent } from 'vite-plus/test/browser'
import { stage, wait } from '../../test/stage.ts'
import { play } from './sound.ts'

let start: MockInstance<AudioBufferSourceNode['start']>
beforeEach(() => {
  start = vi.spyOn(AudioBufferSourceNode.prototype, 'start')
})
afterEach(() => vi.restoreAllMocks())

/** What was played since the last look: which file, from where in it, and how loud. */
const heard = () => {
  const all = start.mock.calls.map(([, from], i) => ({
    file: (start.mock.contexts[i] as AudioBufferSourceNode).buffer,
    from: from!,
  }))
  start.mockClear()
  return all
}

/** Puts markup on the page and waits until its sounds are there. */
async function loud(html: string, ...names: string[]) {
  const $ = stage(`<main style="--sound: 0.2">${html}</main>`)
  const main = $('main')
  // The browser allows sound only after the person did something.
  await userEvent.keyboard('{Shift}')
  for (const name of names) await expect.poll(() => play(name, main)).toBeTruthy()
  // What follows a sound at once is the same press.
  await wait(50)
  heard()
  return $
}

/** A file with a click at each of these seconds. */
function file(length: number, clicks: number[]) {
  const rate = 8000
  const bytes = length * rate * 2
  const header = [
    0x46464952,
    36 + bytes,
    0x45564157,
    0x20746d66,
    16,
    0x10001,
    rate,
    rate * 2,
    0x100002,
    0x61746164,
    bytes,
  ]
  const data = new DataView(new ArrayBuffer(44 + bytes))
  header.forEach((word, i) => data.setUint32(i * 4, word, true))
  for (const at of clicks)
    for (let i = 0; i < 80; i++) data.setInt16(44 + 2 * Math.round(at * rate + i), i % 4 < 2 ? 9000 : -9000, true)
  return URL.createObjectURL(new Blob([data], { type: 'audio/wav' }))
}

test('is silent until CSS gives it a volume', async () => {
  const $ = stage('<button>A</button>')
  await userEvent.click($('button'))
  await wait(100)
  await userEvent.click($('button'))
  expect(heard()).toEqual([])
})

test('a press is heard on the way down and on the way up, and both are the same take', async () => {
  const $ = await loud('<button>A</button>', 'press')
  await userEvent.click($('button'))
  const [down, up] = heard()
  expect(up!.file).toBe(down!.file)
  // A take begins at a full second, its way up 0.2 s later.
  expect(down!.from % 1).toBeLessThan(0.2)
  expect(up!.from - Math.floor(down!.from)).toBeGreaterThanOrEqual(0.2)
  expect(up!.from - Math.floor(down!.from)).toBeLessThan(1)
})

test('it is never the same take twice in a row, and every take has its turn', async () => {
  await loud('', 'press')
  for (let i = 0; i < 40; i++) await play('press', document.querySelector('main')!)
  const takes = heard().map(({ from }) => Math.floor(from))
  expect(takes).toHaveLength(40)
  expect(takes.some((take, i) => take === takes[i - 1])).toBe(false)
  expect(new Set(takes).size).toBe(6)
})

test('keys sound as a finger does: Space and Enter, once however long they are held', async () => {
  const $ = await loud('<button>A</button><a href="#a">B</a><input type="checkbox">', 'press', 'on')
  $('button').focus()
  for (const key of ['{Enter}', '[Space]']) {
    await userEvent.keyboard(key)
    expect(heard()).toHaveLength(2)
  }
  await userEvent.keyboard('{Enter>3/}')
  expect(heard()).toHaveLength(2)
  // Space on a link scrolls, Enter on a checkbox sends the form.
  $('a').focus()
  await userEvent.keyboard('[Space]')
  $('input').focus()
  await userEvent.keyboard('{Enter}')
  expect(heard()).toEqual([])
})

test('a switch sounds different when it goes on and off, also by its label', async () => {
  const $ = await loud('<label><input type="checkbox" role="switch"> <span>A</span></label>', 'on', 'off')
  await userEvent.click($('input'))
  const on = heard()
  await wait(50)
  await userEvent.click($('span'))
  const off = heard()
  expect([on.length, off.length]).toEqual([2, 2])
  expect(on[0]!.file).not.toBe(off[0]!.file)
})

test('what is disabled, a text field and its label stay silent', async () => {
  const $ = await loud(
    '<button aria-disabled="true">A</button><label><span>Name</span> <input></label><p>Text</p>',
    'press',
  )
  await userEvent.click($('button'), { force: true })
  for (const each of ['span', 'input', 'p']) await userEvent.click($(each))
  await userEvent.keyboard('Maya ')
  expect(heard()).toEqual([])
})

test('a slider with a few steps clicks at each of them, a smooth one does not', async () => {
  const $ = await loud('<input id="few" type="range" max="5"><input id="many" type="range">', 'tick')
  $('#few').focus()
  await userEvent.keyboard('{ArrowRight}')
  expect(heard()).toHaveLength(1)
  $('#many').focus()
  await userEvent.keyboard('{ArrowRight}')
  expect(heard()).toEqual([])
})

test('a row that moves on ticks after a key, and not after a script', async () => {
  const $ = await loud(
    '<ol drag-sort><li><button part="handle">A</button></li><li id="b"><button part="handle">B</button></li></ol>',
    'tick',
  )
  await wait(1000)
  $('ol').dispatchEvent(new Event('reorder', { bubbles: true }))
  expect(heard()).toEqual([])
  $('button').focus()
  await userEvent.keyboard('{ArrowDown}')
  expect(heard()).toHaveLength(1)
})

test('a form that can not be sent says so once, however many fields are wrong', async () => {
  const $ = await loud('<form><input required><input required><button>Send</button></form>', 'press', 'error')
  await userEvent.click($('button'))
  await expect.poll(() => start.mock.calls.length).toBe(3)
  await wait(100)
  const all = heard()
  await play('error', $('main'))
  expect(all).toHaveLength(3)
  expect(all[2]!.file).toBe(heard()[0]!.file)
})

test('a script makes no sound', async () => {
  const $ = await loud('<button>A</button>', 'press', 'tick')
  await wait(1000)
  $('button').click()
  expect(heard()).toEqual([])
})

test('any element can have a recording of its own, or none', async () => {
  const one = file(0.5, [0])
  const two = file(3, [1, 1.2, 2, 2.2])
  const $ = await loud(
    `<button id="one" style="--sound-press: url(${one})">A</button>
     <button id="two" style="--sound-press: url('${two}')">B</button>
     <button id="none" style="--sound-press: none">C</button>`,
  )
  for (const id of ['#one', '#two']) await expect.poll(() => play('press', $(id))).toBeTruthy()
  await wait(50)
  heard()

  // One sound in the file is played as it is, and there is nothing to hear on the way up.
  await userEvent.click($('#one'))
  expect(heard().map(({ from }) => from)).toEqual([0])
  await userEvent.click($('#two'))
  await userEvent.click($('#two'))
  const takes = heard().map(({ from }) => Math.round(from * 10) / 10)
  expect(new Set(takes)).toEqual(new Set([1, 1.2, 2, 2.2]))
  await userEvent.click($('#none'))
  expect(heard()).toEqual([])
})

test('volume and pitch come from CSS, and the volume has a limit', async () => {
  const $ = await loud('<button style="--sound: 7; --sound-pitch: 1.5">A</button>', 'press')
  const connect = vi.spyOn(GainNode.prototype, 'connect')
  await userEvent.click($('button'))
  expect((connect.mock.contexts[0] as GainNode).gain.value).toBe(1)
  expect((start.mock.contexts[0] as AudioBufferSourceNode).playbackRate.value).toBe(1.5)
})

test.runIf(server.browser === 'chromium')('a finger that scrolls is silent, a tap is not', async () => {
  const $ = await loud(
    '<button style="block-size: 200px; inline-size: 200px">A</button><div style="block-size: 300vh">',
    'press',
  )
  const frame = window.frameElement?.getBoundingClientRect() ?? { x: 0, y: 0 }
  const box = $('button').getBoundingClientRect()
  const touch = (type: string, y = 0) =>
    (cdp() as unknown as { send: (name: string, data: unknown) => Promise<void> }).send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x: frame.x + box.x + 100, y: frame.y + box.y + 150 + y }],
    })
  await touch('touchStart')
  await touch('touchEnd')
  await expect.poll(() => start.mock.calls.length).toBe(2)
  heard()

  let canceled = false
  document.addEventListener('pointercancel', () => (canceled = true), { once: true })
  void touch('touchStart')
  void touch('touchMove', -40)
  await touch('touchMove', -80)
  await touch('touchEnd')
  expect(canceled).toBe(true)
  await wait(100)
  expect(heard()).toEqual([])
})
