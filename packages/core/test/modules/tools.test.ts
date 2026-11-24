import { afterEach, describe, expect, it, vi } from 'vitest'
import { destroy, init, isSupported, registerTool, type RegisterToolOptions, type ToolDefinition } from '../../src/modules/tools'
import { cleanup, h } from '../controllers/overlay/harness'

/**
 * `document.modelContext` as the specification describes it: names are validated and unique, the
 * promise rejects on a refusal, and aborting the signal unregisters. No test engine ships it yet.
 */
function installRegistry() {
  const tools = new Map<string, ToolDefinition<never>>()
  const register = vi.fn(async (tool: ToolDefinition<never>, options: RegisterToolOptions = {}) => {
    if (typeof tool.inputSchema === 'string') throw new TypeError('inputSchema is not an object')
    if (!/^[\w.-]{1,128}$/.test(tool.name) || !tool.description) throw new DOMException('invalid tool', 'InvalidStateError')
    if (tools.has(tool.name)) throw new DOMException(`duplicate tool name: ${tool.name}`, 'InvalidStateError')
    options.signal?.throwIfAborted()
    tools.set(tool.name, tool)
    options.signal?.addEventListener('abort', () => tools.delete(tool.name), { once: true })
  })
  Object.defineProperty(document, 'modelContext', { configurable: true, value: { registerTool: register } })
  const call = (name: string) => tools.get(name)?.execute({} as never, { signal: new AbortController().signal })
  return { tools, registerTool: register, call, names: () => [...tools.keys()] }
}

/**
 * True in a browser with its own registry: Chromium, behind the switch vitest.config.ts turns on.
 * Read before any test installs the stand-in above.
 */
const native = 'modelContext' in document

interface NativeTool {
  name: string
  description: string
  annotations: Record<string, boolean> | null
}

/** The page side of the browser's registry, which in-page agents and tests use. */
const browserRegistry = () =>
  (
    document as unknown as {
      modelContext: { getTools(): Promise<NativeTool[]>; executeTool(tool: NativeTool, input: object | string): Promise<string | null> }
    }
  ).modelContext

/** Lets mutation records and registration promises settle. */
const settle = () => new Promise((resolve) => setTimeout(resolve))

function control(name: string, attributes: Record<string, string | boolean> = {}) {
  const button = h('button', { 'data-tool-name': name, 'data-tool-description': `Run ${name}`, ...attributes }, name)
  const clicked = vi.fn()
  button.addEventListener('click', clicked)
  return { button, clicked }
}

afterEach(() => {
  destroy()
  cleanup()
  Reflect.deleteProperty(document, 'modelContext')
  vi.restoreAllMocks()
})

describe('webui.dev/tools without a registry', () => {
  it.skipIf(native)('does nothing where document.modelContext is missing', () => {
    const observe = vi.spyOn(MutationObserver.prototype, 'observe')
    document.body.append(control('open-cart').button)
    expect(isSupported()).toBe(false)
    expect(init()).toBe(destroy)
    expect(observe).not.toHaveBeenCalled()
    const execute = vi.fn()
    const unregister = registerTool({ name: 'ping', description: 'Ping', execute })
    expect(() => unregister()).not.toThrow()
    expect(execute).not.toHaveBeenCalled()
  })
})

