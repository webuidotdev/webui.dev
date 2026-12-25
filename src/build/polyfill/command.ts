const actions: Record<string, (target: HTMLElement, source: HTMLButtonElement) => void> = {
  'show-modal': (target) => !(target as HTMLDialogElement).open && (target as HTMLDialogElement).showModal(),
  close: (target, { value }) => (target as HTMLDialogElement).close(value || undefined),
  'request-close': (target, { value }) => (target as HTMLDialogElement).requestClose(value || undefined),
  'show-popover': (target, source) => !target.matches(':popover-open') && target.showPopover({ source }),
  'hide-popover': (target) => target.hidePopover(),
  'toggle-popover': (target, source) => target.togglePopover({ source }),
}

/** `<button command="show-modal" commandfor="id">` and CommandEvent. */
export default function install(attribute = 'commandfor') {
  const { prototype } = HTMLButtonElement
  const given = new WeakMap<Element, HTMLElement | null>()

  if (!('commandForElement' in prototype)) {
    globalThis.CommandEvent = class extends Event {
      command: string
      source: Element | null
      constructor(type: string, { command = '', source = null, ...init }: CommandEventInit = {}) {
        super(type, init)
        this.command = command
        this.source = source
      }
    } as typeof CommandEvent
    Object.defineProperties(prototype, {
      command: {
        get(this: Element) {
          const command = this.getAttribute('command') ?? ''
          return command.startsWith('--') || command in actions ? command : ''
        },
        set(this: Element, command: string) {
          this.setAttribute('command', command)
        },
      },
      commandForElement: {
        get(this: Element) {
          const id = this.getAttribute(attribute)
          return id ? (this.getRootNode() as Document).getElementById(id) : (given.get(this) ?? null)
        },
        set(this: Element, target: HTMLElement | null) {
          given.set(this, target)
          this.setAttribute(attribute, '')
        },
      },
    })
  }

  document.addEventListener('click', (event) => {
    const source = (event.composedPath()[0] as Element).closest?.<HTMLButtonElement>(`button[${attribute}]`)
    if (!source || source.disabled || event.defaultPrevented) return
    const id = source.getAttribute(attribute)
    const target = id ? (source.getRootNode() as Document).getElementById(id) : (given.get(source) ?? null)
    if (!target || !source.command) return
    // In a form, a button without a type does its command and doesn't submit.
    if (source.form && !source.hasAttribute('type')) event.preventDefault()
    const { command } = source
    if (target.dispatchEvent(new CommandEvent('command', { command, source, cancelable: true })))
      actions[command]?.(target, source)
  })
}
