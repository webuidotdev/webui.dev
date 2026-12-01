import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { defineElement, type ActivationPolicy, type ComponentSource } from '../../src/index'
import Probe from './fixtures/probe-behavior'
import { declarations, delay, frame, probe, tick, uniqueTag } from './fixtures/probe'

afterEach(() => document.body.replaceChildren())

function defineLazy(activate: ActivationPolicy, component: ComponentSource = { setup: Probe }) {
  const El = defineElement({
    tag: uniqueTag(`x-${activate}`),
    ...declarations,
    props: { open: { type: Boolean } },
    activate,
    component,
  })
  El.define()
  const el = new El()
  el.id = uniqueTag('target')
  return { El, el, record: probe(el) }
}

function invoker(target: Element, attributes: Record<string, string>) {
  const button = document.createElement('button')
  button.textContent = 'Invoke'
  for (const [name, value] of Object.entries(attributes)) button.setAttribute(name, value)
  button.setAttribute(Object.keys(attributes)[0] ?? 'commandfor', target.id)
  return button
}

const settle = async () => {
  await tick()
  await frame()
  await tick()
}

describe('connect', () => {
  it('mounts synchronously with a direct component', () => {
    const { el, record } = defineLazy('connect')
    document.body.append(el)
    expect(record.setups).toBe(1)
    expect(record.mounts).toBe(1)
  })

  it('mounts a lazily imported behavior typed from its own schema', async () => {
    const { TypedElement } = await import('./fixtures/typed/schema')
    TypedElement.define()
    const el = document.createElement('typed-element')
    el.id = uniqueTag('typed')
    const button = invoker(el, { commandfor: '', command: '--expand' })
    document.body.append(el, button)
    expect(el.open).toBe(false)
    button.click()
    await expect.poll(() => el.open).toBe(true)
    expect(el.hasAttribute('open')).toBe(true)
  })

  it('mounts after a lazy import resolves', async () => {
    const { el, record } = defineLazy('connect', () => import('./fixtures/probe-behavior'))
    document.body.append(el)
    expect(record.setups).toBe(0)
    await expect.poll(() => record.mounts).toBe(1)
  })

  it('stops loading when disconnected, and mounts after reconnecting', async () => {
    const { el, record } = defineLazy('connect', delay(Probe, 30))
    document.body.append(el)
    el.remove()
    await new Promise((resolve) => setTimeout(resolve, 60))
    expect(record.setups).toBe(0)
    document.body.append(el)
    await expect.poll(() => record.mounts).toBe(1)
  })
})

describe('idle', () => {
  it('mounts when the browser is idle, within the 200 ms timeout', async () => {
    const { el, record } = defineLazy('idle')
    document.body.append(el)
    expect(record.setups).toBe(0)
    await expect.poll(() => record.mounts, { timeout: 1000 }).toBe(1)
  })
})

describe('visible', () => {
  it('mounts once the element comes within 200 px of the viewport', async () => {
    const { el, record } = defineLazy('visible')
    const spacer = document.createElement('div')
    spacer.style.blockSize = '400vh'
    el.textContent = 'Far away'
    document.body.append(spacer, el)
    await settle()
    expect(record.setups).toBe(0)
    el.scrollIntoView()
    await expect.poll(() => record.mounts).toBe(1)
    scrollTo(0, 0)
  })
})

