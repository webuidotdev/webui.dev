import { UIElement } from '../build/element.ts'

/**
 * Tabs. The first child holds the buttons, every other child is a panel, in the same order.
 * Links to an id inside a panel and the browser's find in page open the right tab.
 */
export class SwipeTabs extends UIElement {
  static props = { selected: Number }
  /** Index of the open tab, kept in the `selected` attribute. */
  declare selected: number

  connectedCallback() {
    super.connectedCallback()
    const list = this.firstElementChild as HTMLElement
    const tabs = [...list.children] as HTMLButtonElement[]
    const panels = [...this.children].slice(1) as HTMLElement[]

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

    this.effect(() => {
      tabs.forEach((tab, i) => {
        const on = i === this.selected
        tab.ariaSelected = String(on)
        tab.toggleAttribute('focusgroupstart', on)
        if (on) panels[i]?.removeAttribute('hidden')
        else panels[i]?.setAttribute('hidden', 'until-found')
        if (on) list.scrollTo({ left: tab.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2, behavior: 'smooth' })
      })
    })
  }
}

SwipeTabs.define('swipe-tabs')

declare global {
  interface HTMLElementTagNameMap {
    'swipe-tabs': SwipeTabs
  }
}
