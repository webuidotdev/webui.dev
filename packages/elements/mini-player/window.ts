// The picture-in-picture half of <mini-player>, loaded while the browser opens the window (so the
// user gesture is spent on `requestWindow()`, not on a download). It dresses the new document like
// the page, builds a stand-in for the host there, and moves nodes between the two documents while
// keeping what a plain move loses: playback, the playhead, scroll offsets and focus.

/** A window's globals that this module reaches for (the window's own realm, not the page's). */
type Realm = Window & typeof globalThis

const EDGE = 'popover tabindex style'.split(' ')

/** Copies the page's look into the window: root attributes, color scheme, title and every stylesheet. */
export function dress(from: Document, win: Window, title: string) {
  const realm = win as Realm
  const to = win.document
  for (const { name, value } of from.documentElement.attributes) if (name !== 'style') to.documentElement.setAttribute(name, value)
  const scheme = from.querySelector('meta[name="color-scheme"]')
  if (scheme) to.head.append(to.importNode(scheme))
  to.title = title

  // Linked sheets load again from their URL (relative urls inside them keep working); inline and
  // constructed ones are rebuilt as constructed sheets, so a strict style-src needs no exemption.
  const adopted: CSSStyleSheet[] = []
  const link = (href: string, media: string) => {
    const element = to.createElement('link')
    element.rel = 'stylesheet'
    element.href = href
    if (media) element.media = media
    to.head.append(element)
  }
  const copy = (sheet: CSSStyleSheet) => {
    if (sheet.disabled) return
    const media = sheet.media.mediaText
    if (sheet.href) return link(sheet.href, media)
    try {
      const text: string[] = []
      for (const rule of sheet.cssRules) {
        const imported = (rule as CSSImportRule).styleSheet // explicit: duck-typed, the rule may come from another realm
        if (imported && 'href' in rule) link((rule as CSSImportRule).href, (rule as CSSImportRule).media.mediaText)
        else text.push(rule.cssText)
      }
      const clone = new realm.CSSStyleSheet({ media })
      clone.replaceSync(text.join('\n'))
      adopted.push(clone)
    } catch {
      // A sheet we can't read (cross-origin without CORS) or rebuild: the window goes without it.
    }
  }
  for (const sheet of from.styleSheets) copy(sheet)
  for (const sheet of from.adoptedStyleSheets) copy(sheet)
  to.adoptedStyleSheets = [...to.adoptedStyleSheets, ...adopted]
}

/**
 * A `<mini-player>` in the window that holds the content, so selectors written for the player
 * (`mini-player > video`, `#player .title`) keep matching there. It copies the host's attributes,
 * and `commandfor` buttons in the window reach it. Where the window's registry takes the
 * definition, it matches `:state(window)`.
 */
export function standIn(host: HTMLElement, win: Window) {
  const realm = win as Realm
  const tag = host.localName
  const registry = realm.customElements
  if (registry && !registry.get(tag)) {
    try {
      registry.define(
        tag,
        class extends realm.HTMLElement {
          constructor() {
            super()
            try {
              this.attachInternals().states.add('window')
            } catch {
              // No custom states: the stand-in is still a plain element with the host's attributes.
            }
          }
        },
      )
    } catch {
      // Another realm's class can't be defined here: the stand-in stays an undefined element.
    }
  }
  const element = win.document.createElement(tag)
  for (const { name, value } of host.attributes) if (!EDGE.includes(name)) element.setAttribute(name, value)
  return element
}

interface Snapshot {
  media: [HTMLMediaElement, boolean, number][]
  scroll: [Element, number, number][]
  focus: HTMLElement | null
}

/** The focused element, looking through open shadow roots. */
export function deepActive(doc: Document) {
  let active = doc.activeElement
  while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement
  return active
}

function snapshot(nodes: Node[]): Snapshot {
  const media: Snapshot['media'] = []
  const scroll: Snapshot['scroll'] = []
  let focus: HTMLElement | null = null
  const active = nodes[0] ? deepActive(nodes[0].ownerDocument ?? document) : null
  for (const node of nodes) {
    if (node.nodeType !== Node.ELEMENT_NODE) continue
    const root = node as Element
    if (active && root.contains(active)) focus = active as HTMLElement
    for (const element of [root, ...root.querySelectorAll('*')]) {
      if ('paused' in element && 'currentTime' in element) {
        const player = element as HTMLMediaElement
        media.push([player, player.paused, player.currentTime])
      }
      if (element.scrollTop || element.scrollLeft) scroll.push([element, element.scrollTop, element.scrollLeft])
    }
  }
  return { media, scroll, focus }
}

/**
 * Moves `nodes` into `parent` (in another document), before `before` when it is still a child,
 * then restores what the move dropped. Media keeps playing from the same time; scroll offsets come
 * back once the new document has laid them out; focus follows the focused node.
 */
export function move(nodes: Node[], parent: Element, before: Node | null = null) {
  const saved = snapshot(nodes)
  const fragment = parent.ownerDocument.createDocumentFragment()
  fragment.append(...nodes)
  parent.insertBefore(fragment, before?.parentNode === parent ? before : null)
  const view = parent.ownerDocument.defaultView
  for (const [player, paused, time] of saved.media) {
    if (Math.abs(player.currentTime - time) > 0.25) player.currentTime = time
    if (!paused && player.paused) player.play().catch(() => {})
  }
  const scroll = () => {
    for (const [element, top, left] of saved.scroll) {
      element.scrollTop = top
      element.scrollLeft = left
    }
  }
  scroll()
  view?.requestAnimationFrame(scroll)
  saved.focus?.focus({ preventScroll: true })
}
