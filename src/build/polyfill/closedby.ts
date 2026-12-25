/** `<dialog closedby="any | closerequest | none">`. */
export default function install(attribute = 'closedby') {
  const outside = (dialog: Element, { clientX: x, clientY: y }: MouseEvent) => {
    const { left, right, top, bottom } = dialog.getBoundingClientRect()
    return x < left || x > right || y < top || y > bottom
  }
  const closing = (event: MouseEvent) =>
    [...document.querySelectorAll<HTMLDialogElement>(`dialog[open][${attribute}="any"]`)].findLast((dialog) => {
      // A press on the backdrop is a press on the dialog itself. Beside an open part of the page, on anything else.
      const target = event.composedPath()[0] as Element
      return dialog.matches(':modal')
        ? target === dialog && outside(dialog, event)
        : !dialog.contains(target) && !target.closest?.(':modal, :popover-open')
    })

  let pressed: HTMLDialogElement | undefined
  document.addEventListener('pointerdown', (event) => (pressed = closing(event)), true)
  // Both ends of the press are outside, so selecting text past the edge doesn't close it.
  document.addEventListener('click', (event) => {
    const dialog = closing(event)
    if (dialog && dialog === pressed) dialog.requestClose()
  })

  document.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      const dialog = [...document.querySelectorAll<HTMLDialogElement>(`dialog[open][${attribute}]`)].at(-1)
      const by = dialog?.getAttribute(attribute)
      if (by === 'none') event.preventDefault()
      else if (dialog && !dialog.matches(':modal')) dialog.requestClose()
    },
    true,
  )

  if ('closedBy' in HTMLDialogElement.prototype) return
  Object.defineProperty(HTMLDialogElement.prototype, 'closedBy', {
    get(this: HTMLDialogElement) {
      const by = this.getAttribute(attribute) ?? ''
      return /^(any|closerequest|none)$/.test(by) ? by : this.matches(':modal') ? 'closerequest' : 'none'
    },
    set(this: HTMLDialogElement, value: string) {
      this.setAttribute(attribute, value)
    },
  })
}
