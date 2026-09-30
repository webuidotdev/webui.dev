// Runtime APIs beyond the basic lifecycle: named lists, the role attribute, Pattern C container
// events, preload, wake-ups, form-disabled, clean value writes, internals before mount,
// reconnects and invoker defaults.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import { defineComponent } from 'vue'
import { defineElement, internalsOf, useElement, type ElementContext, type ReconnectKind } from '../../src/index'
import { frame, tick, uniqueTag } from './fixtures/probe'

afterEach(() => {
  document.body.replaceChildren()
  vi.restoreAllMocks()
})

/** A component that runs `setup(context)` and renders nothing. */
function component(setup: (context: ElementContext) => void) {
  return defineComponent({
    setup() {
      setup(useElement())
      return () => null
    },
  })
}

describe('named lists', () => {
  it('accepts { name: description } records for commands, states and timelines', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const seen: string[] = []
    const El = defineElement({
      tag: uniqueTag('x-named'),
      commands: { '--go': 'Goes.' },
      states: { busy: 'Working.', 'side-*': 'A side.' },
      timelines: { '--track': 'Progress.' },
      component: component(({ state, onCommand }) => {
        state('busy', true)
        state('side-top', true)
        onCommand('--go', () => seen.push('go'))
      }),
    })
    El.define()
    const el = new El()
    el.id = uniqueTag('named')
    const button = document.createElement('button')
    button.setAttribute('commandfor', el.id)
    button.setAttribute('command', '--go')
    document.body.append(el, button)
    button.click()
    await tick()
    expect(seen).toEqual(['go'])
    expect(el.matches(':state(busy)')).toBe(true)
    // Declared through the record: no dev warnings about undeclared states or commands.
    expect(warn.mock.calls.flat().join(' ')).not.toMatch(/not declared/)
  })
})

describe('roleAttribute', () => {
  it('writes the default role as an attribute at connect when missing, and takes it back on removal', async () => {
    const El = defineElement({ tag: uniqueTag('x-role'), role: 'menu', roleAttribute: true })
    El.define()
    const el = new El()
    document.body.append(el)
    expect(el.getAttribute('role')).toBe('menu')
    el.remove()
    await tick()
    expect(el.hasAttribute('role')).toBe(false)

    const authored = new El()
    authored.setAttribute('role', 'listbox')
    document.body.append(authored)
    expect(authored.getAttribute('role')).toBe('listbox')
    authored.remove()
    await tick()
    expect(authored.getAttribute('role')).toBe('listbox')
  })

  it('keeps the attribute through a move in the same task', async () => {
    const El = defineElement({ tag: uniqueTag('x-role'), role: 'menu', roleAttribute: true })
    El.define()
    const el = new El()
    const other = document.createElement('div')
    document.body.append(el, other)
    other.append(el)
    await tick()
    expect(el.getAttribute('role')).toBe('menu')
  })
})

describe('activation info and container events', () => {
  it('records the container toggles between connect and a lazy mount (Pattern C)', async () => {
    let activation: ElementContext['activation'] | undefined
    let resolve!: () => void
    const loaded = new Promise<void>((done) => (resolve = done))
    const El = defineElement({
      tag: uniqueTag('x-inside'),
      container: true,
      component: async () => {
        await loaded
        return component((context) => (activation = context.activation))
      },
    })
    El.define()
    const dialog = document.createElement('div')
    dialog.popover = 'manual'
    const el = new El()
    dialog.append(el)
    document.body.append(dialog)
    const before = performance.now()
    dialog.showPopover()
    await tick()
    resolve()
    await expect.poll(() => activation).toBeDefined()
    const types = activation!.containerEvents.map((event) => `${event.type}:${(event as ToggleEvent).newState}`)
    expect(types).toEqual(['beforetoggle:open', 'toggle:open'])
    expect(activation!.requested).toBeLessThanOrEqual(before)
    expect(activation!.mounted).toBeGreaterThanOrEqual(activation!.requested)
    dialog.hidePopover()
  })

  it('records nothing without `container`', async () => {
    let activation: ElementContext['activation'] | undefined
    const El = defineElement({ tag: uniqueTag('x-plain'), component: component((context) => (activation = context.activation)) })
    El.define()
    document.body.append(new El())
    expect(activation?.containerEvents).toEqual([])
  })
})

describe('preload', () => {
  it('loads a lazy component without mounting, so activation mounts in the same task', async () => {
    let setups = 0
    const load = vi.fn(async () => component(() => setups++))
    const El = defineElement({ tag: uniqueTag('x-preload'), activate: 'interest', component: load })
    El.define()
    await El.preload()
    await El.preload()
    expect(load).toHaveBeenCalledTimes(1)
    expect(setups).toBe(0)
    const el = new El()
    document.body.append(el)
    // A routed event wakes it: the component is cached, so the mount is synchronous.
    el.dispatchEvent(new Event('beforetoggle'))
    expect(setups).toBe(1)
  })

  it('waits for an idle moment with `idle`, and a failed import can be retried', async () => {
    let fail = true
    const El = defineElement({
      tag: uniqueTag('x-preload'),
      component: async () => {
        if (fail) throw new Error('offline')
        return component(() => {})
      },
    })
    await expect(El.preload({ idle: true })).rejects.toThrow('offline')
    fail = false
    await expect(El.preload({ idle: true })).resolves.toBeUndefined()
  })
})

