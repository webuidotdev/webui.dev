import { calm, drag } from '../build/gesture.ts'
import { UIElement, part } from '../build/element.ts'

/**
 * Short messages above everything. The words and buttons of a toast are yours: they come from the
 * region's `<template>`, and the message goes into its first `<p>`.
 */
export class ToastRegion extends UIElement {
  #home: Element | null = null

  connectedCallback() {
    super.connectedCallback()
    this.role ??= 'region'
    // The only kind of popover a toast can be, so nobody has to write it.
    this.popover = 'manual'
    this.command('--toast', (text) => void this.show(text))
    // A closed dialog gives the region back.
    this.on(
      document,
      'toggle',
      ({ target, newState }) => {
        if (newState === 'closed' && target === this.parentElement && target !== this.#home) this.#rise(this.#home!)
      },
      { capture: true },
    )
  }

  /** The dialog it was in is gone, with everything in it. The region goes home and stays in use. */
  disconnectedCallback() {
    super.disconnectedCallback()
    const lost = !this.isConnected && this.parentElement && this.parentElement !== this.#home
    if (lost && this.#home?.isConnected) this.#rise(this.#home)
  }

  /**
   * Shows a message. Resolves when it goes away, with the `value` of the button that was pressed
   * or `''`. A second argument picks `<template name="…">`.
   */
  show(text: string, name?: string): Promise<string> {
    const source = this.querySelector<HTMLTemplateElement>(
      name ? `template[name="${CSS.escape(name)}"]` : 'template:not([name])',
    )
    const card = part('card', source?.content.cloneNode(true) ?? document.createElement('p'))
    card.querySelector('p')!.textContent = text
    const toast = part('toast', part('space'), card, part('space'))

    const layers = document.querySelectorAll('dialog[open], [popover]:popover-open:not([popover="hint"], toast-region)')
    this.append(toast)
    this.#rise([...layers].at(-1) ?? this.#home ?? this.parentElement!)
    this.#say(text)

    return new Promise((resolve) => {
      const gone = new AbortController()
      const close = async (value = '') => {
        if (gone.signal.aborted) return
        gone.abort()
        resolve(value)
        await toast.animate({ opacity: 0, scale: 0.95 }, { duration: calm() ? 0 : 150 }).finished
        toast.remove()
        if (!this.querySelector('[part="toast"]') && this.matches(':popover-open')) this.hidePopover()
      }
      const until = { signal: gone.signal }
      toast.addEventListener(
        'click',
        ({ target }) => {
          const button = (target as Element).closest('button')
          if (button) void close(button.value)
        },
        until,
      )
      // How long it stays is a CSS animation, so hovering or focusing the region pauses it.
      toast.addEventListener(
        'animationend',
        ({ animationName }) => animationName === 'ui-toast-life' && void close(),
        until,
      )
      // Whoever waits for the answer gets it while the page can still send a request.
      addEventListener('pagehide', () => void close(), until)
      toast.addEventListener(
        'scrollend',
        () => {
          if (!toast.style.scrollSnapType && Math.abs(toast.scrollLeft - this.#rest(toast)) > 1) void close()
        },
        until,
      )
      drag(toast, () => [0, 1, 2].map((side) => side * this.#rest(toast)), gone.signal)
    })
  }

  /** The scroll offset at which the card is in view, between its two empty sides. */
  #rest(toast: HTMLElement) {
    return ((this.matches(':dir(rtl)') ? -1 : 1) * (toast.scrollWidth - toast.clientWidth)) / 2
  }

  /** Toasts must be above the open dialog and inside it, or a press on one would close the dialog. */
  #rise(parent: Element) {
    this.#home ??= this.parentElement
    if (this.parentElement !== parent) {
      if (this.matches(':popover-open')) this.hidePopover()
      if ('moveBefore' in parent && this.isConnected) parent.moveBefore(this, null)
      else (parent as Element).append(this)
    }
    const toasts = this.querySelectorAll<HTMLElement>('[part="toast"]')
    if (toasts.length && !this.matches(':popover-open')) this.showPopover()
    // Scroll offsets are lost while the region is hidden.
    for (const toast of toasts) toast.scrollLeft = this.#rest(toast)
  }

  #say(text: string) {
    if (document.ariaNotify) document.ariaNotify(text)
    else this.ariaLive = 'polite'
  }
}

ToastRegion.define('toast-region')

declare global {
  interface HTMLElementTagNameMap {
    'toast-region': ToastRegion
  }
}
