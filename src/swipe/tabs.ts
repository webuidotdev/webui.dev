import { UIElement, part } from '../build/element.ts'
import { calm, glide } from '../build/gesture.ts'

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
    // Firefox stops at every scroller on the way of Tab. This one has nothing to say.
    this.#panels.tabIndex = -1
    this.shadowRoot!.append(Object.assign(document.createElement('slot'), { name: 'tabs' }), this.#panels)
  }

  /** The open tab, to find it again when others come or go. */
  #open: Element | undefined

  /** The first child and what is in it. */
  get #list() {
    return this.firstElementChild as HTMLElement | null
  }
  get #tabs() {
    return [...(this.#list?.children ?? [])] as HTMLButtonElement[]
  }
  get #contents() {
    return [...this.children].slice(1) as HTMLElement[]
  }

  /** Roles and links, for the tabs that are here now. */
  #name() {
    const [list, panels] = [this.#list, this.#contents]
    if (!list) return
    list.slot = 'tabs'
    list.role = 'tablist'
    if (!list.hasAttribute('focusgroup')) list.setAttribute('focusgroup', 'tablist nomemory')
    this.#tabs.forEach((tab, i) => {
      tab.type = 'button'
      tab.role = 'tab'
      const panel = panels[i]
      if (!panel) return
      panel.role = 'tabpanel'
      tab.ariaControlsElements = [panel]
      panel.ariaLabelledByElements = [tab]
      if (!panel.querySelector('a[href], button, input, select, textarea, [tabindex]')) panel.tabIndex = 0
    })
  }

  connectedCallback() {
    super.connectedCallback()
    const indexIn = (all: Element[], place: EventTarget | null) => all.findIndex((each) => each.contains(place as Node))

    const choose = ({ target }: Event) => {
      const index = indexIn(this.#tabs, target)
      if (index < 0 || index === this.selected) return
      this.selected = index
      this.emit('tabchange', { index })
    }
    this.on(this, 'click', choose)
    this.on(this, 'focusin', choose)
    // The browser found a word in a closed panel.
    const find = ({ target }: Event) => {
      const index = indexIn(this.#contents, target)
      if (index >= 0) this.selected = index
    }
    this.on(this, 'beforematch' as 'focus', find, { capture: true })

    const follow = () => {
      const target = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)))
      const index = target ? indexIn(this.#contents, target) : -1
      if (index >= 0) this.selected = index
    }
    this.on(window, 'hashchange' as 'change', follow)
    follow()

    const track = this.#panels
    const nearest = () => Math.round(Math.abs(track.scrollLeft) / this.#step)
    const place = (index: number, jump = true) => {
      const left = (track.matches(':dir(rtl)') ? -index : index) * this.#step
      const there = Math.abs(left - track.scrollLeft) < 1
      if (there && !this.#moving) return
      // Already there, it only has to stop a move to somewhere else.
      this.#moving = there ? undefined : 'to tab'
      this.state('moving', !there)
      glide(track, left, { jump })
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
      if (track.style.scrollSnapType) return
      const byHand = this.#moving === 'by hand'
      this.selected = nearest()
      this.#moving = undefined
      this.state('moving', false)
      if (byHand && before !== this.selected) this.emit('tabchange', { index: this.selected })
    })

    let shown = false
    const show = () => {
      const { selected } = this
      const [list, tabs, panels] = [this.#list, this.#tabs, this.#contents]
      this.#open = tabs[selected]
      tabs.forEach((tab, i) => {
        const on = i === selected
        tab.ariaSelected = String(on)
        tab.toggleAttribute('focusgroupstart', on)
        if (on) panels[i]?.removeAttribute('hidden')
        else panels[i]?.setAttribute('hidden', 'until-found')
        if (!on) return
        const left = tab.offsetLeft - (list!.clientWidth - tab.offsetWidth) / 2
        list!.scrollTo({ left, behavior: calm() ? 'instant' : 'smooth' })
      })
      if (this.#moving === 'by hand') return
      place(selected, !shown)
    }
    this.#name()
    this.effect(show)

    // An app adds and removes tabs. The open one stays open, or its neighbor takes its place, unless
    // the app has chosen another one with the same change.
    const changed = new MutationObserver((records) => {
      const types = records.map(({ type }) => type)
      if (!types.includes('childList')) return
      const tabs = this.#tabs
      let index = tabs.indexOf(this.#open as HTMLButtonElement)
      if (types.includes('attributes') || !this.#open) index = this.selected
      else if (index < 0) index = Math.max(0, Math.min(this.selected, tabs.length - 1))
      this.#name()
      watch()
      const moved = index !== this.selected
      shown = false
      if (moved) this.selected = index
      else show()
      shown = track.clientWidth > 0
      if (moved) this.emit('tabchange', { index })
    })
    const watch = () => {
      changed.observe(this, { childList: true, attributeFilter: ['selected'] })
      if (this.#list) changed.observe(this.#list, { childList: true })
    }
    watch()

    // After the first layout, a resize or coming back from display: none, the open panel is in view.
    const resize = new ResizeObserver(() => {
      if (!this.#moving) place(this.selected)
      shown = track.clientWidth > 0
    })
    resize.observe(track)
    this.signal.addEventListener('abort', () => (resize.disconnect(), changed.disconnect()))
  }

  /** From the start of one panel to the start of the next. */
  get #step() {
    const { paddingInlineStart, columnGap } = getComputedStyle(this.#panels)
    return this.#panels.clientWidth - 2 * Number.parseFloat(paddingInlineStart) + Number.parseFloat(columnGap) || 1
  }
}

SwipeTabs.define('swipe-tabs')

declare global {
  interface HTMLElementEventMap {
    tabchange: CustomEvent<{ index: number }>
  }
  interface HTMLElementTagNameMap {
    'swipe-tabs': SwipeTabs
  }
}
