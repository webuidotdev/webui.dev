import { afterEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import { watch } from '../../src/reactivity'
import { defineElement } from '../../src/index'
import Probe from './fixtures/probe-behavior'
import { contextOf, declarations, probe, tick, uniqueTag } from './fixtures/probe'

afterEach(() => {
  document.body.replaceChildren()
  vi.restoreAllMocks()
})

function mountProbe(extra: Partial<Parameters<typeof defineElement>[0]> = {}) {
  const El = defineElement({ tag: uniqueTag('x-ctx'), ...declarations, component: { setup: Probe }, ...extra })
  El.define()
  const el = new El()
  el.id = uniqueTag('target')
  document.body.append(el)
  return { El, el, context: contextOf(el), record: probe(el) }
}

describe('dispatch', () => {
  it('dispatches custom names as bubbling, composed CustomEvents', () => {
    const { el, context } = mountProbe()
    const seen: CustomEvent[] = []
    document.addEventListener('thingchange', (event) => seen.push(event as CustomEvent), { once: true })
    const result = context.dispatch('thingchange', { detail: { value: 1 } })
    expect(result).toBe(true)
    expect(seen.length).toBe(1)
    const [event] = seen
    expect(event).toBeInstanceOf(CustomEvent)
    expect(event!.target).toBe(el)
    expect(event!.bubbles).toBe(true)
    expect(event!.composed).toBe(true)
    expect(event!.cancelable).toBe(false)
    expect(event!.detail).toEqual({ value: 1 })
  })

  it('returns false when a cancelable intent event is canceled', () => {
    const { el, context } = mountProbe()
    el.addEventListener('thingchange', (event) => event.preventDefault(), { once: true })
    expect(context.dispatch('thingchange', { detail: { value: 2 }, cancelable: true })).toBe(false)
  })

  it('dispatches native names only with the native event and its flags', () => {
    const { el, context } = mountProbe()
    const onDocument = vi.fn()
    const onHost = vi.fn()
    document.addEventListener('toggle', onDocument)
    el.addEventListener('toggle', onHost)
    const event = new ToggleEvent('toggle', { oldState: 'closed', newState: 'open' })
    context.dispatch('toggle', { event })
    document.removeEventListener('toggle', onDocument)
    expect(onHost).toHaveBeenCalledWith(event)
    expect(onDocument).not.toHaveBeenCalled()
    expect(event.bubbles).toBe(false)

    expect(() => context.dispatch('toggle')).toThrow(TypeError)
    expect(() => context.dispatch('change', { detail: 1 })).toThrow(/native event/)
    expect(() => context.dispatch('toggle', { event: new Event('close') })).toThrow(TypeError)
  })
})

describe('states', () => {
  it('toggles host :state() through ElementInternals, never attributes', () => {
    const { el, context } = mountProbe()
    const style = new CSSStyleSheet()
    style.replaceSync(`${el.localName}:state(open) { opacity: 0.5; }`)
    document.adoptedStyleSheets.push(style)
    try {
      expect(context.state('open')).toBe(false)
      expect(context.state('open', true)).toBe(true)
      expect(el.matches(':state(open)')).toBe(true)
      expect(context.state('open')).toBe(true)
      expect(getComputedStyle(el).opacity).toBe('0.5')
      expect(el.attributes.length).toBe(1) // only the id
      context.state('side-top', true)
      expect(el.matches(':state(side-top)')).toBe(true)
      context.state('open', false)
      expect(el.matches(':state(open)')).toBe(false)
    } finally {
      document.adoptedStyleSheets.splice(document.adoptedStyleSheets.indexOf(style), 1)
    }
  })

  it('warns in dev about undeclared states, once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { context, El } = mountProbe()
    context.state('undeclared', true)
    context.state('undeclared', false)
    expect(warn).toHaveBeenCalledTimes(1)
    expect(String(warn.mock.calls[0]![0])).toContain(`[${El.tag}] state "undeclared"`)
  })
})

describe('host styles', () => {
  it('writes variables and properties into a per-instance :host rule', () => {
    const { el, context } = mountProbe()
    const sheets = el.shadowRoot!.adoptedStyleSheets.length
    context.setVar('--gap', '12px')
    context.hostStyle('opacity', '0.5')
    expect(getComputedStyle(el).getPropertyValue('--gap').trim()).toBe('12px')
    expect(getComputedStyle(el).opacity).toBe('0.5')
    expect(el.hasAttribute('style')).toBe(false)
    expect(el.shadowRoot!.adoptedStyleSheets.length).toBe(sheets + 1)

    context.setVar('--gap', '4px')
    expect(getComputedStyle(el).getPropertyValue('--gap').trim()).toBe('4px')
    expect(el.shadowRoot!.adoptedStyleSheets.length).toBe(sheets + 1)

    context.setVar('--gap', null)
    context.hostStyle('opacity', null)
    expect(getComputedStyle(el).getPropertyValue('--gap')).toBe('')
    expect(getComputedStyle(el).opacity).toBe('1')
  })

  it('keeps each instance separate and lets author styles win', () => {
    const { El, context } = mountProbe()
    const other = new El()
    document.body.append(other)
    context.setVar('--gap', '9px')
    context.hostStyle('opacity', '0.25')
    expect(getComputedStyle(other).getPropertyValue('--gap')).toBe('')
    const el = context.host
    el.style.opacity = '0.75'
    expect(getComputedStyle(el).opacity).toBe('0.75')
  })
})

