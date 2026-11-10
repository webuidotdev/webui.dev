import {
  type DragEndInfo,
  type DragInfo,
  onScopeDispose,
  openLayers,
  useElement,
  usePointerDrag,
  useStrings,
  useViewTransition,
  watch,
} from '@ui/core'
import * as en from '@ui/core/strings/en/mini-player'
import type { MiniPlayer, MiniPlayerCorner, MiniPlayerMode, PopInOptions, PopOutOptions } from './schema'
import type { Track } from './drag'

/** The behavior: runs once per mount, in an effect scope the element owns (docs/plan.md §3.4). */
export default function behavior() {
  // Behavior of <mini-player>. Three modes, one at a time:
  // - inline: the content sits in the page, inside the host;
  // - window: a Document Picture-in-Picture window holds the content (the element's documented
  //   re-parenting, docs/contracts/element-api.md §1.1) until it closes or `--pop-in` runs;
  // - floating: where windows are unavailable, the host itself becomes a manual popover pinned to a
  //   corner, which you drag and throw between the corners.
  // Mode changes run one after another: a change asked for while another runs waits for it, and
  // `popOut()`/`popIn()`/`toggle()` decide from where the content is headed, not where it is.
  // Nothing here writes `class` or `style` on author nodes: the host gets `popover` and `tabindex`,
  // grabber handles get `hidden` (and a default `aria-label` when they have no name), `--toggle`
  // invokers get `aria-pressed`.

  const { host, props, internals, state, setVar, dispatch, on, onCommand, expose, warn } = useElement<typeof MiniPlayer>()

  const doc = host.ownerDocument
  const view = doc.defaultView ?? window
  const CORNERS: MiniPlayerCorner[] = ['start-start', 'start-end', 'end-start', 'end-end']
  /** Presses on these never start a drag: they are controls with their own pointer behavior. */
  const CONTROLS =
    'a[href], button, input, select, textarea, label, summary, audio[controls], video[controls], [contenteditable]:not([contenteditable="false"]), [data-no-drag]'
  const FOCUSABLE =
    'button:not([disabled]), a[href], input:not([disabled], [type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, audio[controls], video[controls], [contenteditable]:not([contenteditable="false"]), [tabindex]:not([tabindex="-1"])'
  const t = useStrings({ nextCorner: en.nextCorner })

  let mode: MiniPlayerMode = 'inline'
  /** Where the content is headed once the queued changes have run: out of the page, or in it. */
  let out = false
  /** The change running now; the next one waits for it. */
  let busy: Promise<unknown> | undefined
  let returnFocus: Element | null = null
  let ownsPopover = false
  let ownsTabindex = false
  let pip: Window | null = null
  let holder: HTMLElement | null = null
  /** The first node that stayed in the host after the content (a placeholder): the content returns before it. */
  let rest: Node | null = null
  let windowApi: typeof import('./window') | undefined
  /** Children a framework adds to the host while the content is in the window go there too. */
  let forward: MutationObserver | undefined
  /** The last input was a key: keyboard-initiated changes don't animate (DESIGN.md). */
  let keyboard = false
  let alive = true
  /** `--toggle` invokers seen so far (also those in shadow roots or in the window). */
  const toggles = new Set<Element>()

  const normal = (value: string) => (CORNERS.includes(value as MiniPlayerCorner) ? (value as MiniPlayerCorner) : 'end-end')
  const corner = () => normal(props.corner)
  const rtl = () => getComputedStyle(host).direction === 'rtl'
  const handle = () => host.querySelector<HTMLElement>('[data-part="handle"]')
  const grabbers = () => [...host.querySelectorAll<HTMLElement>('button[data-part="handle"]')]
  const visible = (element: Element) => element.isConnected && (element as HTMLElement).checkVisibility?.() !== false
  const noop = () => {}

  /* ------------------------------------------------------------ modes */

  function setMode(next: MiniPlayerMode, announce = true) {
    const changed = next !== mode
    mode = next
    for (const name of ['inline', 'floating', 'window']) state(name, name === next)
    // A grabber only moves the floating card: it hides everywhere else.
    for (const button of grabbers()) button.hidden = next !== 'floating'
    syncPressed()
    if (announce && changed) dispatch('popchange', { detail: { mode: next } })
  }

  /** `aria-pressed` on every `--toggle` invoker of this player, in the page and in the window. */
  function syncPressed() {
    const found = new Set([...toggles].filter((invoker) => invoker.isConnected))
    if (host.id) {
      const selector = `[commandfor="${CSS.escape(host.id)}"][command="--toggle"]`
      for (const root of new Set([doc, holder?.ownerDocument])) for (const invoker of root?.querySelectorAll(selector) ?? []) found.add(invoker)
    }
    for (const invoker of found) invoker.setAttribute('aria-pressed', String(mode !== 'inline'))
  }

  /** After a change the page made on its own (a closed window, a hidden popover), `out` follows `mode`. */
  function sync() {
    if (!busy) out = mode !== 'inline'
  }

  /** Runs mode changes one at a time; the first one starts right away (a window needs the user gesture). */
  function queue<T>(change: () => Promise<T>): Promise<T> {
    const run = busy ? busy.then(change, change) : change()
    const tracked: Promise<void> = run.then(noop, noop).then(() => {
      if (busy !== tracked) return
      busy = undefined
      out = mode !== 'inline'
    })
    busy = tracked
    return run
  }

  /** The mode once the queued changes have run. */
  const settledMode = () => (busy ?? Promise.resolve()).then(() => mode)

  watch(
    () => [props.width, props.height] as const,
    ([width, height]) => {
      setVar('--player-width', width > 0 ? `${width}px` : null)
      setVar('--player-height', height > 0 ? `${height}px` : null)
    },
    { immediate: true },
  )

  let shown = ''
  function showCorner() {
    const next = corner()
    if (next === shown) return
    shown = next
    for (const name of CORNERS) state(`corner-${name}`, name === next)
  }
  watch(() => props.corner, showCorner, { immediate: true })
  setMode('inline', false)

  /** A grabber is an icon-only button more often than not: it gets a name when it has none. */
  function nameGrabbers() {
    for (const button of grabbers()) {
      const named =
        button.hasAttribute('aria-label') ||
        button.hasAttribute('aria-labelledby') ||
        !!button.title ||
        !!button.textContent?.trim() ||
        !!button.querySelector('img[alt]:not([alt=""]), [aria-label]')
      if (named) continue
      const name = t('nextCorner')
      button.setAttribute('aria-label', name)
      warn(`button[data-part="handle"] has no accessible name; it was named "${name}".`)
    }
  }
  nameGrabbers()

  /* ------------------------------------------------------------ focus */

  /** Focus goes back where the pop-out started when the player took it along or lost it. */
  function restoreFocus() {
    const active = doc.activeElement
    const lost = !active || active === doc.body || host.contains(active)
    const target = returnFocus as HTMLElement | null
    returnFocus = null
    if (!lost || !target?.isConnected || target === active || !visible(target)) return
    target.focus({ preventScroll: true })
  }

  /** The first visible control in `root`, for focus that would otherwise fall to the body. */
  function firstFocusable(root: Element) {
    return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].find(visible) ?? null
  }

  /**
   * Focus was on a node in the player that the change hid (a pop-out button that shows only in the
   * page): it moves to the grabber, else the card, else the first visible control.
   */
  function keepFocus(previous: Element | null, within: Element) {
    if (!previous || !within.contains(previous)) return
    if (visible(previous) && previous.ownerDocument.activeElement === previous) return
    const card = within === host && host.hasAttribute('tabindex') ? host : null
    const target = grabbers().find((button) => within === host && visible(button)) ?? card ?? firstFocusable(within)
    target?.focus({ preventScroll: true })
  }

  /* ------------------------------------------------------------ motion */

  const transition = useViewTransition()
  const reducedMotion = () => typeof view.matchMedia === 'function' && view.matchMedia('(prefers-reduced-motion: reduce)').matches

  type Motion = 'morph' | 'fade' | 'none'

  /**
   * How a change moves: nothing after a key press; a morph between the page and the corner when a
   * person started it (a click, a tap) and view transitions run; otherwise a short enter or exit that
   * the skin draws (a crossfade under reduced motion). `morph: false` keeps changes the person didn't
   * make directly (a scroll observer) from taking over the page for the morph's duration.
   */
  function motionFor(options: { morph?: boolean }): Motion {
    if (keyboard) return 'none'
    const activation = (navigator as Navigator & { userActivation?: { isActive: boolean } }).userActivation
    const wanted = options.morph ?? activation?.isActive ?? true
    return wanted && !reducedMotion() && typeof doc.startViewTransition === 'function' ? 'morph' : 'fade'
  }

  /** Morphs the host from where it was to where `update` puts it, with a view transition. */
  function morph(update: () => void): Promise<void> {
    state('instant', true)
    const run = transition.run(update, { morph: [host, host], types: ['mini-player'] })
    const done = () => state('instant', false)
    run.finished.then(done, done)
    return run.updateCallbackDone.catch(noop)
  }

  /** The skin's enter: `:state(starting)` holds the start values for one style change, then goes. */
  function enter() {
    state('starting', true)
    void getComputedStyle(host).opacity
    state('starting', false)
  }

  /** The skin's exit: `:state(ending)` transitions to the end values; resolves when they finish. */
  async function leave() {
    state('ending', true)
    const running = host.getAnimations().filter((animation) => 'transitionProperty' in animation)
    const timeout = new Promise((resolve) => view.setTimeout(resolve, 600))
    await Promise.race([Promise.all(running.map((animation) => animation.finished.catch(noop))), timeout])
    state('ending', false)
  }

  /* ------------------------------------------------------------ pop out and in */

  function popOut(options: PopOutOptions = {}, source?: Element | null): Promise<MiniPlayerMode> {
    if (out) return settledMode()
    out = true
    returnFocus = source ?? doc.activeElement
    const motion = motionFor(options)
    const wanted = options.mode ?? props.prefer
    return queue(async () => {
      if (!out || mode !== 'inline' || !alive) return mode
      const api = (view as Window & { documentPictureInPicture?: { requestWindow(options?: object): Promise<Window> } }).documentPictureInPicture
      if (wanted !== 'floating' && typeof api?.requestWindow === 'function') {
        return await openWindow(api.requestWindow(windowSize()), motion)
      }
      await float(motion)
      return mode
    })
  }

  function popIn(options: PopInOptions = {}): Promise<void> {
    out = false
    const motion = motionFor(options)
    return queue(async () => {
      if (out) return
      if (mode === 'window') return bringBack()
      if (mode !== 'floating') return
      const update = () => {
        if (mode !== 'floating') return
        unfloat()
        setMode('inline')
        restoreFocus()
      }
      if (!host.matches(':popover-open') || motion === 'none') return update()
      if (motion === 'morph') return morph(update)
      await leave()
      if (!out) update()
    })
  }

  const toggle = (source?: Element | null) => (out ? popIn().then(() => mode) : popOut({}, source))

  function windowSize() {
    const box = host.getBoundingClientRect()
    const width = props.width || Math.round(box.width)
    const height = props.height || Math.round(width && box.width ? (box.height * width) / box.width : box.height)
    return width > 0 && height > 0 ? { width, height } : {}
  }

  /* ------------------------------------------------------------ window */

  async function openWindow(request: Promise<Window>, motion: Motion): Promise<MiniPlayerMode> {
    let win: Window
    try {
      // The request goes first, inside the user gesture; the module loads while the window opens.
      ;[win, windowApi] = await Promise.all([request, import('./window')])
    } catch {
      // Not allowed here (a frame, no user gesture, a policy): the floating card instead.
      if (alive && out && mode === 'inline') await float(motion)
      return mode
    }
    // `--pop-in` arrived while the window was opening, or the player went away.
    if (!out || !alive || mode !== 'inline' || !host.isConnected) {
      win.close()
      return mode
    }
    windowApi.dress(doc, win, host.getAttribute('aria-label') || props.label || doc.title)
    const box = windowApi.standIn(host, win)
    win.document.body.append(box)
    const nodes = content()
    const focused = windowApi.deepActive(doc)
    // A placeholder written after the content stays after it when the content comes back.
    rest = [...host.childNodes].find((node) => !nodes.includes(node as ChildNode) && !!nodes[0] && !!(nodes[0].compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING)) ?? null
    windowApi.move(nodes, box)
    pip = win
    holder = box
    // The window is going (closed by the person, or by the browser): take the content back.
    win.addEventListener('pagehide', () => pip === win && bringBack({ closing: true }), { once: true })
    // Buttons in the window: invoker commands reach the stand-in, which carries the host's id.
    box.addEventListener('command', (event) => {
      const { command, source } = event as CommandEvent
      if (command === '--toggle' && source) toggles.add(source)
      if (command === '--pop-in' || command === '--toggle') void popIn()
    })
    // A framework renders a new child into the host (a `v-if` turning true): it belongs in the window.
    forward = new MutationObserver((records) => {
      const added = records.flatMap((record) => [...record.addedNodes]).filter((node) => node.parentNode === host && !isPlaceholder(node))
      if (added.length && holder && windowApi) windowApi.move(added, holder)
    })
    forward.observe(host, { childList: true })
    setMode('window')
    // Focus came along on a control that only shows in the page: the first visible control takes it.
    if (focused && box.contains(focused)) keepFocus(focused, box)
    return mode
  }

  const isPlaceholder = (node: Node) => node.nodeType === Node.ELEMENT_NODE && (node as Element).slot === 'placeholder'

  /** Everything in the host except the placeholder, text included. */
  function content() {
    return [...host.childNodes].filter((node) => !isPlaceholder(node))
  }

  /**
   * Moves the content back from the window (playback, scroll and focus included), then closes the
   * window unless it is already closing. `quiet` (unmount) skips the event and the focus.
   */
  function bringBack({ quiet = false, closing = false } = {}) {
    const win = pip
    const box = holder
    pip = null
    holder = null
    forward?.disconnect()
    forward = undefined
    if (box && windowApi) {
      windowApi.move([...box.childNodes], host, rest)
      box.remove()
    }
    rest = null
    if (!closing) win?.close()
    if (mode !== 'window') return
    setMode('inline', !quiet)
    sync()
    if (!quiet) restoreFocus()
  }

  /* ------------------------------------------------------------ floating */

  /** A hide that the page or the element asked for (`beforetoggle` fired), not a removal. */
  let closing = false
  let reshow: ResizeObserver | undefined

  async function float(motion: Motion) {
    void loadDrag()
    const show = () => {
      // `--pop-in` arrived before the morph got here: stay in the page.
      if (!out || !alive || !host.isConnected || mode !== 'inline') return
      const previous = doc.activeElement
      if (host.popover === null) {
        host.setAttribute('popover', 'manual')
        ownsPopover = true
      }
      // The card is focusable only when it has no grabber: the arrow keys work on either.
      if (!grabbers().length && !host.hasAttribute('tabindex')) {
        host.tabIndex = 0
        ownsTabindex = true
      }
      nameGrabbers()
      internals.role = 'region'
      internals.ariaLabel = props.label || null
      showCorner()
      closing = false
      try {
        host.showPopover()
      } catch {
        return unfloat()
      }
      setMode('floating')
      keepFocus(previous, host)
      watchReconnect()
    }
    if (motion === 'morph') return morph(show)
    show()
    if (motion === 'fade' && mode === 'floating') enter()
  }

  /**
   * Removing the host and putting it back in the same task (a framework reordering) hides the
   * popover without a `toggle` event, and the component stays mounted. Mechanics hide a floating
   * host that isn't open, so its box collapses: the observer shows it again.
   */
  function watchReconnect() {
    reshow?.disconnect()
    reshow = new ResizeObserver(() => {
      if (mode !== 'floating' || closing || host.matches(':popover-open')) return
      // A frame later, outside the observer's callback (showing resizes the host again).
      view.requestAnimationFrame(() => {
        if (mode !== 'floating' || closing || !host.isConnected || host.matches(':popover-open')) return
        try {
          host.showPopover()
        } catch {
          unfloat()
          setMode('inline')
          sync()
        }
      })
    })
    reshow.observe(host)
  }

  /** Undoes the floating card's writes. */
  function unfloat() {
    reshow?.disconnect()
    reshow = undefined
    track?.cancel()
    track = undefined
    if (host.matches(':popover-open')) host.hidePopover()
    if (ownsPopover) host.removeAttribute('popover')
    if (ownsTabindex) host.removeAttribute('tabindex')
    ownsPopover = ownsTabindex = false
    internals.role = null
    internals.ariaLabel = null
  }

  on('beforetoggle', (event) => {
    if ((event as ToggleEvent).newState === 'closed') closing = true
  })

  // Hidden from outside (hidePopover(), or the host was removed): back in the page.
  on('toggle', (event) => {
    closing = false
    if ((event as ToggleEvent).newState === 'closed' && mode === 'floating' && !host.matches(':popover-open')) {
      unfloat()
      setMode('inline')
      sync()
    }
  })

  /* ------------------------------------------------------------ corners */

  /** The corner nearest a point of the viewport. */
  function cornerAt(top: boolean, left: boolean) {
    return `${top ? 'start' : 'end'}-${left !== rtl() ? 'start' : 'end'}` as MiniPlayerCorner
  }

  function physical(value = corner()) {
    const [block, inline] = value.split('-')
    return { top: block === 'start', left: (inline === 'start') !== rtl() }
  }

  /** Sets the corner; with `animate`, the card travels there on a spring instead of jumping. */
  function moveTo(next: MiniPlayerCorner, animate: boolean) {
    if (next === corner()) return
    const api = dragApi
    if (animate && mode === 'floating' && api) {
      track ??= api.createTrack(host)
      const { x, y } = track.offset
      const before = host.getBoundingClientRect()
      commit(next)
      const after = host.getBoundingClientRect()
      track.set(x + before.left - after.left, y + before.top - after.top)
      settle({ x: 0, y: 0 })
    } else {
      track?.cancel()
      track = undefined
      commit(next)
    }
  }

  function commit(next: MiniPlayerCorner) {
    props.corner = next
    showCorner()
    dispatch('cornerchange', { detail: { corner: next } })
  }

  /* ------------------------------------------------------------ drag */

  let dragApi: typeof import('./drag') | undefined
  let dragModule: Promise<unknown> | undefined
  const loadDrag = () => (dragModule ??= import('./drag').then((module) => (dragApi = module)))
  let track: Track | undefined

  interface Grab {
    /** The corner's box without any offset (px, viewport). */
    left: number
    top: number
    width: number
    height: number
    /** Offset on screen when the drag took hold (a release in flight included). */
    x: number
    y: number
    dx: number
    dy: number
    ready: boolean
  }
  let grab: Grab | undefined

  function hold(current: Grab) {
    const api = dragApi
    if (!api || grab !== current) return
    track ??= api.createTrack(host)
    const { x, y } = track.offset
    track.set(x, y)
    const box = host.getBoundingClientRect()
    Object.assign(current, { left: box.left - x, top: box.top - y, width: box.width, height: box.height, x, y, ready: true })
    follow(current)
  }

  /** Where the card is on screen for the drag so far: 1:1, with a rubber band past the viewport's edges. */
  function position(current: Grab) {
    const api = dragApi!
    const { clientWidth, clientHeight } = doc.documentElement
    const at = (start: number, offset: number, size: number, room: number) => api.resist(start + offset, 0, Math.max(0, room - size), size)
    return {
      x: at(current.left, current.x + current.dx, current.width, clientWidth),
      y: at(current.top, current.y + current.dy, current.height, clientHeight),
    }
  }

  function follow(current: Grab) {
    if (!current.ready || !track) return
    const { x, y } = position(current)
    track.set(x - current.left, y - current.top)
  }

  function settle(velocity: { x: number; y: number }) {
    const current = track
    void current?.release(velocity).then((arrived) => {
      if (!arrived || track !== current || grab) return
      current.cancel()
      track = undefined
    })
  }

  // Touching a card in flight stops it under the finger; let go without dragging and it finishes the trip.
  on('pointerdown', (event) => {
    const pointer = event as PointerEvent
    const current = track
    if (mode !== 'floating' || !pointer.isPrimary || !current?.releasing) return
    const { x, y } = current.offset
    current.set(x, y)
    const controller = new AbortController()
    const resume = () => {
      controller.abort()
      if (!grab && track === current && !current.releasing) settle({ x: 0, y: 0 })
    }
    view.addEventListener('pointerup', resume, { capture: true, signal: controller.signal })
    view.addEventListener('pointercancel', resume, { capture: true, signal: controller.signal })
  })

  usePointerDrag(host, {
    filter(event) {
      if (mode !== 'floating') return false
      const target = event.composedPath()[0]
      if (!(target instanceof Element)) return true
      const grip = handle()
      if (grip && !grip.contains(target)) return false
      const control = target.closest(CONTROLS)
      return !control || control === grip || !host.contains(control)
    },
    onStart(info: DragInfo) {
      const current: Grab = { left: 0, top: 0, width: 0, height: 0, x: 0, y: 0, dx: info.dx, dy: info.dy, ready: false }
      grab = current
      state('dragging', true)
      if (dragApi) hold(current)
      else void loadDrag().then(() => hold(current))
    },
    onMove(info: DragInfo) {
      if (!grab) return
      grab.dx = info.dx
      grab.dy = info.dy
      follow(grab)
    },
    onEnd(info: DragEndInfo) {
      const current = grab
      grab = undefined
      state('dragging', false)
      if (!current?.ready || !track) return
      current.dx = info.dx
      current.dy = info.dy
      const { x, y } = position(current)
      const { clientWidth, clientHeight } = doc.documentElement
      // Thrown, not dropped: the corner is chosen where momentum would carry the card's center.
      const cx = x + current.width / 2 + (info.canceled ? 0 : info.projection.x)
      const cy = y + current.height / 2 + (info.canceled ? 0 : info.projection.y)
      const next = info.canceled ? corner() : cornerAt(cy < clientHeight / 2, cx < clientWidth / 2)
      if (next !== corner()) commit(next)
      // Same place on screen, measured from the new corner, then a spring onto it at the finger's speed.
      const box = host.getBoundingClientRect()
      const { x: ox, y: oy } = track.offset
      track.set(x - (box.left - ox), y - (box.top - oy))
      settle(info.canceled ? { x: 0, y: 0 } : info.velocity)
    },
  })

  /* ------------------------------------------------------------ keyboard */

  const isEditable = (target: EventTarget | null) =>
    target instanceof Element && !!target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')

  /** Escape belongs to a layer open inside the card (a menu, a dialog): it closes first. */
  function nestedLayer(event: KeyboardEvent) {
    const inside = (node: Element) => node !== host && host.contains(node)
    const target = event.target
    if (target instanceof Element) {
      try {
        const layer = target.closest(':popover-open, dialog[open]')
        if (layer && inside(layer)) return true
      } catch {
        // No :popover-open here: the dialog check below still runs.
        const dialog = target.closest('dialog[open]')
        if (dialog && inside(dialog)) return true
      }
    }
    return openLayers.some((layer) => inside(layer.el))
  }

  const onKey = () => (keyboard = true)
  const onPointer = () => (keyboard = false)
  doc.addEventListener('keydown', onKey, true)
  doc.addEventListener('pointerdown', onPointer, true)

  on('keydown', (event) => {
    const key = event as KeyboardEvent
    if (mode !== 'floating' || key.defaultPrevented || key.altKey || key.ctrlKey || key.metaKey) return
    if (key.key === 'Escape') {
      if (isEditable(key.target) || nestedLayer(key)) return
      key.preventDefault()
      return void popIn()
    }
    const target = key.composedPath()[0]
    if (target !== host && !(target instanceof Element && target.closest('[data-part="handle"]'))) return
    const { top, left } = physical()
    const moves: Record<string, [boolean, boolean]> = {
      ArrowUp: [true, left],
      ArrowDown: [false, left],
      ArrowLeft: [top, true],
      ArrowRight: [top, false],
    }
    const next = moves[key.key]
    if (!next) return
    key.preventDefault()
    moveTo(cornerAt(...next), false)
  })

  /* ------------------------------------------------------------ commands and methods */

  /** The next corner clockwise on screen, for a grabber's click and `--corner` without a value. */
  function clockwise() {
    const { top, left } = physical()
    // Top left → top right → bottom right → bottom left.
    return cornerAt(left, !top)
  }

  onCommand('--pop-out', (event) => void popOut({}, event.source))
  onCommand('--pop-in', () => void popIn())
  onCommand('--toggle', (event) => {
    if (event.source) toggles.add(event.source)
    void toggle(event.source)
  })
  onCommand('--corner', (event) => {
    if (mode !== 'floating') return
    const value = (event.source as HTMLElement | null)?.dataset.corner
    moveTo(value ? normal(value) : clockwise(), !keyboard)
  })

  expose({
    popOut: (options?: PopOutOptions) => popOut(options),
    popIn: (options?: PopInOptions) => popIn(options),
    toggle: () => toggle(),
  })

  onScopeDispose(() => {
    alive = false
    out = false
    doc.removeEventListener('keydown', onKey, true)
    doc.removeEventListener('pointerdown', onPointer, true)
    if (mode === 'window') bringBack({ quiet: true })
    else if (mode === 'floating') unfloat()
  })
}
