import {
  computed,
  fill,
  keyboardInitiated,
  onScopeDispose,
  shallowRef,
  shouldCommit,
  trackModality,
  unfill,
  useElement,
  useId,
  usePointerDrag,
  useReducedMotion,
  useViewTransition,
  watch,
  type TransitionResult,
} from '@ui/core'
import type { ViewChangeDetail, ViewDirection, ViewStack } from './schema'
import type { SwipeTracks } from './swipe'
import {
  COMMIT_SHARE,
  EDGE_GUARD,
  EDGE_ZONE,
  ENTRY_KEY,
  FORWARDED,
  MORPH_CLASS,
  PARALLAX,
  deepActiveElement,
  focusable,
  headingOf,
  hashName,
  historyMode,
  newEntryId,
  parseRecord,
  sameList,
  scrollParent,
  scrolls,
  startsWith,
  type HistoryRecord,
} from './shared'

/** The behavior: runs once per mount, in an effect scope the element owns (docs/plan.md §3.4). */
export default function behavior() {
  // <view-stack>: a navigation stack of author-owned views. One view is shown, the others are
  // `hidden`. `--push` shows a view on top, `--back` pops, `--reset` returns to the first view.
  // Changes run inside a view transition (element-scoped → document → instant, through
  // webui.dev/transitions) typed `view-stack` + `push`/`pop` (+ `zoom`, `rtl`), so the skin
  // animates them with :active-view-transition-type(). A finger dragged from the inline-start edge
  // scrubs the pop (swipe.ts, loaded on demand). The `history` attribute adds history entries.
  // Writes on author nodes: `hidden` on views, `inert` on the view a swipe reveals (an exception
  // to §1.1, see README), `aria-labelledby` on views, `id` and `tabindex="-1"` on headings,
  // `aria-disabled` on back invokers (§1.1).

  const { host, props, state, dispatch, onCommand, expose, warn, slotted, part } = useElement<typeof ViewStack>()

  trackModality()
  const reduced = useReducedMotion()
  const transitions = useViewTransition()
  const listeners = new AbortController()
  const { signal } = listeners
  const baseId = useId()
  let idCount = 0

  /* ================================================================ views */

  const children = slotted()
  const views = computed(() =>
    children.value.filter((node): node is HTMLElement => node instanceof HTMLElement && node.hasAttribute('data-view')),
  )
  const nameOf = (view: Element) => view.getAttribute('data-view') ?? ''
  const viewOf = (name: string | undefined) => (name ? views.value.find((view) => nameOf(view) === name) : undefined)
  const exists = (name: string) => !!viewOf(name)

  /** One level of the stack. The invoker is where focus returns when the level is popped. */
  interface Entry {
    name: string
    invoker: HTMLElement | null
    zoom: boolean
    /** The view's own scroll position when it was covered, restored when it shows again. */
    scroll: number
  }

  let entries: Entry[] = []

  interface Swipe {
    current: HTMLElement
    previous: HTMLElement
    sign: 1 | -1
    width: number
    /** Progress when this drag grabbed the views: 0 from rest, more when caught mid-release. */
    base: number
    progress: number
    tracks?: SwipeTracks
    releasing: boolean
  }

  /** The swipe back in progress (swipe.ts). */
  let swipe: Swipe | null = null
  let swipeModule: Promise<typeof import('./swipe')> | undefined
  const loadSwipe = () => (swipeModule ??= import('./swipe'))
  let ready = false
  /** True once the first stack is shown: later jumps manage focus. */
  let mountedOnce = false
  /** The view on screen, for watchers (large titles). */
  const shown = shallowRef<HTMLElement | null>(null)

  const top = () => entries.at(-1)
  const names = () => entries.map((entry) => entry.name)
  const entry = (name: string, invoker: HTMLElement | null = null, zoom = false): Entry => ({ name, invoker, zoom, scroll: 0 })

  /** True when `invoker` targets this stack with `commandfor`. */
  function targetsHost(invoker: Element) {
    const explicit = (invoker as HTMLButtonElement & { commandForElement?: Element | null }).commandForElement
    if (explicit) return explicit === host
    return !!host.id && invoker.getAttribute('commandfor') === host.id
  }

  /**
   * The path from the first view to `name`, read from the `--push` invokers inside the views:
   * a deep link (the `view` attribute, a restored hash, a view left visible in the markup) can
   * then go back the way a person would have come.
   */
  function pathTo(name: string) {
    const parents = new Map<string, string>()
    for (const view of views.value) {
      const parent = nameOf(view)
      for (const invoker of view.querySelectorAll('[command="--push"][data-view]')) {
        const child = invoker.getAttribute('data-view') ?? ''
        if (child && child !== parent && !parents.has(child) && exists(child) && targetsHost(invoker)) parents.set(child, parent)
      }
    }
    const path = [name]
    const seen = new Set(path)
    for (let parent = parents.get(name); parent && !seen.has(parent); parent = parents.get(parent)) {
      path.unshift(parent)
      seen.add(parent)
    }
    return path
  }

  /** Names an unnamed view after its first heading; gives headings an id to point at. */
  function label(view: HTMLElement) {
    if (view.hasAttribute('aria-label')) return
    const heading = headingOf(view)
    if (!heading) return
    heading.id ||= `${baseId}-title-${++idCount}`
    // fill() never replaces an aria-labelledby the author wrote.
    fill(view, 'aria-labelledby', heading.id)
  }

  /* ================================================================ rendering */

  /** Shows the top view and hides the others (the swipe's revealed view stays until it settles). */
  function renderViews() {
    const current = viewOf(top()?.name)
    for (const view of views.value) {
      if (view === swipe?.previous) continue
      const hide = view !== current
      if (view.hidden !== hide) view.hidden = hide
      label(view)
    }
    shown.value = current ?? null
  }

  /** Model → properties, states and invokers. Runs synchronously with every change. */
  function syncModel() {
    const list = names()
    const current = list.at(-1) ?? ''
    if (props.view !== current) props.view = current
    if (!sameList(props.stack ?? [], list)) props.stack = Object.freeze([...list])
    state('can-go-back', list.length > 1)
    syncInvokers()
    if (list.length > 1) prefetchSwipe()
  }

  /** `aria-disabled` on the stack's own --back and --reset invokers while there is nowhere to go back to. */
  function syncInvokers() {
    if (!host.id) return
    const root = host.getRootNode()
    if (!(root instanceof Document || root instanceof ShadowRoot)) return
    const back = entries.length > 1
    for (const invoker of root.querySelectorAll(`[commandfor="${CSS.escape(host.id)}"]`)) {
      const command = invoker.getAttribute('command')
      if (command !== '--back' && command !== '--reset') continue
      if (back) unfill(invoker, 'aria-disabled')
      else fill(invoker, 'aria-disabled', 'true')
    }
  }

  /* ================================================================ focus */

  /** Moves focus without scrolling the page, unless the target is out of view. */
  function focusOn(el: HTMLElement) {
    el.focus({ preventScroll: true })
    const rect = el.getBoundingClientRect()
    const height = el.ownerDocument.documentElement.clientHeight
    if (rect.bottom < 0 || rect.top > height) el.scrollIntoView({ block: 'nearest' })
  }

  /** A view's heading (or the view itself) as a focus target: `tabindex="-1"` when it has none. */
  function landing(view: HTMLElement) {
    const target = headingOf(view) ?? view
    if (!focusable(target)) fill(target, 'tabindex', '-1')
    return target
  }

  /** Programmatic changes move focus only when it was in the stack or nowhere in particular. */
  function focusWasHere() {
    const active = deepActiveElement()
    return !active || active === host.ownerDocument.body || host.contains(active)
  }

  /**
   * The last element focused inside the stack. When a framework removes the view that holds
   * focus, focus falls to <body> without a focusout in some engines: this remembers where it was.
   */
  let lastFocus: Element | null = null
  host.addEventListener(
    'focusin',
    (event) => {
      const target = event.composedPath()[0]
      lastFocus = target instanceof Element ? target : null
    },
    { signal },
  )
  host.addEventListener(
    'focusout',
    (event) => {
      const next = event.relatedTarget
      if (next instanceof Node) {
        if (!host.contains(next)) lastFocus = null
        return
      }
      // Focus went to nowhere (a click on the page, or the window lost focus): forget it unless
      // the element is gone, which is the case the stack must repair.
      const left = lastFocus
      setTimeout(() => {
        if (lastFocus === left && left?.isConnected && deepActiveElement() !== left) lastFocus = null
      })
    },
    { signal },
  )

  /** Before the stack jumps: the focused element inside it, or whether focus was lost from a removed node. */
  function focusBeforeJump() {
    const active = deepActiveElement()
    const inside = active && active !== host && host.contains(active) ? active : null
    const doc = host.ownerDocument
    const lost = !inside && (!active || active === doc.body) && !!lastFocus && !lastFocus.isConnected
    return { inside, lost }
  }

  /* ================================================================ navigation */

  type Reason = 'command' | 'method' | 'property' | 'history' | 'swipe'

  interface NavigateOptions {
    reason: Reason
    /** False switches at once: forward history traversals, jumps of several views, the swipe's own commit. */
    animate?: boolean
    /** False skips `viewchange`: property writes. */
    event?: boolean
    /** The command's invoker, which takes part in a zoom and gets focus back. */
    invoker?: HTMLElement | null
  }

  /** Commits of changes whose transition hasn't run its update yet. */
  const pending: Array<() => void> = []
  let running: TransitionResult | undefined
  /** True while the running transition is element-scoped: its pseudo-elements cover the stack. */
  let runningScoped = false
  let transitionToken = 0

  /** Runs queued commits now, so a new change starts from what the model says is on screen. */
  function flush() {
    for (const commit of pending.splice(0)) commit()
    running?.skipTransition()
    running = undefined
    runningScoped = false
  }

  function rtl() {
    return getComputedStyle(host).direction === 'rtl'
  }

  function mayAnimate(options: NavigateOptions) {
    return (
      options.animate !== false &&
      options.reason !== 'swipe' &&
      !reduced.value &&
      !keyboardInitiated() &&
      host.isConnected &&
      (typeof host.checkVisibility !== 'function' || host.checkVisibility())
    )
  }

  /**
   * Replaces the stack with `next` and shows its top. The model, the properties and the history
   * entry change now; the views switch in the transition's update, where `viewchange` fires.
   */
  function navigate(next: Entry[], direction: ViewDirection, options: NavigateOptions): Promise<void> {
    abortSwipe()
    flush()
    const from = top()
    const fromView = viewOf(from?.name)
    if (from && fromView && direction === 'push' && scrolls(fromView)) from.scroll = fromView.scrollTop
    const popped = direction === 'pop' ? entries[next.length] : undefined
    entries = next
    const to = top()
    syncModel()
    if (!to || to.name === from?.name) {
      renderViews()
      return Promise.resolve()
    }
    const toView = viewOf(to.name)!
    const moveFocus = options.reason === 'command' || options.reason === 'swipe' || focusWasHere()

    let done = false
    const commit = () => {
      if (done) return
      done = true
      const index = pending.indexOf(commit)
      if (index >= 0) pending.splice(index, 1)
      renderViews()
      if (scrolls(toView)) toView.scrollTop = direction === 'push' ? 0 : to.scroll
      if (moveFocus) {
        const back = popped?.invoker
        focusOn(back && toView.contains(back) && focusable(back) ? back : landing(toView))
      }
      if (options.event !== false && from) {
        const detail: ViewChangeDetail = { view: to.name, previous: from.name, direction }
        dispatch('viewchange', { detail })
      }
    }

    if (!from || !fromView || !mayAnimate(options)) {
      commit()
      return Promise.resolve()
    }

    // Zoom: the view grows out of the invoker that pushed it, and shrinks back into it on pop.
    const zoomEntry = direction === 'push' ? to : popped
    const tile = zoomEntry?.zoom ? zoomEntry.invoker : null
    const morph: [Element, Element | (() => Element | null)] | undefined =
      tile && tile.isConnected
        ? direction === 'push'
          ? [tile, toView]
          : [fromView, () => (tile.isConnected && toView.contains(tile) ? tile : null)]
        : undefined
    const types = ['view-stack', direction]
    if (morph) types.push('zoom')
    if (rtl()) types.push('rtl')

    const token = ++transitionToken
    state('pushing', direction === 'push')
    state('popping', direction === 'pop')
    state('zoom', !!morph)
    pending.push(commit)
    // Element-scoped transitions (🔮) keep the rest of the page live, but Chromium aborts them at
    // random ("prepaint layout check failed") when a named view is a scroll container, as views
    // of a full-height stack are. Those take a document transition, which is reliable. The
    // transitions module falls back by itself once a scope aborts, but the abort usually comes after
    // the update, so that one change would jump: views that scroll never try.
    const scoped = !scrolls(fromView) && !scrolls(toView) && 'startViewTransition' in host
    // A document transition's pseudo-elements inherit from the root: `forward` gives them the stack's
    // values. The morph pair carries MORPH_CLASS while it runs, so the skin reaches only the morph.
    const result = transitions.run(commit, { scope: host, scoped, types, morph, className: MORPH_CLASS, forward: FORWARDED })
    running = result
    runningScoped = scoped
    const settle = () => {
      if (token !== transitionToken) return
      running = undefined
      runningScoped = false
      state('pushing', false)
      state('popping', false)
      state('zoom', false)
    }
    // The update must happen even when the transition can't start (hidden document, a throw).
    return result.updateCallbackDone.catch(commit).then(() => result.finished).then(settle, settle)
  }

  function push(name: string, options: NavigateOptions & { zoom?: boolean }) {
    if (!ready) return Promise.resolve()
    if (!exists(name)) {
      warn(`--push: no view named "${name}".`)
      return Promise.resolve()
    }
    const index = names().indexOf(name)
    // A view already in the stack is a way back: each view is one DOM node.
    if (index >= 0) return popTo(index, options)
    const invoker = options.invoker ?? invokerFromFocus()
    const next = [...entries, entry(name, invoker, !!options.zoom)]
    const result = navigate(next, 'push', options)
    if (options.reason !== 'history') writeHistory('push')
    return result
  }

  function popTo(index: number, options: NavigateOptions) {
    if (!ready || index < 0 || index >= entries.length - 1) return Promise.resolve()
    const levels = entries.length - 1 - index
    // With history, going back is a traversal: the popstate that follows pops the views.
    if (options.reason !== 'history' && options.reason !== 'property' && canTraverse(levels)) return traverse(-levels)
    // Several levels at once animate as one pop, from the top view to the target (pop to root).
    const result = navigate(entries.slice(0, index + 1), 'pop', options)
    if (options.reason !== 'history') writeHistory('replace')
    return result
  }

  /** The element inside the current view that had focus, as the invoker of a method push. */
  function invokerFromFocus() {
    const active = deepActiveElement()
    const current = viewOf(top()?.name)
    return active instanceof HTMLElement && current?.contains(active) ? active : null
  }

  function back(options: NavigateOptions & { to?: string | null }) {
    if (options.to) {
      const index = names().indexOf(options.to)
      if (index < 0) {
        warn(`--back: "${options.to}" isn't in the stack.`)
        return Promise.resolve()
      }
      return popTo(index, options)
    }
    return popTo(entries.length - 2, options)
  }

  /* ================================================================ history */

  const mode = computed(() => historyMode(props.history))
  const historyKey = computed(() => (mode.value && host.id ? `view-stack:${host.id}` : ''))
  /** How many history entries of this stack are chained behind the current one, the current included. */
  let depth = 1
  /** True when the browser animated the traversal itself (a back swipe in Safari): no second animation. */
  let uaTransition = false
  let traversal: { resolve: () => void; timer: ReturnType<typeof setTimeout> } | undefined

  function currentState() {
    const state = history.state as Record<string, unknown> | null
    return state && typeof state === 'object' ? state : null
  }

  function readRecord() {
    const key = historyKey.value
    const state = currentState()
    return key && state ? parseRecord(state[key]) : null
  }

  /** The id of the entry on screen, written by whichever stack wrote the entry last. */
  function entryId() {
    const id = currentState()?.[ENTRY_KEY]
    return typeof id === 'string' ? id : null
  }

  /**
   * True when this stack made the entry on screen and nothing was pushed after it: going back
   * one entry then undoes this stack's last push, not another stack's or the router's.
   */
  function ownsEntry() {
    const id = entryId()
    return !!id && readRecord()?.entry === id
  }

  function urlFor(name: string) {
    return mode.value === 'hash' ? `#${encodeURIComponent(name)}` : undefined
  }

  /**
   * Records the stack in the current history entry, or in a new one for a push. Each write keeps
   * the other stacks' records (and the router's state) that the entry already holds.
   */
  function writeHistory(kind: 'push' | 'replace', keepUrl = false) {
    const key = historyKey.value
    const current = top()
    if (!key || !current) return
    const own = ownsEntry()
    const previousDepth = depth
    let id = entryId()
    let entry: string | null
    try {
      if (kind === 'push') {
        // The entry we leave must say where this stack was, so going back there pops the view:
        // an entry the router (or another script) pushed may not carry our record at all.
        if (!readRecord()) {
          const before: HistoryRecord = { stack: names().slice(0, -1), depth: 1, entry: null }
          history.replaceState({ ...currentState(), [key]: before }, '')
        }
        // Only this stack's own entries chain. After another stack's entry, one step back is
        // all that undoes this push.
        depth = (own ? depth : 1) + 1
        id = entry = newEntryId()
      } else if (!id) {
        id = entry = newEntryId()
      } else {
        // Replacing keeps the entry's owner: another stack's entry stays that stack's.
        entry = own ? id : (readRecord()?.entry ?? null)
      }
      const record: HistoryRecord = { stack: names(), depth, entry }
      const next = { ...currentState(), [key]: record, [ENTRY_KEY]: id }
      const url = keepUrl ? undefined : urlFor(current.name)
      if (kind === 'push') history.pushState(next, '', url)
      else history.replaceState(next, '', url)
    } catch (error) {
      // Too many calls, or an opaque origin: the stack still works in memory.
      depth = previousDepth
      warn(`history: ${(error as Error).message}`)
    }
  }

  function canTraverse(levels: number) {
    return !!historyKey.value && levels >= 1 && depth - 1 >= levels && ownsEntry()
  }

  /** Goes back through history; resolves once the popstate has been handled (or after a second). */
  function traverse(delta: number) {
    settleTraversal()
    return new Promise<void>((resolve) => {
      traversal = { resolve, timer: setTimeout(settleTraversal, 1000) }
      history.go(delta)
    })
  }

  function settleTraversal() {
    const current = traversal
    traversal = undefined
    if (!current) return
    clearTimeout(current.timer)
    current.resolve()
  }

  function onPopState(event: PopStateEvent) {
    const key = historyKey.value
    if (!key || !ready) return
    const state = event.state as Record<string, unknown> | null
    const record = state && typeof state === 'object' ? parseRecord(state[key]) : null
    const skipAnimation = uaTransition
    uaTransition = false
    if (!record) {
      if (mode.value === 'hash') followHash(skipAnimation)
      return settleTraversal()
    }
    depth = record.depth
    showStack(record.stack.filter(exists), skipAnimation).then(settleTraversal, settleTraversal)
  }

  /** Shows a stack read from history: one level back animates, everything else switches at once. */
  function showStack(target: string[], skipAnimation: boolean) {
    const current = names()
    if (!target.length || sameList(target, current)) return Promise.resolve()
    if (startsWith(current, target)) {
      return navigate(entries.slice(0, target.length), 'pop', {
        reason: 'history',
        animate: !skipAnimation && current.length - target.length === 1,
      })
    }
    if (startsWith(target, current)) {
      // Forward traversals switch at once: often spurious (an edge swipe read as forward).
      const next = [...entries, ...target.slice(current.length).map((name) => entry(name))]
      return navigate(next, 'push', { reason: 'history', animate: false })
    }
    const direction = target.length < current.length ? 'pop' : 'push'
    return navigate(target.map((name) => entry(name)), direction, { reason: 'history', animate: false })
  }

  /**
   * In hash mode, a hash the stack didn't write (an in-page link, an edited URL) opens the view it
   * names, so the URL and the screen agree. A hash that names no view leaves the stack alone.
   */
  function followHash(skipAnimation: boolean) {
    const name = hashName(location.hash)
    if (!name || !exists(name)) return
    if (name !== top()?.name) void showStack(pathTo(name), skipAnimation)
    // The entry has nothing of this stack's behind it to traverse back to.
    depth = 1
    writeHistory('replace', true)
  }

  // Browser-initiated traversals: the Navigation API (🆕) says whether the browser already
  // played its own transition, a back swipe in Safari for example. Without it, both play.
  const navigationApi = (globalThis as { navigation?: EventTarget }).navigation
  navigationApi?.addEventListener(
    'navigate',
    (event) => {
      const navigate = event as Event & { navigationType?: string; hasUAVisualTransition?: boolean }
      if (navigate.navigationType === 'traverse') uaTransition = !!navigate.hasUAVisualTransition
    },
    { signal },
  )
  addEventListener('popstate', onPopState, { signal })

  /** Takes the stack from the current history entry, or the hash, then records it there. */
  function adoptHistory() {
    if (!mode.value) return
    if (!host.id) {
      warn('history needs an id on the element, to tell its entries from other stacks.')
      return
    }
    const record = readRecord()
    const restored = record?.stack.filter(exists)
    if (record && restored?.length) {
      depth = record.depth
      if (!sameList(restored, names())) setEntries(restored.map((name) => entry(name)))
    } else if (mode.value === 'hash') {
      const name = hashName(location.hash)
      if (name && exists(name) && name !== top()?.name) setEntries(pathTo(name).map((item) => entry(item)))
    }
    // The page keeps the URL it loaded with; only navigation writes #view.
    writeHistory('replace', true)
  }

  /**
   * Jumps to a stack without a transition or an event: startup, restores, `stack` writes, views
   * removed. Focus left in a view that is now hidden (or removed) moves to the new view's heading.
   */
  function setEntries(next: Entry[]) {
    abortSwipe()
    flush()
    const focus = mountedOnce ? focusBeforeJump() : null
    entries = next
    syncModel()
    renderViews()
    const current = viewOf(top()?.name)
    if (!focus || !current) return
    const stranded = focus.inside ? !current.contains(focus.inside) : focus.lost
    if (stranded) {
      lastFocus = null
      focusOn(landing(current))
    }
  }

  /* ================================================================ startup */

  function initialEntries(): Entry[] {
    const fromProperty = (props.stack ?? []).filter(exists)
    if (fromProperty.length) return fromProperty.map((name) => entry(name))
    if (props.view && exists(props.view)) return pathTo(props.view).map((name) => entry(name))
    if (props.view) warn(`view: no view named "${props.view}".`)
    const visible = views.value.find((view) => !view.hidden) ?? views.value[0]
    return visible ? pathTo(nameOf(visible)).map((name) => entry(name)) : []
  }

  watch(
    views,
    (list) => {
      if (!list.length) return
      if (!ready) {
        ready = true
        setEntries(initialEntries())
        adoptHistory()
        mountedOnce = true
        return
      }
      // Views were added or removed: keep the levels whose views still exist.
      const kept = entries.filter((item) => exists(item.name))
      setEntries(kept.length ? kept : initialEntries())
    },
    { immediate: true },
  )

  watch(mode, (value, previous) => {
    if (ready && value && !previous) {
      depth = 1
      adoptHistory()
    }
  })

  /* ================================================================ properties */

  watch(
    () => props.view,
    (value) => {
      if (!ready || !value || value === top()?.name) return
      if (!exists(value)) {
        warn(`view: no view named "${value}".`)
        props.view = top()?.name ?? ''
        return
      }
      push(value, { reason: 'property', event: false })
    },
  )

  watch(
    () => props.stack,
    (value) => {
      if (!ready) return
      const list = (value ?? []).filter(exists)
      if (sameList(list, names())) return
      if (!list.length) {
        props.stack = Object.freeze(names())
        return
      }
      setEntries(list.map((name) => entry(name)))
      writeHistory('replace')
    },
  )

  /* ================================================================ commands and methods */

  onCommand('--push', (event) => {
    const source = event.source instanceof HTMLElement ? event.source : null
    const name = source?.getAttribute('data-view')?.trim() ?? ''
    if (!name) return warn('--push needs data-view on its invoker.')
    void push(name, { reason: 'command', invoker: source, zoom: source?.getAttribute('data-transition') === 'zoom' })
  })

  onCommand('--back', (event) => {
    const source = event.source instanceof HTMLElement ? event.source : null
    void back({ reason: 'command', to: source?.getAttribute('data-view')?.trim() || null })
  })

  onCommand('--reset', () => {
    void popTo(0, { reason: 'command' })
  })

  expose({
    push: (view: string) => push(String(view), { reason: 'method' }),
    back: () => back({ reason: 'method' }),
    reset: () => popTo(0, { reason: 'method' }),
  })

  /* ================================================================ swipe back */

  /**
   * Loads the swipe module in idle time once there is somewhere to go back to on a touch screen,
   * so the first swipe follows the finger from its first move.
   */
  function prefetchSwipe() {
    if (swipeModule || !props.swipeBack || mode.value) return
    if (typeof matchMedia !== 'function' || !matchMedia('(any-pointer: coarse)').matches) return
    const idle = (globalThis as { requestIdleCallback?: (callback: () => void) => number }).requestIdleCallback
    if (idle) idle(() => void loadSwipe())
    else setTimeout(() => void loadSwipe(), 200)
  }

  const scrim = (() => {
    try {
      return part('scrim')
    } catch {
      return null
    }
  })()

  function swipeAllowed() {
    return props.swipeBack && !mode.value && entries.length > 1 && host.isConnected
  }

  /** True when the pointer went down in the edge zone: 20px, inset from the screen edge. */
  function inEdgeZone(event: PointerEvent) {
    const rect = host.getBoundingClientRect()
    if (event.clientY < rect.top || event.clientY > rect.bottom) return false
    const inverted = rtl()
    const viewport = host.ownerDocument.documentElement.clientWidth
    const edgeDistance = inverted ? viewport - rect.right : rect.left
    const guard = Math.max(0, EDGE_GUARD - edgeDistance)
    const offset = inverted ? rect.right - event.clientX : event.clientX - rect.left
    return offset >= guard && offset <= guard + EDGE_ZONE
  }

  function readParallax() {
    const value = getComputedStyle(host).getPropertyValue('--view-stack-parallax').trim()
    const number = Number.parseFloat(value)
    if (!Number.isFinite(number)) return PARALLAX
    return Math.min(Math.max(value.endsWith('%') ? number / 100 : number, 0), 1)
  }

  function begin(info: { dx: number }) {
    const sign: 1 | -1 = rtl() ? -1 : 1
    if (info.dx * sign <= 0) return false
    flush()
    const current = viewOf(top()?.name)
    const below = entries.at(-2)
    const previous = viewOf(below?.name)
    if (!current || !previous || !below) return false
    if (scrolls(current)) top()!.scroll = current.scrollTop
    previous.hidden = false
    // Out of reach under the current view: out of the tab order and the accessibility tree too.
    fill(previous, 'inert', '')
    if (scrolls(previous)) previous.scrollTop = below.scroll
    state('swiping', true)
    swipe = { current, previous, sign, width: Math.max(host.clientWidth, 1), base: 0, progress: 0, releasing: false }
    const session = swipe
    const parallax = readParallax()
    void loadSwipe().then(({ tracks }) => {
      if (swipe !== session || session.tracks) return
      session.tracks = tracks(current, previous, scrim, sign, parallax)
      session.tracks.progress(session.progress)
    })
    return true
  }

  /** Ends a swipe: `commit` pops the view; otherwise the previous view hides again. */
  function settleSwipe(session: Swipe, commit: boolean) {
    if (swipe !== session) return
    swipe = null
    session.tracks?.cancel()
    unfill(session.previous, 'inert')
    state('swiping', false)
    if (commit) {
      void navigate(entries.slice(0, -1), 'pop', { reason: 'swipe', animate: false })
      writeHistory('replace')
    } else {
      session.previous.hidden = true
    }
  }

  /** Drops a swipe at once, for a navigation that arrives mid-gesture, or teardown. */
  function abortSwipe() {
    const session = swipe
    if (!session) return
    settleSwipe(session, false)
    drag.cancel()
  }

  // A press on the stack while an element-scoped transition plays finishes it at once: its
  // pseudo-elements cover the stack, so the tap would land on a snapshot. A document transition
  // leaves the page live (its ::view-transition takes no pointer events) and plays on.
  host.addEventListener(
    'pointerdown',
    () => {
      if (runningScoped) running?.skipTransition()
    },
    { capture: true, signal },
  )

  /**
   * A touch is captured by the element under the finger (implicit capture). The drag moves the
   * capture to the host once the axis locks, and the descendant's lostpointercapture would bubble
   * to the drag and read as a cancel: release the implicit capture before the drag starts (its
   * loss then arrives before the lock), and keep any late one from reaching the host.
   */
  function releaseImplicitCapture(event: PointerEvent) {
    const target = event.composedPath()[0]
    if (!(target instanceof Element) || target === host) return
    try {
      if (target.hasPointerCapture(event.pointerId)) target.releasePointerCapture(event.pointerId)
    } catch {
      // The pointer is already gone.
    }
  }

  host.addEventListener(
    'lostpointercapture',
    (event) => {
      if (swipe && event.target !== host) event.stopPropagation()
    },
    { capture: true, signal },
  )

  const drag = usePointerDrag(host, {
    axis: 'x',
    filter: (event) => {
      if (event.pointerType !== 'touch' && event.pointerType !== 'pen') return false
      if (!swipe?.releasing) {
        if (!swipeAllowed() || !inEdgeZone(event)) return false
        void loadSwipe()
      }
      releaseImplicitCapture(event)
      return true
    },
    onStart(info) {
      const session = swipe
      if (session?.releasing) {
        // Caught mid-release: carry on from where the views are.
        const value = session.tracks?.value ?? session.progress
        session.releasing = false
        session.progress = value
        session.base = value - (info.dx * session.sign) / session.width
        session.tracks?.progress(value)
        return
      }
      if (!begin(info)) drag.cancel()
    },
    onMove(info) {
      const session = swipe
      if (!session || session.releasing) return
      session.progress = Math.min(Math.max(session.base + (info.dx * session.sign) / session.width, 0), 1)
      session.tracks?.progress(session.progress)
    },
    async onEnd(info) {
      const session = swipe
      if (!session || session.releasing) return
      const velocity = info.canceled ? 0 : info.velocity.x * session.sign
      const commit = !info.canceled && shouldCommit(session.progress * session.width, velocity, session.width * COMMIT_SHARE)
      session.releasing = true
      await loadSwipe()
      if (swipe !== session || !session.releasing) return
      if (!session.tracks) {
        const { tracks } = await import('./swipe')
        session.tracks = tracks(session.current, session.previous, scrim, session.sign, readParallax())
        session.tracks.progress(session.progress)
      }
      const arrived = await session.tracks.release(commit ? 1 : 0, (velocity * 1000) / session.width)
      // A new drag caught the views mid-release: it owns the session now.
      if (!arrived || swipe !== session || !session.releasing) return
      settleSwipe(session, commit)
    },
  })

  /* ================================================================ large titles */

  // The large title scrolls with the view. Once it has gone under the header, the host gets
  // :state(collapsed), and the skin shows the small title in the header (and the bar's material).
  watch(
    shown,
    (view, _, onCleanup) => {
      state('collapsed', false)
      const title = view?.querySelector<HTMLElement>('[data-part="large-title"]')
      if (!view || !title || typeof IntersectionObserver !== 'function') return
      const header = view.querySelector<HTMLElement>('[data-part="header"]')
      let observer: IntersectionObserver | undefined
      const observe = () => {
        observer?.disconnect()
        const root = scrollParent(title)
        const inset = header ? Math.round(header.getBoundingClientRect().height) : 0
        observer = new IntersectionObserver(
          ([record]) => {
            if (!record) return
            const edge = (record.rootBounds?.top ?? 0) + 1
            state('collapsed', !record.isIntersecting && record.boundingClientRect.bottom <= edge)
          },
          { root, rootMargin: `-${inset}px 0px 0px 0px`, threshold: 0 },
        )
        observer.observe(title)
      }
      observe()
      const resize = header && typeof ResizeObserver === 'function' ? new ResizeObserver(() => observe()) : undefined
      if (header) resize?.observe(header)
      onCleanup(() => {
        observer?.disconnect()
        resize?.disconnect()
      })
    },
    { immediate: true },
  )

  /* ================================================================ teardown */

  onScopeDispose(() => {
    abortSwipe()
    flush()
    settleTraversal()
    listeners.abort()
    if (!host.id) return
    const root = host.getRootNode()
    if (!(root instanceof Document || root instanceof ShadowRoot)) return
    for (const invoker of root.querySelectorAll(`[commandfor="${CSS.escape(host.id)}"]`)) unfill(invoker, 'aria-disabled')
  })
}
