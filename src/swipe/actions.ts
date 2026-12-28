import { drag, glide } from '../build/gesture.ts'
import { UIElement, part } from '../build/element.ts'

type Side = 'leading' | 'trailing'

/**
 * A row with actions behind it. Swipe to see them, or with `full-swipe` swipe all the way to press
 * the outermost one. The row is a native scroller, so Tab reaches the actions and slides them in.
 */
export class SwipeActions extends UIElement {
  static styles = `
    /* The whole row is a handle: the cursor says so, and a drag selects no text. */
    :host {
      display: block; min-inline-size: 0; container-type: inline-size;
      cursor: grab; -webkit-user-select: none; user-select: none;
    }
    [part="track"] {
      display: grid; grid-auto-flow: column; grid-auto-columns: auto; inline-size: 100%;
      overflow: auto clip; overscroll-behavior-x: none; scrollbar-width: none; scroll-snap-type: x mandatory;
    }
    [part="content"] { box-sizing: border-box; inline-size: 100cqi; scroll-snap-align: start; }
    [part="leading"], [part="trailing"] { display: flex; overflow: clip; }
    [part="leading"] { justify-content: end; }
    slot[name] { display: flex; flex: none; }
    [name="leading"] { scroll-snap-align: start; }
    [name="trailing"] { scroll-snap-align: end; }
    :host(:not(:state(leading))) [part="leading"], :host(:not(:state(trailing))) [part="trailing"] { display: none; }
    /* A full swipe moves the row away, and the outermost action fills the place. */
    :host([full-swipe]) :is([part="leading"], [part="trailing"]) { min-inline-size: 100cqi; }
    :host(:state(far)) [part="leading"] { scroll-snap-align: end; }
    :host(:state(far)) [part="trailing"] { scroll-snap-align: start; }
    :host([full-swipe]) ::slotted([slot="leading"]:first-child) {
      margin-inline-start: -100cqi !important; padding-inline-start: calc(100cqi + 1.25rem) !important;
    }
    :host([full-swipe]) ::slotted([slot="trailing"]:last-child) {
      margin-inline-end: -100cqi !important; padding-inline-end: calc(100cqi + 1.25rem) !important;
    }
  `

