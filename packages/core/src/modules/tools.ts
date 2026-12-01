/**
 * `webui.dev/tools`: actions for AI agents, declared in markup (WebMCP).
 *
 * Browsers with `document.modelContext` let a page offer tools to the agent working for the
 * person: the browser's assistant, an extension, an in-page agent. Forms are tools natively
 * (`<form toolname tooldescription>`). This module does the same for any other control: an element
 * with `data-tool-name` and `data-tool-description` becomes a tool that clicks it, so every
 * command a button already invokes is one an agent can call.
 *
 * ```html
 * <button commandfor="cart" command="show-modal"
 *   data-tool-name="open-cart" data-tool-description="Open the shopping cart">Cart</button>
 * <button data-tool-name="empty-cart" data-tool-description="Remove every item from the cart"
 *   data-tool-hints="consequential">Empty cart</button>
 * <script type="module">
 *   import { init } from 'webui.dev/tools'
 *   init()
 * </script>
 * ```
 *
 * - A tool acts through the control, so the person sees what the agent did. Disabled
 *   (`disabled`, `aria-disabled="true"`), hidden and inert controls are skipped, and so is
 *   everything outside the open modal dialog: the agent gets an error it can read instead.
 * - Several controls may share a name (a toolbar button and a menu item). The first in document
 *   order describes the tool; the first that can be used is the one clicked.
 * - `data-tool-hints` takes `readonly` (the action changes nothing) and `consequential` (it is
 *   hard to undo, so the agent should ask first). Hints inform the agent; they enforce nothing.
 * - A `MutationObserver` registers and unregisters tools as controls come and go.
 * - Where `document.modelContext` is missing, `init()` and `registerTool()` do nothing.
 *
 * `registerTool()` is the same registry for tools that take input or return data.
 */
import { isActivatable, topModal } from '../controllers/activatable'

export interface ToolAnnotations {
  /** The tool only reads: it changes nothing on the page or the server. */
  readOnlyHint?: boolean
  /** The tool acts on the world in a way that is hard to undo, so the agent should ask first. */
  consequentialHint?: boolean
  /** The result holds content the site doesn't control, such as text other people wrote. */
  untrustedContentHint?: boolean
  /** A tool for developers and debugging, not for the person's tasks. */
  debugging?: boolean
}

export interface ToolDefinition<Input extends object = Record<string, unknown>> {
  /** Unique in the document: 1 to 128 ASCII letters, digits, `_`, `-` and `.`. */
  name: string
  /** A label for people. */
  title?: string
  /** What the tool does, written for the agent. */
  description: string
  /** JSON Schema of the input object. */
  inputSchema?: object
  /** JSON Schema of the result. */
  outputSchema?: object
  /** Runs the tool. The result must be JSON-serializable; `signal` aborts when the call is cancelled. */
  execute(input: Input, options: { signal: AbortSignal }): unknown
  annotations?: ToolAnnotations
}

export interface RegisterToolOptions {
  /** Unregisters the tool when aborted. */
  signal?: AbortSignal
  /** Origins of other frames that may find and run the tool. Each must be HTTPS or localhost. */
  exposedTo?: string[]
}

export interface ToolsInit {
  /** Where to look for `data-tool-name`. Default `document`. */
  root?: Document | Element | ShadowRoot
}

interface ModelContext {
  // explicit: older previews returned nothing, the specification returns a promise
  registerTool(tool: ToolDefinition<never>, options?: RegisterToolOptions): Promise<void> | void
}

const NAME = 'data-tool-name'
const DESCRIPTION = 'data-tool-description'
const HINTS = 'data-tool-hints'
const SELECTOR = `[${NAME}]`
/** The specification's rule for tool names, which keeps them safe inside an attribute selector too. */
const VALID_NAME = /^[\w.-]{1,128}$/

const modelContext = () =>
  typeof document === 'undefined' ? undefined : (document as Document & { modelContext?: ModelContext }).modelContext

/** True where the browser has a tool registry: `document.modelContext`, in a secure context. */
export const isSupported = () => Boolean(modelContext())

