import { drag, glide } from '../build/gesture.ts'
import { nameByHeading } from '../press/dialog.ts'
import { UIElement, part } from '../build/element.ts'

/**
 * A sheet or a drawer from any edge. The gesture is native scrolling: a full-screen scroller with
 * one snap point per stop and one for "closed". The script only starts and ends the travel.
 * On a wide screen there is nothing to pull: a popover hangs from its button, a dialog is in the middle.
 *
 * --sheet-side     bottom | top | start | end | near | center
 * --sheet-detents  content, or heights such as 50% 100%
 */
export class SwipeSheet extends UIElement {
  static styles = `
    :host {
      position: fixed; inset: 0; box-sizing: border-box; inline-size: 100%; block-size: 100%;
      max-inline-size: none; max-block-size: none; margin: 0; padding: 0; border: 0; overflow: hidden;
      background: none; color: inherit; container-type: size;
    }
    :host(:not([popover])) { display: block; }
    :host(:not(:state(ready))) [part="track"] { opacity: 0; }

    [part="track"] {
      position: relative; display: grid; grid-template: 100cqb max-content / 100%; block-size: 100%;
      overflow: hidden auto; overscroll-behavior: contain; scrollbar-width: none;
      scroll-snap-type: y mandatory;
      animation: scrim linear both; animation-timeline: scroll(self);
    }
    @keyframes scrim {
      from { background-color: transparent; }
      to { background-color: var(--sheet-scrim, var(--scrim, rgb(0 0 0 / 0.45))); }
    }
    [part="space"] { scroll-snap-align: start; }
    [part="panel"] {
      position: relative; box-sizing: border-box; justify-self: center; overflow: hidden;
      inline-size: min(100%, var(--sheet-size, 40rem));
      block-size: calc(var(--last) * (100cqb - var(--sheet-gap, 2.5rem)));
      max-block-size: calc(100cqb - var(--sheet-gap, 2.5rem));
      scroll-snap-align: end;
    }
    :host(:state(expanded)) [part="panel"] { overflow: hidden auto; }
    [part="handle"] { position: sticky; inset-block-start: 0; z-index: 1; cursor: grab; }
    i {
      position: absolute; inset-block-start: calc(var(--stop) * (100cqb - var(--sheet-gap, 2.5rem)));
      inline-size: 1px; block-size: 1px; scroll-snap-align: start;
    }

    @container style(--sheet-side: top) {
      [part="track"] { grid-template-rows: max-content 100cqb; animation-direction: reverse; }
      [part="space"] { scroll-snap-align: end; }
      [part="panel"] { order: -1; scroll-snap-align: start; }
      [part="handle"] { inset-block: auto 0; order: 1; }
      i { inset-block-start: calc((var(--last) - var(--stop)) * (100cqb - var(--sheet-gap, 2.5rem))); }
    }
    @container style(--sheet-side: start) or style(--sheet-side: end) {
      [part="track"] {
        grid-template: 100cqb / 100cqi auto; overflow: auto hidden;
        scroll-snap-type: x mandatory; animation-timeline: scroll(self inline);
      }
      [part="panel"] {
        inline-size: min(var(--sheet-size, 20rem), 100cqi - 3.5rem); block-size: 100cqb; max-block-size: none;
        overflow: hidden auto;
      }
    }
    @container style(--sheet-side: start) {
      [part="track"] { grid-template-columns: auto 100cqi; animation-direction: reverse; }
      [part="space"] { scroll-snap-align: end; }
      [part="panel"] { order: -1; scroll-snap-align: start; }
    }
  `

  #space = part('space')
  #handle = part('handle')
  #content = document.createElement('slot')
  #panel = part('panel', this.#handle, this.#content)
  #track = part('track', this.#space, this.#panel)
  /** What opens and closes: the sheet itself as a popover, or the <dialog> around it. */
  #layer: HTMLElement | null = null
  #setup = ''
  #detents: string[] = []
  /** The detent it rests at or goes to, -1 before it sets off. */
  #index = -1
  #closing = false
  #returnValue = ''
  #button: Element | null = null