describe('webui.dev/tools', () => {
  it('registers every control that has a name and a description', () => {
    const registry = installRegistry()
    document.body.append(
      control('open-cart').button,
      control('empty-cart', { 'data-tool-hints': 'consequential' }).button,
      control('show.total_2', { 'data-tool-hints': 'ReadOnly' }).button,
    )
    expect(isSupported()).toBe(true)
    init()
    expect(registry.names()).toEqual(['open-cart', 'empty-cart', 'show.total_2'])
    expect(registry.tools.get('open-cart')).toMatchObject({
      description: 'Run open-cart',
      inputSchema: { type: 'object', properties: {} },
      annotations: { readOnlyHint: false, consequentialHint: false },
    })
    expect(registry.tools.get('empty-cart')?.annotations).toEqual({ readOnlyHint: false, consequentialHint: true })
    expect(registry.tools.get('show.total_2')?.annotations).toEqual({ readOnlyHint: true, consequentialHint: false })
  })

  it('leaves out a control with an invalid name or no description, with a warning', () => {
    const registry = installRegistry()
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    document.body.append(
      control('open cart').button,
      control('').button,
      h('button', { 'data-tool-name': 'no-description' }, 'Go'),
      control('fine').button,
    )
    init()
    expect(registry.names()).toEqual(['fine'])
    expect(registry.registerTool).toHaveBeenCalledTimes(1)
    expect(warn).toHaveBeenCalledTimes(3)
  })

  it('clicks the control when the tool runs', async () => {
    const registry = installRegistry()
    const { button, clicked } = control('open-cart')
    document.body.append(button)
    init()
    await expect(registry.call('open-cart')).resolves.toBe('Activated "open-cart".')
    expect(clicked).toHaveBeenCalledTimes(1)
  })

  it('answers with an error instead of clicking a control nobody could use', async () => {
    const registry = installRegistry()
    const disabled = control('save', { disabled: true })
    const softDisabled = control('share', { 'aria-disabled': 'true' })
    const hidden = control('export', { hidden: true })
    const inert = control('print')
    document.body.append(disabled.button, softDisabled.button, hidden.button, h('div', { inert: true }, inert.button))
    init()
    for (const name of ['save', 'share', 'export', 'print']) {
      await expect(registry.call(name)).resolves.toEqual({ error: expect.stringContaining(`"${name}" can't be used right now`) })
    }
    for (const { clicked } of [disabled, softDisabled, hidden, inert]) expect(clicked).not.toHaveBeenCalled()

    disabled.button.disabled = false
    await expect(registry.call('save')).resolves.toBe('Activated "save".')
  })

  it('keeps to the open modal dialog', async () => {
    const registry = installRegistry()
    const outside = control('open-cart')
    const inside = control('confirm')
    const dialog = h('dialog', {}, inside.button)
    document.body.append(outside.button, dialog)
    init()
    dialog.showModal()
    await expect(registry.call('open-cart')).resolves.toHaveProperty('error')
    await expect(registry.call('confirm')).resolves.toBe('Activated "confirm".')
    dialog.close()
    await expect(registry.call('open-cart')).resolves.toBe('Activated "open-cart".')
  })

  it('registers a shared name once and clicks the first control that can be used', async () => {
    const registry = installRegistry()
    const first = control('search', { hidden: true })
    const second = control('search', { 'data-tool-description': 'Another description' })
    document.body.append(first.button, second.button)
    init()
    expect(registry.registerTool).toHaveBeenCalledTimes(1)
    expect(registry.tools.get('search')?.description).toBe('Run search')
    await registry.call('search')
    expect(first.clicked).not.toHaveBeenCalled()
    expect(second.clicked).toHaveBeenCalledTimes(1)

    // The next control takes over when the first one leaves.
    first.button.remove()
    await settle()
    expect(registry.tools.get('search')?.description).toBe('Another description')
  })

  it('follows the document: added, changed and removed controls', async () => {
    const registry = installRegistry()
    init()
    expect(registry.names()).toEqual([])

    const { button } = control('open-cart')
    document.body.append(h('section', {}, h('div', {}, button)))
    await settle()
    expect(registry.names()).toEqual(['open-cart'])

    button.setAttribute('data-tool-description', 'Open the shopping cart')
    await settle()
    expect(registry.tools.get('open-cart')?.description).toBe('Open the shopping cart')
    expect(registry.registerTool).toHaveBeenCalledTimes(2)

    button.setAttribute('data-tool-name', 'show-cart')
    await settle()
    expect(registry.names()).toEqual(['show-cart'])

    button.closest('section')?.remove()
    await settle()
    expect(registry.names()).toEqual([])

    document.body.append(button)
    await settle()
    button.removeAttribute('data-tool-name')
    await settle()
    expect(registry.names()).toEqual([])
  })

  it('scans only when a change touches a tool', async () => {
    installRegistry()
    document.body.append(control('open-cart').button)
    init()
    const scan = vi.spyOn(document, 'querySelectorAll')
    document.body.append(h('p', {}, 'Plain content'), h('ul', {}, h('li', {}, 'One')))
    document.body.lastElementChild?.remove()
    await settle()
    expect(scan).not.toHaveBeenCalled()
    document.body.append(h('div', {}, control('empty-cart').button))
    await settle()
    expect(scan).toHaveBeenCalled()
  })

  it('looks only inside the given root', () => {
    const registry = installRegistry()
    const root = h('main', {}, control('inside').button)
    document.body.append(root, control('outside').button)
    init({ root })
    expect(registry.names()).toEqual(['inside'])
  })

  it('starts once, and destroy unregisters everything', async () => {
    const registry = installRegistry()
    document.body.append(control('open-cart').button)
    const stop = init()
    expect(init()).toBe(stop)
    expect(registry.registerTool).toHaveBeenCalledTimes(1)
    stop()
    expect(registry.names()).toEqual([])
    document.body.append(control('empty-cart').button)
    await settle()
    expect(registry.names()).toEqual([])
    // It can start again afterwards.
    init()
    expect(registry.names()).toEqual(['open-cart', 'empty-cart'])
  })
})

