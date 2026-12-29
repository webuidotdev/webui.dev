import { describe, expect, test } from 'vite-plus/test'
import { userEvent } from 'vite-plus/test/browser'
import { hit, stage, until, wait } from '../../test/stage.ts'

// Chromium draws the tabs, dots and arrows itself, and nothing in the page stands for them. Elsewhere
// they are buttons. So the tests press the place where a person sees one.

test('a reel moves with buttons', async () => {
  const cards = '<div class="card">A</div>'.repeat(6)
  const $ = stage(`<div class="reel" id="r">${cards}</div><button command="--next" commandfor="r">→</button>`)
  $('button').click()
  await until(() => $('.reel').scrollLeft > 100)
})

test('a reel moves with the arrow keys', async () => {
  const $ = stage(
    `<div class="reel" tabindex="0" role="region" aria-label="R">${'<div class="card">A</div>'.repeat(6)}</div>`,
  )
  $('.reel').focus()
  await userEvent.keyboard('{ArrowRight}')
  await until(() => $('.reel').scrollLeft > 30)
})

test('the room for shadows does not lie over what comes below', () => {
  const $ = stage(`<div class="stack"><div class="reel"><div class="card">A</div><div class="card">B</div></div>
    <ul class="card"><li><a href="#x">First</a></li></ul></div>`)
  expect(hit($('a'))).toBe($('a'))
})

const row = (kind: string, items: string) =>
  stage(`<main style="inline-size: 360px"><div class="reel ${kind}" aria-label="R">${items}</div>
    <p><a id="link" href="#two">Two</a><button id="to" command="--scroll-into-view" commandfor="two">Two</button></p></main>`)
const press = (x: number, y: number) => {
  const { x: left, y: top } = document.querySelector('main')!.getBoundingClientRect()
  return userEvent.click(document.querySelector('main')!, { position: { x: x - left, y: y - top } })
}
const item = (name: string) => document.querySelector<HTMLElement>(`[aria-label="${name}"]`)!
/** Where an item stands from the edge that it snaps to. */
const from = (name: string) =>
  Math.abs(item(name).getBoundingClientRect().left - document.querySelector('.reel')!.getBoundingClientRect().left - 16)
const rests = async (name: string) => {
  await until(() => from(name) < 2)
  await wait(100)
  expect(from(name)).toBeLessThan(2)
}

