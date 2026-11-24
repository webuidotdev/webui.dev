// The focusgroup polyfill: parsing, one Tab stop with memory, arrow keys per behavior, opt-outs
// and role inference. Keys are dispatched, so an engine with native focusgroup doesn't act too.
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest'
import { applyFocusgroup, parseFocusgroup } from '../../src/polyfills/focusgroup'

let stop: () => void
beforeAll(() => (stop = applyFocusgroup()))
afterAll(() => stop())
afterEach(() => document.body.replaceChildren())

const settle = () => new Promise((resolve) => setTimeout(resolve))

async function mount(html: string) {
  const host = document.createElement('div')
  // Static test markup, parsed in an inert document and moved in.
  host.append(...new DOMParser().parseFromString(html, 'text/html').body.childNodes)
  document.body.append(host)
  await settle()
  return host
}

function press(key: string) {
  const target = document.activeElement ?? document.body
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
}

const focused = () => (document.activeElement as HTMLElement | null)?.textContent?.trim()
const stops = (root: Element) => [...root.querySelectorAll<HTMLElement>('[tabindex="0"]')].map((node) => node.textContent?.trim())

describe('parsing', () => {
  test('behaviors bring their axis and wrapping; modifiers override them', () => {
    expect(parseFocusgroup('toolbar')).toEqual({ behavior: 'toolbar', axis: 'inline', wrap: false, memory: true })
    expect(parseFocusgroup('tablist')).toEqual({ behavior: 'tablist', axis: 'inline', wrap: true, memory: true })
    expect(parseFocusgroup('menu nowrap')).toEqual({ behavior: 'menu', axis: 'block', wrap: false, memory: true })
    expect(parseFocusgroup('wrap toolbar block nomemory')).toEqual({ behavior: 'toolbar', axis: 'block', wrap: true, memory: false })
    expect(parseFocusgroup('radiogroup')?.valueOf()).toMatchObject({ axis: 'both', wrap: true })
  })

  test('contradictions cancel out, none opts out, and no behavior means no group', () => {
    expect(parseFocusgroup('toolbar inline block wrap nowrap')).toMatchObject({ axis: 'inline', wrap: false })
    expect(parseFocusgroup('none')).toBe('none')
    expect(parseFocusgroup('wrap')).toBeNull()
    expect(parseFocusgroup(null)).toBeNull()
  })
})

describe('navigation', () => {
  test('a toolbar is one Tab stop; arrows move along it and stop at the ends', async () => {
    const root = await mount('<div focusgroup="toolbar"><button>Bold</button><button>Italic</button><button>Underline</button></div>')
    expect(stops(root)).toEqual(['Bold'])
    root.querySelector('button')!.focus()
    press('ArrowRight')
    expect(focused()).toBe('Italic')
    expect(stops(root)).toEqual(['Italic'])
    press('ArrowDown')
    expect(focused()).toBe('Italic')
    press('End')
    expect(focused()).toBe('Underline')
    press('ArrowRight')
    expect(focused()).toBe('Underline')
    press('Home')
    expect(focused()).toBe('Bold')
  })

  test('a tablist wraps, and right-to-left flips the inline arrows', async () => {
    const root = await mount('<div focusgroup="tablist" dir="rtl"><button>One</button><button>Two</button></div>')
    root.querySelector('button')!.focus()
    press('ArrowLeft')
    expect(focused()).toBe('Two')
    press('ArrowLeft')
    expect(focused()).toBe('One')
    press('ArrowRight')
    expect(focused()).toBe('Two')
  })

  test('memory brings Tab back to the last item; nomemory goes to focusgroupstart', async () => {
    const root = await mount(`
      <div id="remember" focusgroup="toolbar"><button>A</button><button>B</button></div>
      <div id="forget" focusgroup="toolbar nomemory"><button>C</button><button focusgroupstart>D</button><button>E</button></div>
      <button id="outside">Outside</button>`)
    const remember = root.querySelector('#remember')!
    const forget = root.querySelector('#forget')!
    remember.querySelector('button')!.focus()
    press('ArrowRight')
    forget.querySelector('button')!.focus()
    press('ArrowRight')
    press('ArrowRight')
    expect(focused()).toBe('E')
    root.querySelector<HTMLElement>('#outside')!.focus()
    await settle()
    expect(stops(remember)).toEqual(['B'])
    expect(stops(forget)).toEqual(['D'])
  })

  test('skips disabled items, nested groups and none subtrees, and leaves text fields their arrows', async () => {
    const root = await mount(`
      <div focusgroup="toolbar">
        <button>One</button><button disabled>Off</button>
        <span focusgroup="none"><button>Skipped</button></span>
        <input aria-label="Search" value="text">
        <div focusgroup="menu"><button>Nested</button></div>
        <button>Two</button>
      </div>`)
    const outer = root.firstElementChild!
    outer.querySelector('button')!.focus()
    press('ArrowRight')
    expect(document.activeElement?.localName).toBe('input')
    press('ArrowRight')
    expect(document.activeElement?.localName).toBe('input')
    outer.querySelector<HTMLElement>(':scope > button:last-of-type')!.focus()
    press('ArrowLeft')
    expect(document.activeElement?.localName).toBe('input')
    // Opted-out content keeps its own Tab stop.
    expect(root.querySelector('[focusgroup="none"] button')!.getAttribute('tabindex')).toBeNull()
  })

  test('a handler that prevents the key keeps focus where it is', async () => {
    const root = await mount('<div focusgroup="toolbar"><button>One</button><button>Two</button></div>')
    const first = root.querySelector('button')!
    first.addEventListener('keydown', (event) => event.preventDefault())
    first.focus()
    press('ArrowRight')
    expect(focused()).toBe('One')
  })
})

describe('roles and cleanup', () => {
  test('a generic container and its generic items get the behavior roles; authored roles stay', async () => {
    const root = await mount('<div focusgroup="tablist"><div tabindex="0">One</div><button role="link">Two</button><button>Three</button></div>')
    const list = root.firstElementChild!
    expect(list.getAttribute('role')).toBe('tablist')
    expect([...list.children].map((item) => item.getAttribute('role'))).toEqual(['tab', 'link', 'tab'])
    const nav = await mount('<nav focusgroup="menubar"><button>File</button></nav>')
    expect(nav.firstElementChild!.hasAttribute('role')).toBe(false)
    expect(nav.querySelector('button')!.hasAttribute('role')).toBe(false)
  })

  test('removing the attribute restores tabindex and roles', async () => {
    const root = await mount('<div focusgroup="listbox"><div tabindex="0">A</div><div tabindex="0">B</div></div>')
    const list = root.firstElementChild!
    expect([...list.children].map((item) => item.getAttribute('tabindex'))).toEqual(['0', '-1'])
    list.removeAttribute('focusgroup')
    await settle()
    expect(list.hasAttribute('role')).toBe(false)
    expect([...list.children].map((item) => [item.getAttribute('tabindex'), item.getAttribute('role')])).toEqual([['0', null], ['0', null]])
  })
})