describe.skipIf(!native)("webui.dev/tools on the browser's own registry", () => {
  const list = async () => (await browserRegistry().getTools()).map((tool) => `${tool.name}: ${tool.description}`)
  const call = async (name: string, input = {}) => {
    const registry = browserRegistry()
    const tool = (await registry.getTools()).find((candidate) => candidate.name === name)
    if (!tool) throw new Error(`no tool named ${name}`)
    let result: string | null
    try {
      result = await registry.executeTool(tool, input)
    } catch (error) {
      // Chromium 153, the one Playwright pins, takes the input as JSON text. Newer ones take the object.
      if (!String(error).includes('parse input')) throw error
      result = await registry.executeTool(tool, JSON.stringify(input))
    }
    // The result comes back as text: JSON for an object, and the text itself or JSON for a string.
    try {
      return JSON.parse(result ?? 'null') as unknown
    } catch {
      return result
    }
  }

  it('offers controls as tools an agent can find and run', async () => {
    const open = control('open-cart')
    const empty = control('empty-cart', { 'data-tool-hints': 'consequential', disabled: true })
    document.body.append(open.button, empty.button)
    init()
    await settle()
    expect(await list()).toEqual(['empty-cart: Run empty-cart', 'open-cart: Run open-cart'])
    const annotations = (await browserRegistry().getTools()).find((tool) => tool.name === 'empty-cart')?.annotations
    expect(annotations).toMatchObject({ readOnlyHint: false })
    // Chromium reports consequentialHint from 154; an older one drops the hint it doesn't know.
    if (annotations && 'consequentialHint' in annotations) expect(annotations.consequentialHint).toBe(true)

    expect(await call('open-cart')).toBe('Activated "open-cart".')
    expect(open.clicked).toHaveBeenCalledTimes(1)
    expect(await call('empty-cart')).toEqual({ error: expect.stringContaining('"empty-cart" can\'t be used right now') })
    expect(empty.clicked).not.toHaveBeenCalled()
  })

  it('keeps the registry in step with the document', async () => {
    const { button } = control('open-cart')
    document.body.append(button)
    init()
    await settle()
    // The same name registers again right after the old registration is withdrawn.
    button.setAttribute('data-tool-description', 'Open the shopping cart')
    document.body.append(control('empty-cart').button)
    await settle()
    expect(await list()).toEqual(['empty-cart: Run empty-cart', 'open-cart: Open the shopping cart'])
    button.remove()
    await settle()
    expect(await list()).toEqual(['empty-cart: Run empty-cart'])
    destroy()
    await settle()
    expect(await list()).toEqual([])
  })

  it('registers a tool with input through registerTool', async () => {
    const unregister = registerTool({
      name: 'find-order',
      description: 'Finds an order by its number',
      inputSchema: { type: 'object', properties: { number: { type: 'string', description: 'The order number' } }, required: ['number'] },
      execute: ({ number }: { number: string }) => ({ number, status: 'shipped' }),
      annotations: { readOnlyHint: true },
    })
    await settle()
    expect(await call('find-order', { number: 'A1' })).toEqual({ number: 'A1', status: 'shipped' })
    unregister()
    await settle()
    expect(await list()).toEqual([])
  })
})

describe('registerTool', () => {
  const tool = (name = 'find-order') => ({
    name,
    description: 'Finds an order by its number',
    inputSchema: { type: 'object', properties: { number: { type: 'string', description: 'The order number' } }, required: ['number'] },
    execute: ({ number }: { number: string }) => ({ number, status: 'shipped' }),
    annotations: { readOnlyHint: true },
  })

  it('registers a tool and returns the function that unregisters it', () => {
    const registry = installRegistry()
    const unregister = registerTool(tool())
    expect(registry.names()).toEqual(['find-order'])
    expect(registry.registerTool.mock.calls[0]?.[1]?.signal).toBeInstanceOf(AbortSignal)
    unregister()
    expect(registry.names()).toEqual([])
  })

  it('unregisters when the given signal aborts, and passes the other options on', () => {
    const registry = installRegistry()
    const controller = new AbortController()
    registerTool(tool(), { signal: controller.signal, exposedTo: ['https://example.com'] })
    expect(registry.registerTool.mock.calls[0]?.[1]?.exposedTo).toEqual(['https://example.com'])
    controller.abort()
    expect(registry.names()).toEqual([])
  })

  it('reports a refused registration instead of throwing', async () => {
    const registry = installRegistry()
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    registerTool(tool())
    expect(() => registerTool(tool())).not.toThrow()
    // A definition the browser rejects while converting it throws instead of rejecting.
    registry.registerTool.mockImplementationOnce(() => {
      throw new TypeError('inputSchema is not an object')
    })
    expect(() => registerTool(tool('other'))).not.toThrow()
    await settle()
    expect(warn).toHaveBeenCalledTimes(2)
    expect(registry.names()).toEqual(['find-order'])
  })

  it('stays quiet about a registration that was withdrawn first', async () => {
    installRegistry()
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const controller = new AbortController()
    controller.abort()
    registerTool(tool(), { signal: controller.signal })
    await settle()
    expect(warn).not.toHaveBeenCalled()
  })
})
