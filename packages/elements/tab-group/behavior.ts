import {
  authored,
  computed,
  fill,
  keyboardInitiated,
  onScopeDispose,
  shallowRef,
  trackModality,
  unfill,
  useAdaptive,
  useElement,
  useId,
  useReducedMotion,
  useRovingFocus,
  useSnapEngine,
  useViewTransition,
  watch,
  watchEffect,
} from '@ui/core'
import type { TabGroup } from './schema'
import {
  COMMANDS,
  FOCUSABLE,
  FORWARDED,
  NOT_PANELS,
  commandOf,
  goTarget,
  implicitSubmission,
  motionOff,
  submitImplicitly,
  supportsUntilFound,
  trackEnter,
  watchInvokers,
  type Command,
} from './shared'

/** The behavior: runs once per mount, in an effect scope the element owns (docs/plan.md §3.4). */
export default function behavior() {
  // <tab-group>: APG tabs over the author's tab list and panels. The element fills in the roles,
  // ids and relations the author left out, keeps aria-selected, the roving tab stop and the panels'
  // `hidden="until-found"` in step with the selected tab, and adds what the platform lacks: arrow
  // keys (useRovingFocus), find-in-page selection (`beforematch`), hash sync, directional view
  // transitions between panels and, in swipe mode, a scroll-snap pager (useSnapEngine) whose page
  // follows the selected tab. It renders nothing and writes on author nodes only what
  // docs/contracts/element-api.md §1.1 allows.
  //
  // Order in this file: every piece of reactive state, then the functions, then the watchers and
  // listeners, so no callback can run before the state it reads exists.

  const { host, props, state, dispatch, onCommand, warn } = useElement<typeof TabGroup>()

  /* ================================================================ state */

  const listeners = new AbortController()
  const { signal } = listeners
  const baseId = useId()
  let idCount = 0
  const tag = host.localName
  /** Read once per mount: `hidden="until-found"` for inactive panels, else plain `hidden`. */
  const untilFound = supportsUntilFound()
  const hasScrollEnd = 'onscrollend' in window

  /** Bumps when the structure changes: tabs, panels, their roles, values or disabled states. */
  const revision = shallowRef(0)
  /** Bumps (once a frame) when content inside a panel changes, which can change its tab stop. */
  const contentRevision = shallowRef(0)
  let contentFrame = 0

  const warned = new Set<string>()
  /** Development warnings, once each; callers guard with import.meta.env.DEV so the text isn't shipped. */
  const warnOnce = (message: string) => {
    if (warned.has(message)) return
    warned.add(message)
    warn(message)
  }

  /** Keeps an array computed stable while its items are the same, so watchers only run on real changes. */
  function stable<T>(previous: readonly T[] | undefined, next: T[]): T[] {
    return previous && previous.length === next.length && previous.every((item, i) => item === next[i]) ? (previous as T[]) : next
  }

  /** Nested tab groups own their own parts. */
  const owned = (el: Element) => el.parentElement?.closest(tag) === host

  const tablist = computed<HTMLElement | null>(() => {
    void revision.value
    for (const el of host.querySelectorAll<HTMLElement>('[role="tablist"], [data-part="tablist"]')) if (owned(el)) return el
    return null
  })

  const tabs = computed<HTMLElement[]>((previous) => {
    void revision.value
    const list = tablist.value
    if (!list) return stable(previous, [])
    const roled = [...list.querySelectorAll<HTMLElement>('[role="tab"]')].filter(owned)
    const next = roled.length ? roled : [...list.children].filter((el): el is HTMLButtonElement => el instanceof HTMLButtonElement)
    return stable(previous, next)
  })

  /** The optional panels container; swipe mode turns it into the pager. */
  const container = computed<HTMLElement | null>(() => {
    void revision.value
    return host.querySelector<HTMLElement>(':scope > [data-part="panels"]')
  })

  const panels = computed<HTMLElement[]>((previous) => {
    void revision.value
    const parent = container.value ?? host
    const list = tablist.value
    const candidates = [...parent.children].filter(
      (el): el is HTMLElement =>
        el instanceof HTMLElement &&
        !NOT_PANELS.has(el.localName) &&
        el !== list &&
        !(list && el.contains(list)) &&
        el.getAttribute('data-part') !== 'panels',
    )
    const marked = candidates.filter((el) => el.getAttribute('role') === 'tabpanel' || el.getAttribute('data-part') === 'panel')
    return stable(previous, marked.length ? marked : candidates)
  })

  /** Tab → panel: an `aria-controls` the author wrote wins, the rest pair up in order. */
  const pairs = computed(() => {
    const map = new Map<HTMLElement, HTMLElement>()
    const free = [...panels.value]
    for (const tab of tabs.value) {
      const id = authored(tab, 'aria-controls')?.trim().split(/\s+/)[0]
      const panel = id ? free.find((candidate) => candidate.id === id) : undefined
      if (!panel) continue
      map.set(tab, panel)
      free.splice(free.indexOf(panel), 1)
    }
    for (const tab of tabs.value) {
      if (map.has(tab)) continue
      const panel = free.shift()
      if (panel) map.set(tab, panel)
    }
    return map
  })

  const vertical = computed(() => props.orientation === 'vertical')

  /** The selected tab. */
  const current = shallowRef<HTMLElement | null>(null)
  /** Where the selected tab was, for when it is removed. */
  let lastIndex = -1
  /** The first selection reads the hash before the value. */
  let initialized = false
  /**
   * Input semantics: the value attribute selects until a person or a property set picks a tab.
   * The runtime counts every write to the value property as dirty, the group's own included (the
   * first selection, an index or unknown value read back as the tab's value), so the group keeps its
   * own flag and applies the attribute changes the runtime then ignores.
   */
  let dirty = props.value !== (host.getAttribute('value') ?? '')
  /** The value the group itself wrote last, told apart from property sets. */
  let ownValue: string | undefined

  // Swipe mode.
  const swipeQuery = computed(() => {
    const value = props.swipe.trim()
    if (value === 'none' || value === 'false') return ''
    if (value === '' || value === 'touch') return '(pointer: coarse)'
    if (value === 'always') return 'all'
    return value
  })
  const swipeMatches = useAdaptive(swipeQuery)
  const pagerOn = computed(() => swipeMatches.value && !!container.value && !vertical.value)
  /** The scroller the snap engine watches: the panels container while the pager is on. */
  const pager = shallowRef<HTMLElement | null>(null)
  const paged = computed(() => (container.value ? panels.value.filter((panel) => panel.parentElement === container.value) : []))
  let swiping = false
  let touching = false
  /** The finger lifted during this gesture: the page it is heading for can be selected before it rests. */
  let released = false
  /** The tab of the page a released gesture is heading for (`scrollsnapchanging`, Chromium). */
  let heading: HTMLElement | undefined
  let settleTimer: ReturnType<typeof setTimeout> | undefined
  let headingTimer: ReturnType<typeof setTimeout> | undefined

  // Motion.
  const reduced = useReducedMotion()
  const transitions = useViewTransition()
  let transitionToken = 0

  // Invokers of this group's commands: found by `commandfor`, or met through `event.source`.
  const sources = new Set<HTMLButtonElement>()

  const hashOn = computed(() => props.sync.trim().toLowerCase() === 'hash')

  const roving = useRovingFocus(tablist, tabs, {
    orientation: () => (vertical.value ? 'vertical' : 'horizontal'),
    loop: true,
    // aria-disabled tabs stay reachable, so screen reader users learn they exist (APG); selecting
    // them is refused. Natively disabled tabs are passed over.
    onFocusChange: (_, tab) => {
      // Automatic activation: focus is selection (APG). Manual waits for Enter, Space or a click.
      if (props.activation !== 'manual') select(tab, { reason: 'user' })
    },
  })

  // Only a person's swipe selects a tab from the pager (the engine attributes every scroll): the
  // group's own page changes pass other pages on their way, and a re-snap the browser does on its
  // own (a resize, a rotation, content changing size) is undone by the engine (`userOnly`).
  const engine = useSnapEngine(pager, {
    targets: () => (pager.value ? paged.value : []),
    axis: 'inline',
    userOnly: true,
    onChange: (index, _previous, { reason }) => {
      if (reason !== 'user') return
      const tab = tabOfPage(index)
      if (tab && tab !== current.value) select(tab, { reason: 'user', fromPager: true })
    },
    // A released swipe selects the page it is heading for while it still glides (Chromium).
    onPending: (index, { reason }) => {
      if (reason !== 'user') return
      heading = tabOfPage(index)
      if (released) selectHeading()
    },
  })

  /* ============================================================== functions */

  const panelOf = (tab: HTMLElement | null | undefined) => (tab ? pairs.value.get(tab) : undefined)

  function tabOfPanel(panel: Element) {
    for (const [tab, candidate] of pairs.value) if (candidate === panel) return tab
    return undefined
  }

  function tabOfPage(index: number) {
    const panel = paged.value[index]
    return panel ? tabOfPanel(panel) : undefined
  }

  const disabled = (tab: HTMLElement) => tab.matches(':disabled') || tab.getAttribute('aria-disabled') === 'true'

  /** A tab's value: its `data-value`, else its index. */
  function valueOf(tab: HTMLElement) {
    const value = tab.getAttribute('data-value')?.trim()
    return value || String(tabs.value.indexOf(tab))
  }

  /** The tab a value names: by value, else by index for tabs that have values of their own. */
  function tabFor(value: string) {
    const list = tabs.value
    const found = list.find((tab) => valueOf(tab) === value)
    if (found) return found
    return /^\d+$/.test(value) ? list[Number(value)] : undefined
  }

  /** The hash key of a tab: its `data-value`, else its panel's id. */
  function keyOf(tab: HTMLElement) {
    return tab.getAttribute('data-value')?.trim() || panelOf(tab)?.id || tab.id
  }

  /**
   * The tab the location hash names: a value, a panel or tab id, or anything inside a panel.
   * `ids` matches only panels and what is inside them: a fragment link, whatever `sync` says.
   */
  function hashTab(ids = false) {
    const raw = location.hash.slice(1)
    if (!raw) return undefined
    let key = raw
    try {
      key = decodeURIComponent(raw)
    } catch {
      // A malformed escape: match the raw text.
    }
    const list = tabs.value
    const named = list.find((tab) => panelOf(tab)?.id === key || (!ids && (tab.getAttribute('data-value')?.trim() === key || tab.id === key)))
    if (named) return named
    const root = host.getRootNode() as Document | ShadowRoot
    const target = root.getElementById?.(key)
    if (!target) return undefined
    return list.find((tab) => panelOf(tab)?.contains(target))
  }

  function writeHash(tab: HTMLElement) {
    const key = keyOf(tab)
    if (!key) return
    const url = new URL(location.href)
    url.hash = key
    // Replaces the entry: switching tabs is not navigation, and replaceState never scrolls.
    if (url.href !== location.href) history.replaceState(history.state, '', url)
  }

  /** The tab to select when none is: the hash, the value, one marked selected, a neighbor, the first enabled. */
  function initialTab() {
    const list = tabs.value
    if (!list.length) return undefined
    // A fragment link into a panel may be followed before the group mounts (the browser already
    // revealed that panel): its tab wins. With sync="hash" the hash can also name a value.
    if (!initialized) {
      const fromHash = hashTab(!hashOn.value)
      if (fromHash) return fromHash
    }
    if (props.value) {
      const named = tabFor(props.value)
      if (named) return named
    }
    const marked = list.find((tab) => tab.getAttribute('aria-selected') === 'true')
    if (marked) return marked
    if (lastIndex >= 0) {
      const start = Math.min(lastIndex, list.length - 1)
      for (let offset = 0; offset < list.length; offset++) {
        for (const candidate of [list[start - offset], list[start + offset]]) if (candidate && !disabled(candidate)) return candidate
      }
    }
    return list.find((tab) => !disabled(tab)) ?? list[0]
  }

  /** Shows the selected tab's panel and hides the others (find-in-page can still reveal them). */
  function showPanels() {
    const active = panelOf(current.value)
    const paging = !!pager.value
    for (const [, panel] of pairs.value) {
      const on = panel === active
      if (paging && !untilFound) {
        // Without hidden="until-found" a hidden page would lose its box, so pages stay laid out:
        // inactive ones are hidden from assistive tech here and from sight by the mechanics.
        if (panel.hasAttribute('hidden')) panel.removeAttribute('hidden')
        if (on) unfill(panel, 'aria-hidden')
        else fill(panel, 'aria-hidden', 'true')
      } else {
        unfill(panel, 'aria-hidden')
        if (on) {
          if (panel.hasAttribute('hidden')) panel.removeAttribute('hidden')
        } else {
          const value = untilFound ? 'until-found' : ''
          if (panel.getAttribute('hidden') !== value) panel.setAttribute('hidden', value)
        }
      }
    }
    updatePanelStops()
  }

  /**
   * APG: a panel without focusable content is a tab stop itself, so keyboard users reach it right
   * after the tab list. Only the visible one: a hidden="until-found" panel keeps its own box, so it
   * would stay focusable.
   */
  function updatePanelStops() {
    const active = panelOf(current.value)
    for (const [, panel] of pairs.value) {
      if (panel === active && !panel.querySelector(FOCUSABLE)) fill(panel, 'tabindex', '0')
      else unfill(panel, 'tabindex')
    }
  }

  function rtl() {
    return getComputedStyle(host).direction === 'rtl'
  }

  /**
   * Switches the visible panel, inside a directional view transition when it should move:
   * element-scoped where supported, else document-wide, else instant (webui.dev/transitions).
   */
  function render(from: number, to: number, animate: boolean) {
    const moving =
      animate &&
      from >= 0 &&
      !props.instant &&
      !reduced.value &&
      !motionOff(host) &&
      !keyboardInitiated() &&
      host.isConnected &&
      (typeof host.checkVisibility !== 'function' || host.checkVisibility())
    if (!moving) {
      showPanels()
      return
    }
    const types = ['tab-group', to > from ? 'forward' : 'back']
    if (vertical.value) types.push('vertical')
    else if (rtl()) types.push('rtl')
    const token = ++transitionToken
    // The state names the visible panel `tab-panel` (document mechanics) for both snapshots.
    state('transitioning', true)
    // A document transition's pseudo-elements inherit from the root: `forward` gives them the group's values.
    const result = transitions.run(showPanels, { scope: host, types, forward: FORWARDED })
    const done = () => {
      if (token === transitionToken) state('transitioning', false)
    }
    result.finished.then(done, done)
  }

  /** Scrolls a scrolling tab list so the tab is in view, without scrolling the page. */
  function revealTab(tab: HTMLElement, instant: boolean) {
    const list = tablist.value
    if (!list || !list.contains(tab)) return
    const inline = !vertical.value
    const overflow = inline ? list.scrollWidth - list.clientWidth : list.scrollHeight - list.clientHeight
    if (overflow <= 1) return
    const box = list.getBoundingClientRect()
    const rect = tab.getBoundingClientRect()
    const start = inline ? box.left : box.top
    const end = inline ? box.right : box.bottom
    const size = end - start
    const margin = Math.min(48, size / 6)
    const tabStart = inline ? rect.left : rect.top
    const tabEnd = inline ? rect.right : rect.bottom
    let delta = 0
    if (tabStart < start + margin) delta = tabStart - start - margin
    else if (tabEnd > end - margin) delta = tabEnd - end + margin
    if (Math.abs(delta) < 1) return
    const behavior: ScrollBehavior = instant || reduced.value ? 'instant' : 'smooth'
    list.scrollBy(inline ? { left: delta, behavior } : { top: delta, behavior })
  }

  interface SelectOptions {
    /** `user` fires `change`; `program` (the value property) and `init` don't. */
    reason: 'user' | 'program' | 'init'
    /** False switches panels at once (find-in-page, hash changes). */
    animate?: boolean
    /** The pager already rests on the panel. */
    fromPager?: boolean
  }

  function select(tab: HTMLElement | null | undefined, { reason, animate = true, fromPager = false }: SelectOptions) {
    if (!tab || tab === current.value) return false
    if (reason === 'user' && disabled(tab)) return false
    const list = tabs.value
    const previous = current.value
    const from = previous ? list.indexOf(previous) : -1
    const to = list.indexOf(tab)
    const previousValue = previous && list.includes(previous) ? valueOf(previous) : ''
    current.value = tab
    lastIndex = to
    initialized = true
    const value = valueOf(tab)
    writeValue(value, reason === 'user')
    // The tab stop follows the selection (APG: focus enters the list on the selected tab).
    roving.active.value = to
    const instant = reason === 'init' || !animate || keyboardInitiated()

    if (pager.value) {
      showPanels()
      if (!fromPager) pageTo(tab, instant)
    } else if (reason === 'init') {
      showPanels()
    } else {
      render(from, to, animate)
    }
    revealTab(tab, instant)
    if (reason === 'init') return true
    if (hashOn.value) writeHash(tab)
    if (reason === 'user') {
      dispatch('change', { event: new CustomEvent('change', { bubbles: true, detail: { value, previous: previousValue } }) })
    }
    return true
  }

  function writeValue(value: string, user: boolean) {
    if (user) dirty = true
    if (props.value === value) return
    ownValue = value
    props.value = value
  }

  /** Next or previous enabled tab, without wrapping (commands). */
  function step(direction: 1 | -1) {
    const list = tabs.value
    for (let i = list.indexOf(current.value!) + direction; i >= 0 && i < list.length; i += direction) {
      const tab = list[i]
      if (tab && !disabled(tab)) return tab
    }
    return undefined
  }

  /* ------------------------------------------------------------------ pager */

  function setSwiping(on: boolean) {
    if (swiping === on) return
    swiping = on
    state('swiping', on)
  }

  /** Neighbors stay rendered while the pager moves, and hide again once it rests. */
  function scheduleSettle() {
    clearTimeout(settleTimer)
    settleTimer = setTimeout(() => {
      if (!touching) settle()
    }, hasScrollEnd ? 400 : 150)
  }

  /** The pager rests. */
  function settle() {
    setSwiping(false)
    clearTimeout(headingTimer)
    heading = undefined
    released = false
  }

  /** A released swipe selects the page it is heading for while it still glides (Chromium). */
  function selectHeading() {
    clearTimeout(headingTimer)
    const tab = heading
    heading = undefined
    if (tab && engine.source() === 'user' && tab !== current.value) select(tab, { reason: 'user', fromPager: true })
  }

  function pageTo(tab: HTMLElement, instant: boolean) {
    const panel = panelOf(tab)
    const index = panel ? paged.value.indexOf(panel) : -1
    const el = pager.value
    if (index < 0 || !el) return
    // The engine's own scrolls never select a tab, even when a press inside a page (a --next button)
    // started them.
    if (!instant && !reduced.value) {
      // A far page: jump next to it, then slide the last page, so only neighbors ever render
      // (a native pager does the same).
      const from = engine.index.value
      if (from >= 0 && Math.abs(index - from) > 1) engine.snapTo(index - Math.sign(index - from), { instant: true })
      setSwiping(true)
      scheduleSettle()
    }
    engine.snapTo(index, { instant })
  }

  /* --------------------------------------------------------------- invokers */

  function invokers() {
    const found = new Set<HTMLButtonElement>()
    const root = host.getRootNode()
    if (host.id && (root instanceof Document || root instanceof ShadowRoot)) {
      for (const button of root.querySelectorAll<HTMLButtonElement>(`button[commandfor="${CSS.escape(host.id)}"]`)) found.add(button)
    }
    for (const source of sources) {
      const target = (source as HTMLButtonElement & { commandForElement?: Element | null }).commandForElement
      if (source.isConnected && (target === host || source.getAttribute('commandfor') === host.id)) found.add(source)
      else sources.delete(source)
    }
    return [...found].filter((button) => COMMANDS.has(commandOf(button)))
  }

  /** Invokers follow the selection: --prev/--next are aria-disabled at the ends, --go marks its tab current. */
  function syncInvokers() {
    const tab = current.value
    const atStart = !tab || !step(-1)
    const atEnd = !tab || !step(1)
    for (const button of invokers()) {
      switch (commandOf(button) as Command) {
        case '--prev':
          if (atStart) button.setAttribute('aria-disabled', 'true')
          else button.removeAttribute('aria-disabled')
          break
        case '--next':
          if (atEnd) button.setAttribute('aria-disabled', 'true')
          else button.removeAttribute('aria-disabled')
          break
        case '--go': {
          const target = goTarget(button)
          const named = target === null ? undefined : typeof target === 'string' ? tabFor(target) : tabs.value[target]
          if (named && named === tab) button.setAttribute('aria-current', 'true')
          else button.removeAttribute('aria-current')
          break
        }
      }
    }
  }

  function remember(source: Element | null) {
    if (source instanceof HTMLButtonElement) sources.add(source)
  }

  /* ============================================================ structure */

  const observer = new MutationObserver((records) => {
    let structural = false
    let content = false
    const inside = [...pairs.value.values()]
    for (const record of records) {
      const target = record.target
      // Changes inside a panel (its own children included) only move its tab stop.
      const panel = inside.find((candidate) => candidate.contains(target))
      if (panel && (target !== panel || record.type === 'childList')) content = true
      else structural = true
    }
    if (structural) revision.value++
    if (content && !contentFrame) {
      contentFrame = requestAnimationFrame(() => {
        contentFrame = 0
        contentRevision.value++
      })
    }
  })
  observer.observe(host, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['role', 'data-part', 'data-value', 'disabled', 'aria-disabled', 'aria-controls'],
  })

  // Roles, ids and relations: only what the author left out is filled in. aria-selected is state.
  watchEffect(() => {
    const list = tablist.value
    if (list) {
      fill(list, 'role', 'tablist')
      if (vertical.value) fill(list, 'aria-orientation', 'vertical')
      else unfill(list, 'aria-orientation')
    }
    const selected = current.value
    for (const tab of tabs.value) {
      fill(tab, 'role', 'tab')
      if (!tab.id) tab.id = `${baseId}-tab-${++idCount}`
      const panel = panelOf(tab)
      if (panel) {
        if (!panel.id) panel.id = `${baseId}-panel-${++idCount}`
        fill(tab, 'aria-controls', panel.id)
        fill(panel, 'role', 'tabpanel')
        fill(panel, 'aria-labelledby', tab.id)
      } else {
        unfill(tab, 'aria-controls')
      }
      // Nothing is selected before the first selection, which reads an aria-selected the author wrote.
      if (!selected) continue
      const selectedValue = String(tab === selected)
      if (tab.getAttribute('aria-selected') !== selectedValue) tab.setAttribute('aria-selected', selectedValue)
    }
  })

  // Panels that stopped being panels give back what the group wrote on them.
  watch(panels, (list, previous) => {
    for (const panel of previous ?? []) {
      if (list.includes(panel)) continue
      unfill(panel, 'role')
      unfill(panel, 'aria-labelledby')
      unfill(panel, 'aria-hidden')
      unfill(panel, 'tabindex')
    }
  })

  watchEffect(() => state('vertical', vertical.value))

  /* ============================================================== selection */

  // A selected tab that is removed hands the selection to its neighbor (no `change`, as a <select>
  // whose selected option is removed). The first run is the initial selection.
  watch(
    tabs,
    (list) => {
      if (current.value && list.includes(current.value)) return
      if (current.value) current.value = null
      select(initialTab(), { reason: 'init' })
    },
    { immediate: true },
  )

  // Pairs change when panels arrive after their tabs (streaming HTML, frameworks).
  watch(pairs, () => {
    if (current.value) showPanels()
  })

  // The value property or attribute selects a tab; an unknown value reads back as the current one.
  watch(
    () => props.value,
    (value) => {
      // A property set (not the group's own write, not the attribute) makes the value dirty.
      if (value !== ownValue && value !== (host.getAttribute('value') ?? '')) dirty = true
      const tab = current.value
      if (tab && valueOf(tab) === value) return
      let next = tabFor(value)
      if (!next) {
        // A framework may add the tab and set the value in the same task, before the observer ran.
        revision.value++
        next = tabFor(value)
      }
      if (next) select(next, { reason: 'program' })
      else if (tab) writeValue(valueOf(tab), false)
    },
  )

  // The value attribute while the value is clean: the runtime ignores it once the group has written.
  const valueObserver = new MutationObserver(() => {
    if (dirty) return
    const value = host.getAttribute('value') ?? ''
    if (props.value !== value) select(tabFor(value), { reason: 'program' })
  })
  valueObserver.observe(host, { attributes: true, attributeFilter: ['value'] })

  // A tab's data-value can change under it.
  watch([current, revision], ([tab]) => {
    if (tab) writeValue(valueOf(tab), false)
  })

  watch(contentRevision, updatePanelStops)

  /* ============================================================== interaction */

  trackModality()
  trackEnter()

  function tabFromEvent(event: Event) {
    const target = event.target
    if (!(target instanceof Element)) return undefined
    return tabs.value.find((tab) => tab === target || tab.contains(target))
  }

  host.addEventListener(
    'click',
    (event) => {
      const tab = tabFromEvent(event)
      if (!tab) return
      // A <button> tab inside a form would submit it (type defaults to submit).
      if (tab instanceof HTMLButtonElement && tab.type !== 'button' && tab.form) {
        event.preventDefault()
        // Enter in a field clicked the form's first submit button, a tab: submit as intended instead.
        if (implicitSubmission(event, tab)) {
          submitImplicitly(tab.form)
          return
        }
      }
      if (disabled(tab)) return
      select(tab, { reason: 'user' })
    },
    { signal },
  )

  // Tabs that aren't buttons get Enter and Space from here; buttons turn them into clicks natively.
  host.addEventListener(
    'keydown',
    (event) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return
      if (event.key !== 'Enter' && event.key !== ' ') return
      const tab = tabFromEvent(event)
      if (!tab || tab !== event.target || tab instanceof HTMLButtonElement) return
      event.preventDefault()
      if (!disabled(tab)) select(tab, { reason: 'user' })
    },
    { signal },
  )

  // Manual activation: once focus leaves the tab list, the tab stop goes back to the selected tab.
  host.addEventListener(
    'focusout',
    (event) => {
      const list = tablist.value
      const next = event.relatedTarget
      if (!list || !(event.target instanceof Node) || !list.contains(event.target)) return
      if (next instanceof Node && list.contains(next)) return
      const index = current.value ? tabs.value.indexOf(current.value) : -1
      if (index >= 0) roving.active.value = index
    },
    { signal },
  )

  // Find in page (and fragment links) reveal a hidden="until-found" panel: select its tab.
  host.addEventListener(
    'beforematch',
    (event) => {
      const panel = event.target instanceof Element ? event.target : null
      const tab = panel ? tabOfPanel(panel) : undefined
      if (tab) select(tab, { reason: 'user', animate: false })
    },
    { signal },
  )

  watch(
    hashOn,
    (on, _, onCleanup) => {
      if (!on) return
      const controller = new AbortController()
      addEventListener(
        'hashchange',
        () => {
          const tab = hashTab()
          if (tab) select(tab, { reason: 'user', animate: false })
        },
        { signal: controller.signal },
      )
      onCleanup(() => controller.abort())
    },
    { immediate: true },
  )

  onCommand('--next', (event) => {
    remember(event.source)
    select(step(1), { reason: 'user' })
    syncInvokers()
  })

  onCommand('--prev', (event) => {
    remember(event.source)
    select(step(-1), { reason: 'user' })
    syncInvokers()
  })

  onCommand('--go', (event) => {
    remember(event.source)
    const target = goTarget(event.source)
    if (target === null) {
      if (import.meta.env.DEV) warnOnce('--go needs data-value (a tab value) or data-index (from 0) on the invoker')
      return
    }
    const tab = typeof target === 'string' ? tabFor(target) : tabs.value[target]
    select(tab, { reason: 'user' })
    syncInvokers()
  })

  watch([current, tabs], syncInvokers, { immediate: true })

  // Invokers rendered after the group (a framework footer, a lazy step bar) are synced when they arrive.
  {
    const root = host.getRootNode()
    if (host.id && (root instanceof Document || root instanceof ShadowRoot)) {
      let queued = false
      const stop = watchInvokers(root, () => {
        if (queued) return
        queued = true
        queueMicrotask(() => {
          queued = false
          syncInvokers()
        })
      })
      onScopeDispose(stop)
    }
  }

  /* ================================================================== pager */

  watch(
    [pagerOn, container],
    ([on, el], _, onCleanup) => {
      state('swipe', on)
      if (!on || !el) {
        pager.value = null
        setSwiping(false)
        if (current.value) showPanels()
        return
      }
      pager.value = el
      showPanels()
      const panel = panelOf(current.value)
      const index = panel ? paged.value.indexOf(panel) : -1
      if (index >= 0) engine.snapTo(index, { instant: true })

      const controller = new AbortController()
      const options = { passive: true, signal: controller.signal }
      el.addEventListener(
        'touchstart',
        () => {
          touching = true
          released = false
          // Neighbors render before the first frame of the swipe (scrolling runs off the main thread).
          setSwiping(true)
        },
        options,
      )
      for (const type of ['touchend', 'touchcancel'] as const) {
        el.addEventListener(
          type,
          (event) => {
            touching = ((event as TouchEvent).touches?.length ?? 0) > 0
            if (touching) return
            scheduleSettle()
            if (engine.source() !== 'user') return
            // The page the swipe heads for is known once the fling starts: select it then, so the
            // tab strip moves with the page instead of after it.
            released = true
            clearTimeout(headingTimer)
            headingTimer = setTimeout(selectHeading, 100)
          },
          options,
        )
      }
      el.addEventListener(
        'scroll',
        () => {
          setSwiping(true)
          scheduleSettle()
        },
        options,
      )
      if (hasScrollEnd) {
        el.addEventListener(
          'scrollend',
          () => {
            if (touching) return
            clearTimeout(settleTimer)
            settle()
          },
          options,
        )
      }
      onCleanup(() => {
        controller.abort()
        touching = false
        released = false
        heading = undefined
        clearTimeout(settleTimer)
        clearTimeout(headingTimer)
      })
    },
    { immediate: true },
  )

  /* ================================================================ checks */

  if (import.meta.env.DEV) {
    // After the document has parsed, so streamed-in panels don't warn.
    const parsed = shallowRef(document.readyState !== 'loading')
    if (!parsed.value) document.addEventListener('DOMContentLoaded', () => (parsed.value = true), { once: true, signal })
    watchEffect(() => {
      if (!parsed.value || !tablist.value) return
      if (tabs.value.length !== panels.value.length) {
        warnOnce(`${tabs.value.length} tabs and ${panels.value.length} panels: give every tab one panel, in the same order`)
      }
      const swipe = props.swipe.trim()
      if (swipe !== 'none' && !container.value) warnOnce('swipe needs the panels inside one container: <div data-part="panels">…</div>')
      if (swipe !== 'none' && vertical.value) warnOnce('swipe pages horizontally, so it is off for vertical tabs')
      if (tabs.value.some((tab) => tab instanceof HTMLButtonElement && tab.form && !tab.hasAttribute('type'))) {
        warnOnce('tabs inside a form need type="button"; the group keeps them from submitting meanwhile')
      }
    })
  }

  onScopeDispose(() => {
    // Roles, ids, aria-selected and hidden stay: they are valid without behavior, and a group moved
    // or re-inserted later shows the same tab without a flash.
    listeners.abort()
    observer.disconnect()
    valueObserver.disconnect()
    cancelAnimationFrame(contentFrame)
    clearTimeout(settleTimer)
    clearTimeout(headingTimer)
    transitionToken++
  })
}
