import { UIElement, part } from '../build/element.ts'
import { follow } from '../build/gesture.ts'

type Point = { clientX: number; clientY: number }

/**
 * A photo, a map or a plan you can look into: `<pinch-zoom><img></pinch-zoom>`. Two fingers, a double
 * tap, Ctrl with the wheel, a trackpad pinch, + − 0 on the keyboard and buttons with `--zoom-in`,
 * `--zoom-out` and `--zoom-reset`. Moving around is native scrolling.
 */
export class PinchZoom extends UIElement {
  static props = { zoom: { type: Number, default: 1 }, max: { type: Number, default: 5 } }
  /** How close, from 1 to `max`. */
  declare zoom: number
  declare max: number

  static styles = `
    :host { display: block; min-inline-size: 0; }
    [part="view"] {
      inline-size: 100%; block-size: 100%; overflow: auto; overscroll-behavior: auto; scrollbar-width: none;
      border-radius: inherit; corner-shape: inherit; touch-action: pan-x pan-y;
    }
    [part="content"] { inline-size: 100%; transform-origin: 0 0; }
    :host(:dir(rtl)) [part="content"] { transform-origin: 100% 0; }
    :host(:state(zoomed)) [part="view"] { overscroll-behavior: contain; cursor: grab; }
    :host(:state(moving)) [part="view"] { cursor: grabbing; user-select: none; }
    ::slotted(img), ::slotted(video) { display: block; inline-size: 100%; }
  `

  #content = part('content', document.createElement('slot'))
  #view = part('view', this.#content)
  /** What is on the screen now. The attribute gets the value when it rests. */
  #now = 1
  #frame = 0

  constructor() {
    super()
    this.shadowRoot!.append(this.#view)
  }

  connectedCallback() {
    super.connectedCallback()
    const view = this.#view
    // Arrows scroll what has the focus.
    view.tabIndex = 0
    view.role = 'group'
    this.effect(() => {
      view.ariaLabel = this.getAttribute('aria-label') ?? this.querySelector('img')?.alt ?? null
      if (this.zoom !== this.#now) this.#set(this.zoom)
    })

    this.command('--zoom-in', () => this.to(this.#now * 1.6))
    this.command('--zoom-out', () => this.to(this.#now / 1.6))
    this.command('--zoom-reset', () => this.to(1))

    this.on(view, 'keydown', (event) => {
      const next = { '+': this.#now * 1.6, '=': this.#now * 1.6, '-': this.#now / 1.6, '0': 1 }[event.key]
      if (!next || event.ctrlKey || event.metaKey) return
      event.preventDefault()
      this.to(next)
    })

    // Chrome, Edge and Firefox send a trackpad pinch as a wheel with Ctrl.
    this.on(
      view,
      'wheel',
      (event) => {
        if (!event.ctrlKey) return
        event.preventDefault()
        this.#set(this.#now * Math.exp(-event.deltaY / (event.deltaMode ? 8 : 150)), event)
        this.#rest()
      },
      { passive: false },
    )

    // Two fingers: how far apart they are is the zoom, and the place between them stays between them.
    let start: { apart: number; zoom: number; middle: Point } | undefined
    const read = ({ touches: [a, b] }: TouchEvent) => ({
      apart: Math.hypot(a!.clientX - b!.clientX, a!.clientY - b!.clientY),
      middle: { clientX: (a!.clientX + b!.clientX) / 2, clientY: (a!.clientY + b!.clientY) / 2 },
    })
    this.on(view, 'touchstart', (event) => {
      if (event.touches.length === 2) start = { ...read(event), zoom: this.#now }
    })
    this.on(
      view,
      'touchmove',
      (event) => {
        if (!start || event.touches.length !== 2) return
        event.preventDefault()
        const { apart, middle } = read(event)
        view.scrollBy(start.middle.clientX - middle.clientX, start.middle.clientY - middle.clientY)
        start.middle = middle
        this.#set((start.zoom * apart) / start.apart, middle)
      },
      { passive: false },
    )
    for (const type of ['touchend', 'touchcancel'] as const)
      this.on(view, type, () => {
        if (start) this.#rest()
        start = undefined
      })

    // Safari on a Mac has its own events for a trackpad pinch.
    let from = 1
    this.on(view, 'gesturestart' as 'wheel', (event) => (event.preventDefault(), (from = this.#now)))
    this.on(view, 'gesturechange' as 'wheel', (event) => {
      event.preventDefault()
      if (!start) this.#set(from * (event as unknown as { scale: number }).scale, event)
      this.#rest()
    })

    // A double tap goes in to that place, another one goes back. Not every phone sends dblclick.
    let last: MouseEvent | undefined
    this.on(view, 'click', (event) => {
      if (event.composedPath().some((node) => node instanceof HTMLButtonElement || node instanceof HTMLAnchorElement))
        return
      const near = last && Math.hypot(event.clientX - last.clientX, event.clientY - last.clientY) < 30
      const twice = near && event.timeStamp - last!.timeStamp < 350
      last = twice ? undefined : event
      if (twice) this.to(this.#now > 1.05 ? 1 : 2.5, event)
    })

    this.on(view, 'pointerdown', (down) => {
      if (down.pointerType !== 'mouse' || down.button || this.#now === 1) return
      down.preventDefault()
      view.focus({ preventScroll: true })
      let at: Point = down
      this.state('moving', true)
      const rest = () => this.state('moving', false)
      const move = (event: PointerEvent) => {
        view.scrollBy(at.clientX - event.clientX, at.clientY - event.clientY)
        at = event
      }
      follow(down, { move, end: rest, cancel: rest }, this.signal)
    })
  }

  /** Zooms smoothly, keeping the given place where it is. Without one, the middle. */
  to(zoom: number, place?: Point) {
    const from = this.#now
    const to = this.#limit(zoom)
    const began = performance.now()
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    cancelAnimationFrame(this.#frame)
    const step = () => {
      const share = still ? 1 : Math.min(1, (performance.now() - began) / 220)
      // Equal steps for the eye are equal ratios, and the last ones are the shortest.
      this.#set(from * (to / from) ** (1 - (1 - share) ** 3), place)
      if (share < 1) this.#frame = requestAnimationFrame(step)
      else this.#rest()
    }
    step()
  }

  #limit(zoom: number) {
    const near = Math.min(this.max, Math.max(1, zoom))
    return near < 1.02 ? 1 : near
  }

  #set(zoom: number, place?: Point) {
    const view = this.#view
    const before = this.#now
    const now = (this.#now = this.#limit(zoom))
    const box = view.getBoundingClientRect()
    const x = place ? place.clientX - box.left : box.width / 2
    const y = place ? place.clientY - box.top : box.height / 2
    // From the right edge when the page is read from right to left, because scrolling starts there.
    const side = this.matches(':dir(rtl)') ? x - box.width : x
    const left = ((view.scrollLeft + side) * now) / before - side
    const top = ((view.scrollTop + y) * now) / before - y
    this.#content.style.transform = now === 1 ? '' : `scale(${now})`
    this.state('zoomed', now > 1)
    view.scrollTo({ left, top, behavior: 'instant' })
  }

  #rest() {
    const zoom = Math.round(this.#now * 100) / 100
    if (zoom === this.zoom) return
    this.#now = zoom
    this.zoom = zoom
    this.emit('zoomchange', { zoom })
  }
}

PinchZoom.define('pinch-zoom')

declare global {
  interface HTMLElementEventMap {
    zoomchange: CustomEvent<{ zoom: number }>
  }
  interface HTMLElementTagNameMap {
    'pinch-zoom': PinchZoom
  }
}