  /** Somebody has touched, focused or revealed the row since it last came to rest. */
  #asked = false
  #slots = {
    leading: Object.assign(document.createElement('slot'), { name: 'leading' }),
    trailing: Object.assign(document.createElement('slot'), { name: 'trailing' }),
  }
  #leading = part('leading', this.#slots.leading)
  #content = part('content', document.createElement('slot'))
  #trailing = part('trailing', this.#slots.trailing)
  #track = part('track', this.#leading, this.#content, this.#trailing)

  constructor() {
    super()
    this.shadowRoot!.append(this.#track)
  }

  connectedCallback() {
    super.connectedCallback()
    this.on(this.#track, 'scrollend', () => this.#settle())
    for (const type of ['pointerdown', 'focusin'] as const) this.on(this.#track, type, () => (this.#asked = true))
    this.on(this, 'focusout', ({ relatedTarget }) => {
      if (!this.contains(relatedTarget as Node | null)) this.close()
    })
    this.on(this, 'click', ({ target }) => {
      if ((target as Element).closest('[slot]')) this.close()
    })
    this.command('--reveal', (side) => {
      if (this.matches(':state(open)')) this.close()
      else this.reveal(side === 'leading' ? 'leading' : 'trailing')
    })
    for (const type of ['touchmove', 'wheel'] as const) {
      this.#track.addEventListener(type, () => this.#reach(), { passive: true, signal: this.signal })
    }
    const stops = () => {
      this.#reach()
      return this.#stops().map(({ at }) => at)
    }
    drag(this.#track, stops, this.signal)

    // At rest the content fills the row, also after the row was hidden, resized or got new actions. The
    // observer looks after the layout and before the frame, so a thousand rows are laid out once.
    let width = 0
    const resize = new ResizeObserver(() => {
      // The first call only says how wide it is. After that a new width ends a swipe.
      const resized = width && width !== this.#track.clientWidth
      width = this.#track.clientWidth
      if (resized) {
        this.#asked = false
        this.state('far', false)
      }
      if (this.#asked || this.matches(':state(open)')) return
      const at = this.#at(this.#content)
      if (resized || Math.abs(at - this.#track.scrollLeft) > 1) this.#scroll(at, true)
    })
    const fill = () => {
      for (const side of ['leading', 'trailing'] as const) this.state(side, this.#actions(side).length > 0)
      // A new look, also at a width it has seen: browsers ignore observe() for what they observe already.
      resize.unobserve(this.#track)
      resize.observe(this.#track)
    }
    fill()
    this.on(this.shadowRoot!, 'slotchange' as 'change', fill)
    this.signal.addEventListener('abort', () => resize.disconnect())
  }

  /** Slides the actions of one side in. */
  reveal(side: Side = 'trailing') {
    const stop = this.#stops().find(({ name }) => name === side)
    if (!stop) return
    this.#asked = true
    this.#scroll(stop.at)
  }
  /** Slides the row back over its actions. */
  close() {
    this.#scroll(this.#at(this.#content))
  }

  #actions(side: Side) {
    return this.#slots[side].assignedElements() as HTMLElement[]
  }

  /** The scroll offset that puts an edge of the element on the same edge of the row. */
  #at(element: Element, edge: 'start' | 'end' = 'start') {
    const box = element.getBoundingClientRect()
    const row = this.#track.getBoundingClientRect()
    const left = (edge === 'start') !== this.matches(':dir(rtl)')
    return this.#track.scrollLeft + (left ? box.left - row.left : box.right - row.right)
  }

  #stops() {
    const full = this.matches(':state(far)')
    const stops: { name: string; at: number }[] = [{ name: 'content', at: this.#at(this.#content) }]
    if (this.#actions('leading').length) {
      stops.push({ name: 'leading', at: this.#at(this.#slots.leading) })
      if (full) stops.push({ name: 'full-leading', at: this.#at(this.#leading, 'end') })
    }
    if (this.#actions('trailing').length) {
      stops.push({ name: 'trailing', at: this.#at(this.#slots.trailing, 'end') })
      if (full) stops.push({ name: 'full-trailing', at: this.#at(this.#trailing) })
    }
    return stops
  }

  /** A hand moves the row. With `full-swipe`, half of it is the line that a hand has to cross and a flick doesn't. */
  #reach() {
    // Also when the row came to rest between the press and the move.
    this.#asked = true
    const moved = Math.abs(this.#track.scrollLeft - this.#at(this.#content))
    this.state('far', this.hasAttribute('full-swipe') && moved > this.#track.clientWidth / 2)
  }

  #scroll(left: number, jump = false) {
    glide(this.#track, left, { jump })
  }

  #settle() {
    if (this.#track.style.scrollSnapType || !this.checkVisibility()) return
    const now = this.#track.scrollLeft
    const [content, ...sides] = this.#stops()
    // After a new layout a browser may snap to another place. That is not a swipe.
    const stops = this.#asked || this.matches(':state(open)') ? sides : []
    const { name, at } = stops.reduce((a, b) => (Math.abs(b.at - now) < Math.abs(a.at - now) ? b : a), content!)
    if (Math.abs(at - now) > 1) return this.#scroll(at, !this.#asked)

    this.#asked = false
    this.state('open', name !== 'content')
    if (!name.startsWith('full')) this.state('far', false)
    if (name === 'content') return

    // One open row at a time.
    for (const row of document.querySelectorAll<SwipeActions>('swipe-actions:state(open)')) {
      if (row !== this) row.close()
    }
    if (name === 'full-leading') this.#actions('leading')[0]?.click()
    if (name === 'full-trailing') this.#actions('trailing').at(-1)?.click()
  }
}

SwipeActions.define('swipe-actions')

declare global {
  interface HTMLElementTagNameMap {
    'swipe-actions': SwipeActions
  }
}