describe('interest', () => {
  it('stays dormant until the pointer enters the host', async () => {
    // Park the real pointer on a node of its own first: a pointer left over from an earlier test
    // could rest where the element renders, and pointerenter would fire without a hover.
    const parking = document.createElement('div')
    parking.textContent = 'Parking'
    document.body.append(parking)
    await userEvent.hover(parking)
    const { el, record } = defineLazy('interest')
    el.textContent = 'Hover me'
    document.body.append(el)
    await settle()
    expect(record.setups).toBe(0)
    await userEvent.hover(el)
    await expect.poll(() => record.mounts).toBe(1)
  })

  it('wakes on focus inside the host', async () => {
    const { el, record } = defineLazy('interest')
    const input = document.createElement('input')
    input.setAttribute('aria-label', 'Field')
    el.append(input)
    document.body.append(el)
    input.focus()
    await expect.poll(() => record.mounts).toBe(1)
  })

  it('wakes when the pointer enters an invoker that targets it', async () => {
    const { el, record } = defineLazy('interest')
    const button = invoker(el, { interestfor: '' })
    document.body.append(button, el)
    await userEvent.hover(button)
    await expect.poll(() => record.mounts).toBe(1)
  })

  it('wakes on focus of a command invoker', async () => {
    const { el, record } = defineLazy('interest')
    const button = invoker(el, { commandfor: '', command: '--x' })
    document.body.append(button, el)
    button.focus()
    await expect.poll(() => record.mounts).toBe(1)
  })

  it('wakes on the interest event and replays it', async () => {
    const { el, record } = defineLazy('interest')
    document.body.append(el)
    el.dispatchEvent(new Event('interest'))
    expect(record.mounts).toBe(1)
    expect(record.events.map((event) => event.type)).toEqual(['interest'])
  })
})

describe('open', () => {
  it('mounts when the open prop becomes true', () => {
    const { el, record } = defineLazy('open')
    document.body.append(el)
    expect(record.setups).toBe(0)
    el.setAttribute('open', '')
    expect(record.mounts).toBe(1)
  })

  it('mounts at connect when already open', () => {
    const { el, record } = defineLazy('open')
    ;(el as unknown as { open: boolean }).open = true
    document.body.append(el)
    expect(record.mounts).toBe(1)
  })

  it('mounts on beforetoggle of a popover host and delivers the toggle events', async () => {
    const { el, record } = defineLazy('open')
    el.setAttribute('popover', 'manual')
    document.body.append(el)
    expect(record.setups).toBe(0)
    el.showPopover()
    expect(record.mounts).toBe(1)
    await expect.poll(() => record.events.map((event) => event.type)).toEqual(['beforetoggle', 'toggle'])
    el.hidePopover()
  })
})

describe('queued commands and events', () => {
  it('replays a command that arrived while the component was loading', async () => {
    const { el, record } = defineLazy('interest', delay(Probe, 40))
    const button = invoker(el, { commandfor: '', command: '--x' })
    button.dataset.detent = 'large'
    document.body.append(el, button)
    // A synthetic click skips the hover that would already wake the element through its invoker.
    button.click()
    expect(record.setups).toBe(0)
    await expect.poll(() => record.x.length).toBe(1)
    const [event] = record.x
    expect(event!.source).toBe(button)
    expect((event!.source as HTMLElement).dataset.detent).toBe('large')
    expect(record.commands.length).toBe(1)
  })

  it('starts loading on hover over the invoker, before the click', async () => {
    const { el, record } = defineLazy('interest', delay(Probe, 40))
    const button = invoker(el, { commandfor: '', command: '--x' })
    document.body.append(el, button)
    await userEvent.click(button)
    await expect.poll(() => record.x.length).toBe(1)
    expect(record.x[0]!.source).toBe(button)
  })

  it('wakes every lazy policy on a command', async () => {
    const { el, record } = defineLazy('visible')
    const spacer = document.createElement('div')
    spacer.style.blockSize = '400vh'
    document.body.append(spacer, el)
    await settle()
    expect(record.setups).toBe(0)
    el.dispatchEvent(new CommandEvent('command', { command: '--x' }))
    expect(record.x.length).toBe(1)
  })

  it('replays toggle events queued during a lazy load, in order', async () => {
    const { el, record } = defineLazy('open', delay(Probe, 40))
    el.setAttribute('popover', 'manual')
    document.body.append(el)
    el.showPopover()
    expect(record.setups).toBe(0)
    await expect.poll(() => record.events.map((event) => event.type)).toEqual(['beforetoggle', 'toggle'])
    expect((record.events[0] as ToggleEvent).newState).toBe('open')
    el.hidePopover()
  })

  it('queues method calls until the component has loaded', async () => {
    const { el } = defineLazy('interest', delay(Probe, 20))
    document.body.append(el)
    const result = (el as unknown as { echo(value: unknown): unknown }).echo('later')
    expect(result).toBeInstanceOf(Promise)
    await expect(result).resolves.toBe('later')
  })
})