describe('wake-ups', () => {
  it("'interest' also wakes on a press of an invoker (a pointer resting on it sends no pointerover)", async () => {
    let setups = 0
    const El = defineElement({ tag: uniqueTag('x-interest'), activate: 'interest', component: component(() => setups++) })
    El.define()
    const el = new El()
    el.id = uniqueTag('target')
    const button = document.createElement('button')
    button.setAttribute('interestfor', el.id)
    document.body.append(el, button)
    button.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }))
    expect(setups).toBe(1)
  })

  it("'visible' also wakes on focus inside, far from the viewport", async () => {
    let setups = 0
    const El = defineElement({ tag: uniqueTag('x-visible'), activate: 'visible', component: component(() => setups++) })
    El.define()
    const spacer = document.createElement('div')
    spacer.style.height = '5000px'
    const el = new El()
    const button = document.createElement('button')
    button.textContent = 'Far away'
    el.append(button)
    document.body.append(spacer, el)
    await frame()
    await frame()
    expect(setups).toBe(0)
    button.focus({ preventScroll: true })
    expect(setups).toBe(1)
  })
})

describe('form hooks', () => {
  function defineField(setup: (context: ElementContext) => void) {
    const El = defineElement({
      tag: uniqueTag('x-field'),
      formAssociated: true,
      props: { value: { type: String, default: '' } },
      component: component(setup),
    })
    El.define()
    return El
  }

  it('onFormDisabled follows a disabled fieldset and the own attribute', async () => {
    const seen: boolean[] = []
    const El = defineField(({ onFormDisabled }) => onFormDisabled((disabled) => seen.push(disabled)))
    const fieldset = document.createElement('fieldset')
    const el = new El()
    fieldset.append(el)
    document.body.append(fieldset)
    fieldset.disabled = true
    fieldset.disabled = false
    el.setAttribute('disabled', '')
    expect(seen).toEqual([true, false, true])
  })

  it('setValue({ dirty: false }) keeps the value attribute in charge', async () => {
    const El = defineField(({ setValue }) => setValue('normalized', { dirty: false }))
    const el = new El()
    el.setAttribute('value', 'raw')
    document.body.append(el)
    const field = el as HTMLElement & { value: string }
    expect(field.value).toBe('normalized')
    el.setAttribute('value', 'next')
    expect(field.value).toBe('next')

    const Dirty = defineField(({ setValue }) => setValue('typed'))
    const typed = new Dirty() as HTMLElement & { value: string }
    document.body.append(typed)
    typed.setAttribute('value', 'ignored')
    expect(typed.value).toBe('typed')
  })
})

describe('internalsOf', () => {
  it('reaches the internals before the component mounts', () => {
    const El = defineElement({ tag: uniqueTag('x-internals'), states: ['pressing'], activate: 'open', component: component(() => {}) })
    El.define()
    const el = new El()
    const internals = internalsOf(el)
    expect(internals).toBeInstanceOf(ElementInternals)
    internals!.states.add('pressing')
    document.body.append(el)
    expect(el.matches(':state(pressing)')).toBe(true)
    expect(internalsOf(document.createElement('div'))).toBeUndefined()
  })
})

describe('onReconnect', () => {
  it('reports a same-task reinsertion and a moveBefore() while the component stays mounted', async () => {
    const kinds: ReconnectKind[] = []
    let setups = 0
    const El = defineElement({
      tag: uniqueTag('x-reconnect'),
      component: component(({ onReconnect }) => {
        setups++
        onReconnect((kind) => kinds.push(kind))
      }),
    })
    El.define()
    const el = new El()
    const other = document.createElement('div')
    document.body.append(el, other)
    other.append(el)
    await tick()
    expect(kinds).toEqual(['insert'])
    if ('moveBefore' in Element.prototype) {
      document.body.moveBefore(el, null)
      expect(kinds).toEqual(['insert', 'move'])
    }
    expect(setups).toBe(1)
  })
})

describe('invokerDefaults', () => {
  it('fills in ARIA on invokers at connect, before a lazy component loads', async () => {
    const El = defineElement({
      tag: uniqueTag('x-toggle'),
      commands: ['--toggle'],
      activate: 'interest',
      invokerDefaults: { '--toggle': { 'aria-pressed': 'false' }, 'toggle-popover': { 'aria-expanded': 'false' } },
      component: () => new Promise(() => {}),
    })
    El.define()
    const el = new El()
    el.id = uniqueTag('toggle')
    const toggle = document.createElement('button')
    toggle.setAttribute('commandfor', el.id)
    toggle.setAttribute('command', '--toggle')
    const authored = document.createElement('button')
    authored.setAttribute('commandfor', el.id)
    authored.setAttribute('command', '--toggle')
    authored.setAttribute('aria-pressed', 'true')
    const opener = document.createElement('button')
    opener.setAttribute('popovertarget', el.id)
    const other = document.createElement('button')
    other.setAttribute('commandfor', el.id)
    other.setAttribute('command', '--other')
    document.body.append(toggle, authored, opener, other, el)
    expect(toggle.getAttribute('aria-pressed')).toBe('false')
    expect(authored.getAttribute('aria-pressed')).toBe('true')
    expect(opener.getAttribute('aria-expanded')).toBe('false')
    expect(other.hasAttribute('aria-pressed')).toBe(false)
  })
})

describe('template typing', () => {
  it('builds nested templates with el() (typed as HTMLElement, independent of the tag map)', async () => {
    const El = defineElement({
      tag: uniqueTag('x-template'),
      template: ({ el, slot }) => [el('button', { part: 'trigger' }, el('span', { part: 'value' })), slot()],
    })
    El.define()
    const el = new El()
    document.body.append(el)
    expect(el.shadowRoot?.querySelector('[part=trigger] > [part=value]')).not.toBeNull()
    await userEvent.click(document.body)
  })
})