describe('tabs', () => {
  const tabs = () =>
    row(
      'tabs',
      `<div aria-label="One" style="block-size: 60px"><a id="in-one" href="#x">1</a></div>
      <div aria-label="Two" id="two" style="block-size: 300px"><a id="in-two" href="#x">2</a></div>
      <div aria-label="Three" style="block-size: 60px">3</div>`,
    )
  /** The middle of a tab. Each is as wide as its name and 2.25rem more. */
  const tab = (index: number) => {
    const names = ['One', 'Two', 'Three', 'Four'].map((name) => {
      const word = Object.assign(document.createElement('b'), { textContent: name })
      word.style.cssText = 'position: absolute; font-weight: 550'
      document.body.append(word)
      const { width } = word.getBoundingClientRect()
      word.remove()
      return width + 36
    })
    const { left, top } = document.querySelector('.reel')!.getBoundingClientRect()
    const before = names.slice(0, index).reduce((sum, width) => sum + width, 0)
    return [left + 16 + before + names[index]! / 2, top - 22] as const
  }

  test('a press opens one, the page stays, and an event says which', async () => {
    const $ = tabs()
    const opened: (string | null)[] = []
    $('.reel').addEventListener('scrollsnapchange', (event) =>
      opened.push((event as Event & { snapTargetInline: Element }).snapTargetInline.ariaLabel),
    )
    await wait(50)
    await press(...tab(1))
    await rests('Two')
    await until(() => opened.at(-1) === 'Two')
    expect(scrollY).toBe(0)
  })

  test('arrow keys move between them, Tab goes into the open one and past the closed ones', async () => {
    const $ = tabs()
    await wait(50)
    await press(...tab(1))
    await rests('Two')
    await userEvent.keyboard('{ArrowRight}')
    await rests('Three')
    await userEvent.keyboard('{ArrowLeft}')
    await rests('Two')
    await userEvent.keyboard('{Tab}')
    expect(document.activeElement).toBe($('#in-two'))
    await userEvent.keyboard('{Tab}')
    expect(document.activeElement).toBe($('#link'))
  })

  test('a tab says which panel it opens, and Tab leaves a panel with nothing to press', async () => {
    const $ = tabs()
    await wait(50)
    await press(...tab(2))
    await rests('Three')
    const buttons = [...document.querySelectorAll('.reel-tabs > button')]
    expect(buttons.map(({ ariaControlsElements }) => ariaControlsElements![0])).toEqual(
      buttons.map(({ textContent }) => item(textContent)),
    )
    await userEvent.keyboard('{Tab}')
    // Where the browser draws the tabs, it says that itself, and goes on to the link at once.
    if (buttons.length) {
      expect(document.activeElement).toBe(item('Three'))
      await userEvent.keyboard('{Tab}')
    }
    expect(document.activeElement).toBe($('#link'))
  })

  test('the open one sets the height', async () => {
    const $ = tabs()
    await wait(100)
    const { offsetHeight } = $('.reel')
    expect(offsetHeight).toBeLessThan(120)
    await press(...tab(1))
    await until(() => $('.reel').offsetHeight > offsetHeight + 200)
  })

  test('a button and a script open one', async () => {
    const $ = tabs()
    await wait(50)
    $('#to').click()
    await rests('Two')
    item('Three').scrollIntoView({ block: 'nearest' })
    await rests('Three')
  })

  test('a swipe comes to rest at one', async () => {
    const $ = tabs()
    await wait(50)
    $('.reel').scrollBy({ left: 300, behavior: 'smooth' })
    await rests('Two')
  })

  test('they come and go with their items', async () => {
    const $ = tabs()
    await wait(50)
    const four = Object.assign(document.createElement('div'), { textContent: '4', ariaLabel: 'Four' })
    $('.reel').append(four)
    await wait(100)
    await press(...tab(3))
    await rests('Four')
    four.remove()
    await rests('Three')
  })

  test('in a stack the gap is above the open one, not twice', async () => {
    const $ =
      stage(`<div class="stack" style="gap: 20px"><div class="reel tabs" aria-label="R"><div aria-label="One">1</div>
      <div aria-label="Two">2</div></div></div>`)
    await wait(100)
    expect(item('One').getBoundingClientRect().top - $('.stack').getBoundingClientRect().top).toBeCloseTo(45 + 20, 0)
  })

  test('without the class nothing is left of them', async () => {
    const $ = tabs()
    await wait(50)
    const { top } = $('.reel').getBoundingClientRect()
    $('.reel').className = 'reel'
    await wait(100)
    expect($('.reel').getBoundingClientRect().top).toBeLessThan(top - 40)
    expect(document.querySelectorAll('[role="tab"], [role="tabpanel"], [inert]')).toHaveLength(0)
  })
})

const towns = ['A', 'B', 'C', 'D'].map((name) => `<div class="card" aria-label="${name}">${name}</div>`).join('')

test('a dot goes to its item', async () => {
  const $ = row('dots', towns)
  await wait(100)
  const { left, width, bottom } = $('.reel').getBoundingClientRect()
  // Four dots of 24 px with 4 px between them, in the middle, right under the room for shadows.
  await press(left + width / 2 - 14, bottom - 8 + 12)
  await rests('B')
})

test('arrows go there and back, and stop at the ends', async () => {
  const $ = row('arrows', towns)
  await wait(100)
  const reel = $('.reel')
  const { left, right } = reel.getBoundingClientRect()
  const { top, height } = item('A').getBoundingClientRect()
  const [back, forward] = [left + 26, right - 26]
  const end = reel.scrollWidth - reel.clientWidth
  await press(forward, top + height / 2)
  await until(() => reel.scrollLeft > 200)
  while (reel.scrollLeft < end - 1) {
    await wait(600)
    await press(forward, top + height / 2)
  }
  await wait(600)
  await press(back, top + height / 2)
  await until(() => reel.scrollLeft < end - 100)
})
