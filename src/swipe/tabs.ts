import { UIElement, part } from '../build/element.ts'

/**
 * Tabs you can swipe between. The first child holds the buttons, every other child is a panel, in
 * the same order. The panels lie side by side in a native scroller, so a swipe follows the finger.
 * Links to an id inside a panel and the browser's find in page open the right tab.
 */
export class SwipeTabs extends UIElement {
  static props = { selected: Number }
  /** Index of the open tab, kept in the `selected` attribute. */
  declare selected: number

  static styles = `
    :host { display: grid; grid-template-columns: minmax(0, 1fr); row-gap: var(--space, 1.25rem); }
    [name="tabs"] { display: grid; grid-template-columns: minmax(0, 1fr); justify-items: start; }
    /* Room for the shadows of the panels, which the scroller would cut. */
    [part="panels"] {
      display: grid; grid-auto-flow: column; grid-auto-columns: 100%; gap: 2.5rem;
      margin: -1.5rem -1rem -4.75rem; padding: 1.5rem 1rem 4.75rem; scroll-padding-inline: 1rem;
      overflow: auto hidden; overscroll-behavior-x: contain; scroll-snap-type: x mandatory; scrollbar-width: none;
    }
    ::slotted(:not([slot])) { scroll-snap-align: start; scroll-snap-stop: always; min-inline-size: 0; align-self: start; }
    /* A closed panel stays searchable and keeps its place beside the open one, but not its height. */
    ::slotted([hidden]:not([slot])) {
      display: block !important; content-visibility: hidden; box-sizing: border-box;
      block-size: 0 !important; min-block-size: 100%; overflow: clip; opacity: 0; pointer-events: none;
    }
    :host(:state(moving)) ::slotted([hidden]:not([slot])) { content-visibility: visible; opacity: 1; }
  `

  #panels = part('panels', document.createElement('slot'))
  /** We move the panels to a tab, a person moves them, or they rest. */
  #moving: 'to tab' | 'by hand' | undefined

  constructor() {
    super()
    this.shadowRoot!.append(Object.assign(document.createElement('slot'), { name: 'tabs' }), this.#panels)
  }

  connectedCallback() {
    super.connectedCallback()
    const list = this.firstElementChild as HTMLElement
    const tabs = [...list.children] as HTMLButtonElement[]
    const panels = [...this.children].slice(1) as HTMLElement[]

    list.slot = 'tabs'
    list.role = 'tablist'
    if (!list.hasAttribute('focusgroup')) list.setAttribute('focusgroup', 'tablist nomemory')
    tabs.forEach((tab, i) => {
      tab.type = 'button'
      tab.role = 'tab'
      const panel = panels[i]
      if (!panel) return
      panel.role = 'tabpanel'
      panel.ariaLabelledByElements = [tab]
      if (!panel.querySelector('a[href], button, input, select, textarea, [tabindex]')) panel.tabIndex = 0
      this.on(panel, 'beforematch' as 'focus', () => (this.selected = i))
    })

    const choose = ({ target }: Event) => {
      const index = tabs.findIndex((tab) => tab.contains(target as Node))
      if (index < 0 || index === this.selected) return
      this.selected = index
      this.emit('tabchange', { index })
    }
    this.on(list, 'click', choose)
    this.on(list, 'focusin', choose)

    const follow = () => {
      const target = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)))
      const index = panels.findIndex((panel) => target && panel.contains(target))
      if (index >= 0) this.selected = index
    }
    this.on(window, 'hashchange' as 'change', follow)
    follow()

    const track = this.#panels
    const nearest = () => Math.round(Math.abs(track.scrollLeft) / this.#step)
    const place = (index: number, behavior: ScrollBehavior = 'instant') => {
      const left = (track.matches(':dir(rtl)') ? -index : index) * this.#step
      if (Math.abs(left - track.scrollLeft) < 1) return
      this.#moving = 'to tab'
      this.state('moving', true)
      track.scrollTo({ left, behavior })
    }

    // The tab changes when its panel is more than halfway in, before the finger lets go.
    let before = this.selected
    this.on(track, 'scroll', () => {
      if (this.#moving === 'to tab') return
      if (!this.#moving) before = this.selected
      this.#moving = 'by hand'
      this.state('moving', true)
      this.selected = nearest()
    })
    this.on(track, 'scrollend', () => {
      const byHand = this.#moving === 'by hand'
      this.selected = nearest()
      this.#moving = undefined
      this.state('moving', false)
      if (byHand && before !== this.selected) this.emit('tabchange', { index: this.selected })
    })

    let shown = false
    this.effect(() => {
      const { selected } = this
      tabs.forEach((tab, i) => {
        const on = i === selected
        tab.ariaSelected = String(on)
        tab.toggleAttribute('focusgroupstart', on)
        if (on) panels[i]?.removeAttribute('hidden')
        else panels[i]?.setAttribute('hidden', 'until-found')
        if (on) list.scrollTo({ left: tab.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2, behavior: 'smooth' })
      })
      if (this.#moving === 'by hand') return
      const smooth = shown && !matchMedia('(prefers-reduced-motion: reduce)').matches
      place(selected, smooth ? 'smooth' : 'instant')
    })

    // After the first layout, a resize or coming back from display: none, the open panel is in view.
    const resize = new ResizeObserver(() => {
      if (!this.#moving) place(this.selected)
      shown = track.clientWidth > 0
    })
    resize.observe(track)
    this.signal.addEventListener('abort', () => resize.disconnect())
  }

  /** From the start of one panel to the start of the next. */
  get #step() {
    const { paddingInlineStart, columnGap } = getComputedStyle(this.#panels)
    return this.#panels.clientWidth - 2 * Number.parseFloat(paddingInlineStart) + Number.parseFloat(columnGap) || 1
  }
}

SwipeTabs.define('swipe-tabs')

declare global {
  interface HTMLElementTagNameMap {
    'swipe-tabs': SwipeTabs
  }
}