  constructor() {
    super()
    this.shadowRoot!.append(this.#track)
  }

  connectedCallback() {
    super.connectedCallback()
    const layer = (this.#layer = this.hasAttribute('popover') ? this : this.closest('dialog'))
    if (!layer) return

    if (layer === this) this.internals.role = 'dialog'
    this.on(this.#content, 'slotchange' as 'change', () => this.#name())

    // Where it goes has to be known before it is there.
    this.on(layer, 'beforetoggle' as 'toggle', (event) => {
      if (event.target === layer && event.newState === 'open') this.#read(event.source)
    })
    this.on(layer, 'toggle', (event) => {
      if (event.target !== layer) return
      this.state('ready', false)
      if (event.newState === 'open') this.#enter()
    })
    this.on(layer, 'command', (event) => this.#closeFirst(event))
    this.on(layer, 'cancel', (event) => {
      if (event.target !== layer || !event.cancelable) return
      event.preventDefault()
      this.close()
    })
    this.on(this, 'keydown', (event) => {
      if (event.key !== 'Escape' || layer !== this || this.querySelector(':popover-open')) return
      event.preventDefault()
      this.close()
    })
    // A form that only chooses something closes the sheet, as it closes a dialog.
    this.on(layer, 'submit', (event) => {
      const { submitter } = event as SubmitEvent
      if (event.defaultPrevented || (event.target as Element).getAttribute('method') !== 'dialog') return
      event.preventDefault()
      this.close((submitter as HTMLButtonElement | null)?.value)
    })
    // The page under a popover sheet is covered, so focus that goes there closes the sheet. A menu or
    // a hint that lies above the sheet is not the page, wherever it is in the document.
    this.on(document, 'focusin', ({ target }) => {
      if (layer !== this || !this.#open || this.contains(target as Node)) return
      const above = (target as Element).closest(':popover-open, dialog[open]')
      if (!above || above.contains(this)) this.close()
    })

    this.command('--detent', (value) => this.#go(this.#detents.indexOf(value)))
    this.on(this.#space, 'click', () => this.close())
    this.on(this.#handle, 'click', () => this.#go((this.#index + 1) % this.#detents.length))
    this.on(this.#track, 'scrollend', () => this.#settle())
    drag(this.#track, () => this.#stops().map((stop) => this.#sign * stop), this.signal)

    this.on(window, 'resize' as 'change', () => this.#open && this.#moved())
  }

  /** Slides out, then closes the popover or the dialog. */
  close(returnValue = '') {
    if (!this.#open || this.#closing) return
    this.#closing = true
    this.#returnValue = returnValue
    if (this.#still) void this.#fade()
    else this.#scroll(this.#stops()[0]!)
  }

  get #open() {
    return this.#layer?.matches(':popover-open, dialog[open]') ?? false
  }

  /** The heading may arrive late or change. */
  #name() {
    const layer = this.#layer!
    nameByHeading(layer, layer === this ? this.internals : layer)
  }

  /** Side and detents come from CSS. Returns true when they changed. */
  #read(source?: Element | null) {
    const style = getComputedStyle(this)
    const asked = style.getPropertyValue('--sheet-side').trim() || 'bottom'
    // A script opened it, so there is no button to be near to.
    if (source !== undefined) this.#button = source
    const side = asked === 'near' && !this.#button ? 'center' : asked
    const detents = style.getPropertyValue('--sheet-detents').trim() || 'content'
    if (this.#setup === `${side} ${detents}`) return false
    this.#setup = `${side} ${detents}`
    this.state('near', side === 'near')
    this.state('center', side === 'center')
    const upright = side === 'bottom' || side === 'top'
    this.#detents = upright ? detents.split(/\s+/) : ['content']
    this.#index = Math.min(this.#index, this.#detents.length - 1)

    // One snap point for each detent below the last. The last is the panel's own edge.
    const share = (detent = '') => String(Number.parseFloat(detent) / 100 || '')
    this.#track.querySelectorAll('i').forEach((stop) => stop.remove())
    this.#track.style.setProperty('--last', share(this.#detents.at(-1)))
    for (const detent of this.#detents.slice(0, -1)) {
      const stop = document.createElement('i')
      stop.style.setProperty('--stop', share(detent))
      this.#track.append(stop)
    }
    return true
  }

  /** A media query may move the sheet to another side while it is open. It stays at its detent. */
  #moved() {
    const moved = this.#read()
    if (moved && !this.#still) this.#scroll(this.#stops()[this.#index + 1]!, true)
    return moved
  }

  /** On a wide screen it doesn't travel. */
  get #still() {
    return /^(near|center)/.test(this.#setup)
  }

  get #vertical() {
    return !/^(start|end)/.test(this.#setup)
  }
  /** Scroll offsets run backwards in right-to-left text. */
  get #sign() {
    return !this.#vertical && this.matches(':dir(rtl)') ? -1 : 1
  }
  get #position() {
    return Math.abs(this.#vertical ? this.#track.scrollTop : this.#track.scrollLeft)
  }
  /** Distances from the scroller's start: closed first, then each detent. */
  #stops() {
    const { scrollHeight, clientHeight, scrollWidth, clientWidth } = this.#track
    const end = this.#vertical ? scrollHeight - clientHeight : scrollWidth - clientWidth
    const between = [...this.#track.querySelectorAll('i')].map((stop) => stop.offsetTop)
    return /^(top|start)/.test(this.#setup) ? [end, ...between, 0] : [0, ...between, end]
  }

  #scroll(to: number, jump = false) {
    glide(this.#track, this.#sign * to, { jump })
  }
  #go(index: number) {
    const stop = this.#stops()[index + 1]
    if (stop !== undefined && index >= 0) this.#scroll(stop)
  }

  #enter() {
    this.#name()
    this.#read()
    this.#index = 0
    this.#closing = false
    if (!this.#still) this.#scroll(this.#stops()[0]!, true)
    this.state('ready', true)
    if (!this.#still) this.#go(0)
  }

  async #fade() {
    this.state('ready', false)
    await Promise.allSettled(this.#track.getAnimations().map(({ finished }) => finished))
    if (this.#closing) this.#leave()
  }

  #settle() {
    if (this.#still || !this.#open || this.#index < 0 || this.#track.style.scrollSnapType || this.#moved()) return
    const stops = this.#stops()
    const distance = (stop: number) => Math.abs(stop - this.#position)
    const nearest = stops.reduce((best, stop, i) => (distance(stop) < distance(stops[best]!) ? i : best), 0)
    if (!nearest) return this.#leave()
    // Focus that came back inside, or a finger, stopped it on its way out.
    this.#closing = false
    this.state('expanded', nearest === stops.length - 1)
    if (this.#index === nearest - 1) return
    this.#index = nearest - 1
    this.emit('detentchange', { detent: this.#detents[this.#index] })
  }

  #leave() {
    this.#closing = false
    if (this.#layer instanceof HTMLDialogElement) this.#layer.close(this.#returnValue)
    else this.hidePopover()
  }

  /** The browser's own close commands slide the sheet out before it closes. */
  #closeFirst(event: CommandEvent) {
    const closes = ['close', 'request-close', 'hide-popover', 'toggle-popover'].includes(event.command)
    if (!closes || !this.#open || event.target !== this.#layer) return
    event.preventDefault()
    this.close((event.source as HTMLButtonElement | null)?.value)
  }
}

SwipeSheet.define('swipe-sheet')

declare global {
  interface HTMLElementEventMap {
    detentchange: CustomEvent<{ detent: string }>
  }
  interface HTMLElementTagNameMap {
    'swipe-sheet': SwipeSheet
  }
}