/**
 * Registers a tool with the browser and returns the function that unregisters it (aborting
 * `options.signal` does too). It never throws: a registration the browser refuses (a duplicate
 * name, a blocked `tools` permission) is reported in development builds.
 */
export function registerTool<Input extends object>(tool: ToolDefinition<Input>, options: RegisterToolOptions = {}): () => void {
  const controller = new AbortController()
  const context = modelContext()
  if (context) {
    const signal = options.signal ? AbortSignal.any([options.signal, controller.signal]) : controller.signal
    const refused = (error: unknown) => {
      if (import.meta.env?.DEV && !signal.aborted) console.warn(`[tools] "${tool.name}" was not registered`, error)
    }
    try {
      // An invalid definition throws; a refused one rejects.
      Promise.resolve(context.registerTool(tool, { ...options, signal })).catch(refused)
    } catch (error) {
      refused(error)
    }
  }
  return () => controller.abort()
}

interface Registration {
  /** What was registered: a change means registering again. */
  key: string
  unregister: () => void
}

// explicit: set while running
let destroyCurrent: (() => void) | undefined

/**
 * Starts registering controls. Calling it again while active does nothing (call `destroy()` first
 * to change options). Returns `destroy`.
 */
export function init(options: ToolsInit = {}): () => void {
  if (destroyCurrent || !isSupported()) return destroy
  const root = options.root ?? document
  const doc = root instanceof Document ? root : root.ownerDocument
  const registered = new Map<string, Registration>()

  const run = (name: string) => {
    const modal = topModal(doc)
    const control = [...root.querySelectorAll(`[${NAME}="${name}"]`)].find((element) => isActivatable(element, modal))
    if (!control) return { error: `"${name}" can't be used right now: its control is disabled, hidden or behind a dialog.` }
    control.click()
    return `Activated "${name}".`
  }

  const sync = () => {
    const seen = new Set<string>()
    for (const element of root.querySelectorAll(SELECTOR)) {
      const name = element.getAttribute(NAME) ?? ''
      if (seen.has(name)) continue
      seen.add(name)
      const description = element.getAttribute(DESCRIPTION)?.trim() ?? ''
      const hints = (element.getAttribute(HINTS) ?? '').toLowerCase().split(/\s+/)
      const key = `${description}\n${hints}`
      const current = registered.get(name)
      if (current?.key === key) continue
      current?.unregister()
      const valid = VALID_NAME.test(name) && description !== ''
      if (import.meta.env?.DEV && !valid) {
        console.warn(`[tools] ${NAME}="${name}" needs a name of letters, digits, "_", "-" and "." and a ${DESCRIPTION}`, element)
      }
      registered.set(name, {
        key,
        unregister: valid
          ? registerTool({
              name,
              description,
              inputSchema: { type: 'object', properties: {} },
              // Async, so the agent gets its answer after the click's own microtasks have run.
              execute: async () => run(name),
              annotations: { readOnlyHint: hints.includes('readonly'), consequentialHint: hints.includes('consequential') },
            })
          : () => {},
      })
    }
    for (const [name, { unregister }] of registered) {
      if (seen.has(name)) continue
      unregister()
      registered.delete(name)
    }
  }

  // Only changes that touch a tool cost a scan: most mutations on a page don't.
  const touches = (nodes: NodeList) =>
    [...nodes].some((node) => node instanceof Element && (node.matches(SELECTOR) || node.querySelector(SELECTOR) !== null))
  const observer = new MutationObserver((records) => {
    if (records.some((record) => record.type === 'attributes' || touches(record.addedNodes) || touches(record.removedNodes))) sync()
  })
  observer.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: [NAME, DESCRIPTION, HINTS] })
  sync()

  destroyCurrent = () => {
    observer.disconnect()
    for (const { unregister } of registered.values()) unregister()
    registered.clear()
  }
  return destroy
}

/** Stops watching and unregisters every tool `init()` registered. */
export function destroy(): void {
  destroyCurrent?.()
  destroyCurrent = undefined
}