describe('slots', () => {
  it('tracks assigned elements through slotchange', async () => {
    const { el, context } = mountProbe({
      slots: ['footer'],
      template: ({ el: create, slot }) => [slot(), create('div', { part: 'end' }, slot('footer'))],
    })
    const all = context.slotted()
    const footer = context.slotted('footer')
    expect(all.value).toEqual([])
    const changes = vi.fn()
    const stop = watch(all, changes)

    const first = document.createElement('p')
    const note = document.createElement('small')
    note.slot = 'footer'
    el.append(first, note)
    await expect.poll(() => all.value).toEqual([first])
    expect(footer.value).toEqual([note])
    expect(changes).toHaveBeenCalledTimes(1)

    first.remove()
    await expect.poll(() => all.value).toEqual([])
    stop()
    expect(context.slotted()).toBe(all)
  })
})

describe('commands', () => {
  it('receives a custom command from a real invoker button', async () => {
    const { el, record } = mountProbe()
    const button = document.createElement('button')
    button.textContent = 'Expand'
    button.setAttribute('commandfor', el.id)
    button.setAttribute('command', '--x')
    button.dataset.detent = 'large'
    document.body.append(button)

    await userEvent.click(button)
    expect(record.x.length).toBe(1)
    const [event] = record.x
    expect(event).toBeInstanceOf(CommandEvent)
    expect(event!.command).toBe('--x')
    expect(event!.source).toBe(button)
    expect((event!.source as HTMLElement).dataset.detent).toBe('large')

    button.setAttribute('command', '--y')
    await userEvent.click(button)
    expect(record.x.length).toBe(1)
    expect(record.commands.map((command) => command.command)).toEqual(['--x', '--y'])
  })

  it('stops delivering after the handler is removed', () => {
    const { el, context } = mountProbe()
    const handler = vi.fn()
    const remove = context.onCommand('--y', handler)
    el.dispatchEvent(new CommandEvent('command', { command: '--y' }))
    remove()
    el.dispatchEvent(new CommandEvent('command', { command: '--y' }))
    expect(handler).toHaveBeenCalledTimes(1)
  })

  it('reports a throwing handler and keeps delivering to the others', () => {
    const { el, context, record } = mountProbe()
    const errors: unknown[] = []
    const onError = (event: ErrorEvent) => {
      errors.push(event.error)
      event.preventDefault()
    }
    window.addEventListener('error', onError)
    context.onCommand('--x', () => {
      throw new Error('handler failed')
    })
    context.onCommand('--x', () => {})
    el.dispatchEvent(new CommandEvent('command', { command: '--x' }))
    window.removeEventListener('error', onError)
    expect(errors.length).toBe(1)
    expect(record.x.length).toBe(1)
  })
})

describe('methods', () => {
  it('calls the exposed implementation', () => {
    const { el } = mountProbe()
    expect((el as unknown as { echo(value: unknown): unknown }).echo(5)).toBe(5)
  })

  it('throws for a disconnected element', async () => {
    const { el } = mountProbe()
    el.remove()
    await tick()
    expect(() => (el as unknown as { echo(value: unknown): unknown }).echo(1)).toThrow(/connected/)
  })
})

describe('warn', () => {
  it('prefixes dev warnings with the tag', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { context, El } = mountProbe()
    context.warn('Missing a panel')
    expect(warn).toHaveBeenCalledWith(`[${El.tag}] Missing a panel`)
  })
})

describe('anatomy', () => {
  it('warns in dev when a required part is missing', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { El } = mountProbe({
      anatomy: [
        { part: 'panel', selector: ':scope > [data-part=panel]', required: true },
        { part: 'handle', selector: ':scope > [data-part=handle]', multiple: false },
      ],
    })
    await tick()
    const messages = warn.mock.calls.map((call) => String(call[0]))
    expect(messages).toContain(`[${El.tag}] missing required part "panel" (:scope > [data-part=panel])`)
    expect(messages.some((message) => message.includes('"handle"'))).toBe(false)
  })
})
