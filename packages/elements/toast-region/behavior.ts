import {
  COMMIT_VELOCITY,
  computed,
  type DragEndInfo,
  type DragInfo,
  matchesShortcut,
  onScopeDispose,
  parseShortcuts,
  rubberband,
  shallowRef,
  useElement,
  useId,
  useLiveRegion,
  usePointerDrag,
  useStrings,
  watch,
} from '@ui/core'
import * as en from '@ui/core/strings/en/toast-region'
import {
  MIN_DURATION,
  nextToastId,
  type ToastCloseReason,
  type ToastOptions,
  type ToastOutcome,
  type ToastRegion,
  type ToastType,
} from './schema'
import type { SwipeTrack } from './swipe'

/** The behavior: runs once per mount, in an effect scope the element owns (docs/plan.md §3.4). */
export default function behavior() {
  // Behavior of <toast-region>. The host is a manual popover in the top layer that is open while
  // toasts exist. Each toast is a clone of the author's <template> (fields filled with text only), a
  // default toast built with DOM APIs, or an element the author passes in. The element announces
  // every toast through the document's live region, keeps timers (paused while you read), stacks the
  // toasts through discrete CSS variables written into its own adopted stylesheet, dismisses on swipe
  // by scrubbing a paused Web Animation, and moves itself into the topmost open modal dialog so the
  // toasts stay clickable there.
  //
  // Writes on toast roots: `id`, `hidden` (queued), `aria-hidden` (leaving, or on its way to the
  // queue), `data-type`, `data-index`, `data-swiping` and `aria-busy` (a promise that hasn't settled);
  // on fields: text and `hidden`; on the region's command buttons inside a toast (--dismiss, --expand,
  // --toast) that have no target: `commandfor`. On the host: `popover`, `tabindex` and an `id` when a
  // command needs one. Never `class` or `style`.

  type Phase = 'visible' | 'queued' | 'leaving'

  interface Toast {
    id: string
    root: HTMLElement
    options: ToastOptions
    /** Built by the region (a template clone or the default toast), not handed in by the author. */
    owned: boolean
    phase: Phase
    /** Natural border-box block size (px), whatever the skin clamps it to while stacked. */
    height: number
    /** Time left (ms); Infinity for toasts that stay until dismissed. */
    remaining: number
    startedAt: number
    timer: number
    /** A promise that hasn't settled: the toast stays, whatever its type. */
    pending: boolean
    /** The rule values it had when it started to leave, so it leaves from where it was. */
    frozen?: string
    /** Set while it fades out on its way to the queue. */
    queueing?: object
    track?: SwipeTrack
  }

  const TYPES = new Set<ToastType>(['default', 'success', 'error', 'info', 'warning', 'loading'])
  const INTERACTIVE = 'a[href], button, input, select, textarea, summary, [tabindex], [contenteditable]:not([contenteditable="false"])'
  const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
  const COMMANDS = ['--dismiss', '--expand', '--toast'].map((command) => `[command="${command}"]:not([commandfor])`).join()
  const EDITABLE = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])'
  /** Longest wait for a toast's exit transitions, in case the page stops rendering (a hidden tab). */
  const EXIT_TIMEOUT = 2000

  const { host, root: shadow, internals, props, state, setVar, dispatch, on, onCommand, expose, warn } = useElement<typeof ToastRegion>()
  const live = useLiveRegion()
  const regionId = useId()

  // explicit: the stack, newest first; leaving toasts are kept apart until their exit ends
  const toasts: Toast[] = []
  const leaving = new Set<Toast>()
  const count = shallowRef(0)

  // The last input was a key (not a pointer): focus is handed on only then, and a keyboard-made
  // change of the stack doesn't animate.
  let keyboard = true
  // Touch has no hover: a tap on the stack spreads it out (and pauses it) until a tap elsewhere.
  let lastPointer = ''
  const onInput = (event: Event) => {
    keyboard = event.type === 'keydown'
    if (!keyboard) lastPointer = (event as PointerEvent).pointerType
  }
  for (const type of ['keydown', 'pointerdown']) document.addEventListener(type, onInput, true)
  onScopeDispose(() => {
    for (const type of ['keydown', 'pointerdown']) document.removeEventListener(type, onInput, true)
  })

  /** Turns transitions off for two frames: a move into a modal, or a change made from the keyboard. */
  let instantFrame = 0
  function instantly() {
    state('instant', true)
    cancelAnimationFrame(instantFrame)
    instantFrame = requestAnimationFrame(() => {
      instantFrame = requestAnimationFrame(() => state('instant', false))
    })
  }

  /* ------------------------------------------------------------ host wiring */

  if (host.getAttribute('popover') !== 'manual') host.setAttribute('popover', 'manual')
  // Focusable by script only: the hotkey moves focus here, and so does a dismissal that took the
  // focused toast away.
  if (!host.hasAttribute('tabindex')) host.tabIndex = -1

  const t = useStrings({ notifications: en.notifications, dismiss: en.dismiss })

  watch(
    () => [props.label || t('notifications'), props.hotkey] as const,
    ([label, hotkey]) => {
      internals.ariaLabel = label
      internals.ariaKeyShortcuts = hotkey || null
    },
    { immediate: true },
  )

  const placement = computed(() => {
    const value = String(props.position || '').trim()
    const [side, align] = value.split('-')
    const valid = (side === 'top' || side === 'bottom') && (align === 'start' || align === 'center' || align === 'end')
    return valid ? { side, align } : { side: 'bottom', align: 'end' }
  })

  watch(
    placement,
    ({ side, align }) => {
      for (const name of ['top', 'bottom']) state(`side-${name}`, name === side)
      for (const name of ['start', 'center', 'end']) state(`align-${name}`, name === align)
    },
    { immediate: true },
  )

  /* ------------------------------------------------------------ pause and expand */

  const hovered = shallowRef(false)
  const focused = shallowRef(false)
  const tapped = shallowRef(false)
  const pinned = shallowRef(false)
  const swiping = shallowRef(false)
  const pageHidden = shallowRef(document.visibilityState === 'hidden')
  // Another window in front: people aren't reading, so the clocks wait (as on a hidden page).
  // Starts false: a page that never had focus (opened in the background) still counts down.
  const windowBlurred = shallowRef(false)

  const expanded = computed(() => props.expand || hovered.value || focused.value || tapped.value || pinned.value)
  const paused = computed(() => hovered.value || focused.value || tapped.value || pinned.value || swiping.value || pageHidden.value || windowBlurred.value)

  // Synchronous: a pause must stop the clocks in the same task as the hover or focus that caused it.
  watch(expanded, (on) => state('expanded', on), { immediate: true, flush: 'sync' })
  watch(
    paused,
    (on) => {
      state('paused', on)
      for (const toast of toasts) tick(toast)
    },
    { immediate: true, flush: 'sync' },
  )
  watch(swiping, (on) => state('swiping', on), { flush: 'sync' })

  on('pointerenter', (event) => {
    if ((event as PointerEvent).pointerType !== 'touch') hovered.value = true
  })
  on('pointerleave', (event) => {
    if ((event as PointerEvent).pointerType !== 'touch') hovered.value = false
  })
  // Focus pauses and spreads the stack when it comes from the keyboard (or a script): a click that
  // focuses a toast or the region is covered by hover, and that pause ends when the pointer leaves.
  on('focusin', (event) => {
    if (focused.value || !keyboard) return
    // Entering: remember where from, so focus can go back there when the toasts are gone.
    const from = (event as FocusEvent).relatedTarget
    if (keyboard && !returnFocus && from instanceof HTMLElement && !host.contains(from)) returnFocus = from
    if (keyboard && !expanded.value) instantly()
    focused.value = true
  })
  on('focusout', (event) => {
    const next = (event as FocusEvent).relatedTarget
    if (next instanceof Node && host.contains(next)) return
    if (keyboard && !props.expand && !hovered.value && !tapped.value && !pinned.value) instantly()
    focused.value = false
    returnFocus = null
  })

  const onVisibility = () => (pageHidden.value = document.visibilityState === 'hidden')
  document.addEventListener('visibilitychange', onVisibility)
  const onWindowBlur = () => (windowBlurred.value = true)
  const onWindowFocus = () => (windowBlurred.value = false)
  window.addEventListener('blur', onWindowBlur)
  window.addEventListener('focus', onWindowFocus)

  const onOutsidePress = (event: PointerEvent) => {
    if (!event.composedPath().includes(host)) tapped.value = false
  }
  watch(tapped, (on, _, onCleanup) => {
    if (!on) return
    document.addEventListener('pointerdown', onOutsidePress, true)
    onCleanup(() => document.removeEventListener('pointerdown', onOutsidePress, true))
  })

  /* ------------------------------------------------------------ stack variables
     Discrete values in the element's own sheet, rewritten (replaceSync) only when the stack or a
     height changes: never per frame, never inline. Rules are keyed by the toast's id through
     ::slotted(), so a toast that leaves keeps its own values until it is gone. */

  const sheet = new CSSStyleSheet()
  shadow.adoptedStyleSheets = [...shadow.adoptedStyleSheets, sheet]
  let sheetText = ''
  onScopeDispose(() => {
    shadow.adoptedStyleSheets = shadow.adoptedStyleSheets.filter((adopted) => adopted !== sheet)
  })

  const visible = () => toasts.filter((toast) => toast.phase === 'visible')

  /**
   * A toast that hasn't been measured yet gets no height, so the skin's fallbacks apply: measuring it
   * in the same task would compute its first style without these rules, and every value that changed
   * after that would transition in with the entrance. The ResizeObserver measures it before the frame
   * is painted.
   */
  function rule(toast: Toast, index: number, offset: number) {
    const height = toast.height ? ` --toast-height: ${toast.height}px;` : ''
    return `--toast-index: ${index}; --toast-offset: ${offset}px;${height}`
  }

  function writeStack() {
    const shown = visible()
    let offset = 0
    let text = ''
    shown.forEach((toast, index) => {
      const declarations = rule(toast, index, offset)
      toast.frozen = declarations
      text += `::slotted(#${CSS.escape(toast.root.id)}) { ${declarations} }\n`
      offset += toast.height
    })
    for (const toast of toasts.filter((toast) => toast.queueing).concat([...leaving])) {
      if (toast.frozen) text += `::slotted(#${CSS.escape(toast.root.id)}) { ${toast.frozen} }\n`
    }
    if (text !== sheetText) {
      sheetText = text
      sheet.replaceSync(text)
    }
    setVar('--toast-count', String(shown.length))
    // Until the new front toast is measured, the previous front height stands.
    if (!shown.length || shown[0]?.height) setVar('--front-height', `${shown[0]?.height ?? 0}px`)
    setVar('--stack-height', `${offset}px`)
  }

  /**
   * The natural block size. A toast the skin clamps (max-block-size, behind the front one) reports
   * the extent of its children plus its end padding and border; its children keep their own size.
   */
  function measure(toast: Toast) {
    const { root } = toast
    const style = getComputedStyle(root)
    if (!(root.offsetHeight >= Number.parseFloat(style.maxBlockSize) - 1)) return root.offsetHeight
    let end = 0
    for (const child of root.children) {
      if (!(child instanceof HTMLElement)) continue
      // Offsets from the toast's border edge, whether the toast is the child's offset parent or not.
      const { offsetParent } = child
      const top = offsetParent === root ? root.clientTop : offsetParent === root.offsetParent ? -root.offsetTop : Number.NaN
      end = Math.max(end, top + child.offsetTop + child.offsetHeight || 0)
    }
    const after = Number.parseFloat(style.paddingBlockEnd) + Number.parseFloat(style.borderBlockEndWidth)
    return end ? end + after : root.scrollHeight + root.offsetHeight - root.clientHeight
  }

  // The toast and its element children: while the skin clamps a toast's height in the stack, its box
  // doesn't change when its text grows (a font loads, the viewport narrows), but its children do.
  const resize = new ResizeObserver((entries) => {
    let changed = false
    const seen = new Set<Toast>()
    for (const entry of entries) {
      const toast = toasts.find((candidate) => candidate.root === entry.target || candidate.root.contains(entry.target))
      if (!toast || toast.phase !== 'visible' || seen.has(toast)) continue
      seen.add(toast)
      const height = measure(toast)
      if (height !== toast.height) {
        toast.height = height
        changed = true
      }
    }
    if (changed) writeStack()
  })
  onScopeDispose(() => resize.disconnect())

  function observe(toast: Toast, on: boolean) {
    for (const node of [toast.root, ...toast.root.children]) {
      if (on) resize.observe(node)
      else resize.unobserve(node)
    }
  }

  /* ------------------------------------------------------------ layout */

  const maxVisible = () => Math.max(1, Math.floor(Number(props.max)) || 3)

  /** Splits the stack into visible and queued toasts and syncs everything that follows from it. */
  function layout() {
    syncPopover()
    const limit = maxVisible()
    // explicit: toasts pushed out of view by a newer one, with the mark of this push
    const queueing: [Toast, object][] = []
    toasts.forEach((toast, index) => {
      const show = index < limit
      const { root } = toast
      if (show) {
        if (toast.phase !== 'visible') {
          toast.queueing = undefined
          root.removeAttribute('aria-hidden')
          root.hidden = false
        }
        root.dataset.index = String(index)
      } else {
        // Pushed out of view by a newer toast: it fades out like a leaving toast, then waits hidden.
        if (toast.phase === 'visible') queueing.push([toast, (toast.queueing = {})])
        root.removeAttribute('data-index')
      }
      toast.phase = show ? 'visible' : 'queued'
      tick(toast)
    })
    count.value = Math.min(toasts.length, limit)
    writeStack()
    for (const [toast, mark] of queueing) {
      if (toast.root.contains(document.activeElement)) focus(host)
      // A frame later: WebKit starts no transition on a slotted element in the style update that
      // slots a new sibling in (the toast that pushed this one out).
      requestAnimationFrame(() => {
        if (toast.queueing !== mark) return
        toast.root.setAttribute('aria-hidden', 'true')
        void afterExit(toast, () => {
          if (toast.queueing !== mark) return
          toast.queueing = undefined
          toast.root.hidden = true
          toast.root.removeAttribute('aria-hidden')
          writeStack()
        })
      })
    }
  }

  watch(() => props.max, layout)

  function syncPopover() {
    const needed = toasts.length > 0 || leaving.size > 0
    state('empty', !needed)
    const open = host.matches(':popover-open')
    if (needed && !open) {
      relocate()
      if (!host.matches(':popover-open')) host.showPopover()
    } else if (!needed && open) {
      if (host.contains(document.activeElement)) letGo()
      host.hidePopover()
      hovered.value = false
      tapped.value = false
      focused.value = host.matches(':focus-within')
    }
  }

  /* ------------------------------------------------------------ timers */

  function durationOf(options: ToastOptions, pending = false) {
    const type = options.type ?? 'default'
    // WCAG 2.2.1: a toast you must act on, and an error you must read, never time out; nor does a
    // promise in flight.
    if (pending || options.action || type === 'error' || type === 'loading') return Infinity
    const requested = Number(options.duration ?? props.duration)
    // Anything that isn't a positive number falls back to the region's duration; at least 5 s.
    return Math.max(MIN_DURATION, requested > 0 ? requested : Number(props.duration) || 0)
  }

  /** Starts or stops a toast's timer from the current state. Remaining time carries over pauses. */
  function tick(toast: Toast) {
    const run = toast.phase === 'visible' && !paused.value && Number.isFinite(toast.remaining)
    if (!run) return stop(toast)
    if (toast.timer) return
    toast.startedAt = Date.now()
    toast.timer = window.setTimeout(() => {
      toast.timer = 0
      toast.remaining = 0
      close(toast, 'timeout')
    }, toast.remaining)
  }

  function stop(toast: Toast) {
    if (!toast.timer) return
    window.clearTimeout(toast.timer)
    toast.timer = 0
    toast.remaining = Math.max(0, toast.remaining - (Date.now() - toast.startedAt))
  }

  /* ------------------------------------------------------------ markup */

  function make(tag: string, attributes: Record<string, string>, ...children: Node[]) {
    const node = document.createElement(tag)
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value)
    node.append(...children)
    return node
  }

  function defaultToast() {
    return make(
      'div',
      {},
      make('span', { 'data-part': 'icon', 'aria-hidden': 'true' }),
      make('div', { 'data-part': 'content' }, make('strong', { 'data-field': 'title' }), make('p', { 'data-field': 'description' })),
      make('button', { type: 'button', 'data-field': 'action' }),
      make('button', { type: 'button', 'data-part': 'dismiss', command: '--dismiss', 'aria-label': t('dismiss') }),
    )
  }

  function fromTemplate() {
    const template = [...host.children].find((child) => child instanceof HTMLTemplateElement)
    if (!template) return defaultToast()
    const fragment = template.content.cloneNode(true) as DocumentFragment // explicit: cloneNode returns Node
    const roots = [...fragment.children].filter((child) => child instanceof HTMLElement)
    if (roots.length !== 1) warn('the <template> should hold exactly one element, the toast.')
    const root = roots[0]
    if (!root) {
      warn('the <template> has no element: using the default toast.')
      return defaultToast()
    }
    return root
  }

  /**
   * Points the region's command buttons in a toast (`--dismiss`, `--expand`, `--toast` without a
   * target) at the region, so they work as real invokers and the invokers polyfill, which rejects a
   * command without a target, stays quiet. The region gets an id for it when it has none.
   */
  function wire(root: HTMLElement) {
    const buttons = [root, ...root.querySelectorAll(COMMANDS)].filter((node) => node.matches(COMMANDS))
    if (!buttons.length) return
    if (!host.id) host.id = regionId
    for (const button of buttons) button.setAttribute('commandfor', host.id)
  }

  /** Fills the fields of a toast with text only. Fields left empty are hidden in toasts the region built. */
  function fill(toast: Toast) {
    const { root, options, owned } = toast
    root.dataset.type = options.type && TYPES.has(options.type) ? options.type : 'default'
    const text = (name: string, value: string | undefined) => {
      for (const field of root.querySelectorAll<HTMLElement>(`[data-field="${name}"]`)) {
        if (value !== undefined) field.textContent = value
        if (owned) field.hidden = !value
      }
    }
    text('title', options.title)
    text('description', options.description)
    text('action', options.action?.label)
  }

  function announcement(toast: Toast) {
    const { root, options } = toast
    const read = (name: string) => root.querySelector(`[data-field="${name}"]`)?.textContent?.trim() ?? ''
    const title = options.title ?? read('title')
    const description = options.description ?? read('description')
    const parts = [title, description].map((part) => part.trim()).filter(Boolean)
    if (!parts.length) return (root.textContent ?? '').replace(/\s+/g, ' ').trim()
    return sentences(parts)
  }

  /** "Saved. Your changes are live." A part that already ends a sentence keeps its own mark. */
  const sentences = (parts: string[]) =>
    parts.reduce((message, part) => (message ? `${message}${/[.!?…:]$/.test(message) ? '' : '.'} ${part}` : part), '')

  // The live region speaks only the last message of a burst (calls before it writes), so toasts shown
  // together are announced together: "File saved. Sync finished." A toast that changes within the
  // burst (a promise that settles at once) replaces its own message. A burst lasts exactly until the
  // region writes (`announce` settles then), however long the region waits (longer after it moved
  // into a modal dialog).
  const bursts = { polite: new Map<string, string>(), assertive: new Map<string, string>() }

  function announce(toast: Toast) {
    const message = announcement(toast)
    if (!message) return
    const level = toast.options.urgent === true && toast.options.type === 'error' ? 'assertive' : 'polite'
    const burst = bursts[level].set(toast.id, message)
    void live.announce(sentences([...burst.values()]), level).then(() => burst.clear())
  }

  /* ------------------------------------------------------------ show, update, dismiss */

  const find = (id: string) => toasts.find((toast) => toast.id === id) ?? [...leaving].find((toast) => toast.id === id)
  const toastOf = (node: EventTarget | null | undefined) => {
    if (!(node instanceof Node)) return undefined
    return toasts.find((toast) => toast.root.contains(node)) ?? [...leaving].find((toast) => toast.root.contains(node))
  }

  function show(input: ToastOptions = {}): string {
    const id = input.id || nextToastId()
    const existing = find(id)
    if (existing && existing.phase !== 'leaving') {
      update(id, input)
      return id
    }
    if (existing) remove(existing)

    const options: ToastOptions = { ...input, id }
    if (options.promise && !options.type) options.type = 'loading'
    if (options.promise && options.loading !== undefined && options.title === undefined) options.title = options.loading

    const element = options.element instanceof HTMLElement ? options.element : null
    const root = element ?? fromTemplate()
    if (!root.id) root.id = id
    wire(root)
    const pending = !!options.promise
    const toast: Toast = {
      id,
      root,
      options,
      owned: !element,
      phase: 'queued',
      height: 0,
      remaining: durationOf(options, pending),
      startedAt: 0,
      timer: 0,
      pending,
    }
    fill(toast)
    if (options.promise) root.setAttribute('aria-busy', 'true')
    root.hidden = true
    toasts.unshift(toast)
    host.prepend(root)
    observe(toast, true)
    layout()
    announce(toast)
    if (options.promise) follow(toast, options.promise)
    void loadSwipe()
    dispatch('toastshow', { detail: { id } })
    return id
  }

  function update(id: string, input: ToastOptions) {
    const toast = find(id)
    if (!toast || toast.phase === 'leaving') return
    const { element: _element, promise: _promise, id: _id, ...changes } = input
    const before = announcement(toast)
    toast.options = { ...toast.options, ...changes }
    fill(toast)
    stop(toast)
    toast.remaining = durationOf(toast.options, toast.pending)
    if (toast.phase === 'visible') {
      const height = measure(toast)
      if (height !== toast.height) toast.height = height
    }
    tick(toast)
    writeStack()
    if (announcement(toast) !== before) announce(toast)
  }

  /** Loading, then success or error, in the same toast. */
  function follow(toast: Toast, promise: Promise<unknown>) {
    const settle = (outcome: ToastOutcome<unknown> | undefined, value: unknown, type: ToastType) => {
      if (toast.phase === 'leaving' || !toasts.includes(toast)) return
      toast.pending = false
      const resolved = typeof outcome === 'function' ? outcome(value) : outcome
      toast.root.setAttribute('aria-busy', 'false')
      if (resolved === undefined) {
        // Nothing to say about the outcome: the loading toast just goes.
        close(toast, 'dismiss')
        return
      }
      const options = typeof resolved === 'string' ? { title: resolved } : resolved
      update(toast.id, { description: '', ...options, type: options.type ?? type })
    }
    promise.then(
      (value) => settle(toast.options.success, value, 'success'),
      (error: unknown) => settle(toast.options.error, error, 'error'),
    )
  }

  /** Starts a toast's exit. It leaves the stack at once and is removed after its exit transitions. */
  function close(toast: Toast, reason: ToastCloseReason) {
    if (toast.phase === 'leaving') return
    stop(toast)
    const index = toasts.indexOf(toast)
    if (index < 0) return
    const active = document.activeElement
    // Focus in this toast, or on the region as its last toast goes, has to go somewhere first.
    const hadFocus = toast.root.contains(active) || (active === host && toasts.length === 1)
    toasts.splice(index, 1)
    const wasVisible = toast.phase === 'visible' && !toast.queueing
    toast.phase = 'leaving'
    toast.queueing = undefined
    if (wasVisible) leaving.add(toast)
    toast.root.removeAttribute('data-index')
    if (reason !== 'swipe') toast.root.removeAttribute('data-swiping')
    observe(toast, false)
    dispatch('toastclose', { detail: { id: toast.id, reason } })
    layout()
    if (hadFocus) handOff(index)
    // Still rendered, so the skin can play its exit (display can't transition in every engine), but
    // out of the accessibility tree and out of the stack order.
    toast.root.setAttribute('aria-hidden', 'true')
    if (wasVisible) void afterExit(toast, () => leaving.has(toast) && remove(toast))
    else remove(toast)
  }

  /** Runs `done` once the toast's running transitions and animations end (at most EXIT_TIMEOUT). */
  async function afterExit(toast: Toast, done: () => void) {
    const running = toast.root
      .getAnimations({ subtree: true })
      .filter((animation) => animation.playState === 'running' && Number.isFinite(animation.effect?.getComputedTiming().endTime ?? Infinity))
    if (running.length) {
      let timer = 0
      await Promise.race([
        Promise.allSettled(running.map((animation) => animation.finished)),
        new Promise((resolve) => (timer = window.setTimeout(resolve, EXIT_TIMEOUT))),
      ])
      window.clearTimeout(timer)
    }
    done()
  }

  /** Takes a toast out of the DOM for good. */
  function remove(toast: Toast) {
    stop(toast)
    toast.queueing = undefined
    leaving.delete(toast)
    const index = toasts.indexOf(toast)
    if (index >= 0) toasts.splice(index, 1)
    observe(toast, false)
    toast.track?.scrub.cancel()
    toast.root.remove()
    layout()
  }

  function dismissAll(reason: ToastCloseReason) {
    // Queued toasts first, so none of them slides into view on the way out.
    for (const toast of [...toasts].reverse()) close(toast, reason)
  }

  function dismiss(id?: string) {
    if (id === undefined || id === null) return dismissAll('dismiss')
    const toast = find(id)
    if (toast) close(toast, 'dismiss')
  }

  expose({ show, update, dismiss })

  /* ------------------------------------------------------------ focus */

  let returnFocus: HTMLElement | null = null

  /** Focus that the region moves shows its ring: the hotkey and Escape are keyboard paths. */
  const focus = (node: HTMLElement) => node.focus({ preventScroll: true, focusVisible: true })
  const usable = (node: HTMLElement) => !node.closest('[hidden], [inert], [aria-hidden="true"]') && !node.matches(':disabled')

  /**
   * Focus was in a toast that left (or on the region as it empties). From the keyboard it goes to
   * the next toast in its place, else the region; with nothing left, or after a pointer press, it
   * lets go of the stack, so the stack doesn't stay paused.
   */
  function handOff(index: number) {
    const next = toasts[Math.min(index, toasts.length - 1)]
    if (!keyboard || !next) return letGo()
    focus([...next.root.querySelectorAll<HTMLElement>(FOCUSABLE)].find(usable) ?? host)
  }

  /**
   * Focus leaves the region: back where it came from, else (from the keyboard) the first control of
   * the modal dialog that holds the region, else nowhere in particular.
   */
  function letGo() {
    const back = returnFocus
    returnFocus = null
    const inModal = keyboard ? [...(placedIn?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])].find((node) => !host.contains(node) && usable(node)) : null
    ;(back?.isConnected && !host.contains(back) ? back : inModal)?.focus({ preventScroll: true })
    const active = document.activeElement
    if (active instanceof HTMLElement && host.contains(active)) active.blur()
  }

  function focusRegion() {
    if (host.contains(document.activeElement)) {
      // Pressed again from inside: go back to where you were.
      const back = returnFocus
      returnFocus = null
      back?.focus({ preventScroll: true })
      return
    }
    const active = document.activeElement
    returnFocus = active instanceof HTMLElement && active !== document.body ? active : null
    focus(host)
  }

  const onHotkey = (event: KeyboardEvent) => {
    if (event.defaultPrevented || event.isComposing || event.repeat || !count.value || !props.hotkey) return
    // `aria-keyshortcuts` syntax, alternatives separated by spaces; Meta is Ctrl off Apple platforms.
    if (!parseShortcuts(props.hotkey).some((shortcut) => matchesShortcut(event, shortcut))) return
    event.preventDefault()
    focusRegion()
  }
  document.addEventListener('keydown', onHotkey)
  onScopeDispose(() => document.removeEventListener('keydown', onHotkey))

  on('keydown', (event) => {
    const key = event as KeyboardEvent
    if (key.key !== 'Escape' || key.defaultPrevented || key.isComposing) return
    const toast = toastOf(key.target) ?? (key.target === host ? toasts[0] : undefined)
    if (!toast || toast.phase === 'leaving') return
    // Consumed: a dialog that holds the region must not close on the same key.
    key.preventDefault()
    close(toast, 'dismiss')
  })

  /* ------------------------------------------------------------ clicks and commands */

  on('click', (event) => {
    const target = event.target
    if (!(target instanceof Element)) return
    const toast = toastOf(target)
    if (!toast || toast.phase === 'leaving') {
      if (lastPointer === 'touch' && target === host) tapped.value = true
      return
    }
    const action = target.closest('[data-field="action"]')
    if (action && toast.root.contains(action)) {
      toast.options.action?.onClick?.(event as MouseEvent)
      if (!event.defaultPrevented) close(toast, 'action')
      return
    }
    // A --dismiss button added to a toast after it showed has no target (wire() ran before): its
    // click closes the toast. With a target, the command event does.
    const closer = target.closest('[command="--dismiss"]')
    if (closer && toast.root.contains(closer) && !closer.hasAttribute('commandfor')) {
      close(toast, 'dismiss')
      return
    }
    if (lastPointer === 'touch' && !target.closest(INTERACTIVE)) tapped.value = true
  })

  onCommand('--toast', (event) => {
    const source = event.source instanceof HTMLElement ? event.source : null
    const data = source?.dataset ?? {}
    const duration = data.duration === undefined ? undefined : Number(data.duration)
    const type = data.type as ToastType | undefined // explicit: validated when filled
    show({
      title: data.title,
      description: data.description,
      type: type && TYPES.has(type) ? type : undefined,
      action: data.action ? { label: data.action } : undefined,
      duration: duration !== undefined && Number.isNaN(duration) ? undefined : duration,
      urgent: data.urgent !== undefined && data.urgent !== 'false',
    })
  })

  onCommand('--dismiss', (event) => {
    const toast = toastOf(event.source)
    if (toast) close(toast, 'dismiss')
    else dismissAll('dismiss')
  })

  onCommand('--expand', (event) => {
    pinned.value = !pinned.value
    event.source?.setAttribute('aria-expanded', String(pinned.value))
  })

  /* ------------------------------------------------------------ swipe to dismiss
     usePointerDrag locks the axis after 10 px and captures the pointer; the toast follows through
     a paused animation (swipe.ts, loaded when the first toast shows). A flick toward the stack's edge
     (over 0.11 px/ms) dismisses, and so does a slow release past half the toast; anything else springs
     back. Against the dismiss direction the toast only gives a little, like a rubber band. */

  let swipeModule: Promise<typeof import('./swipe')> | undefined
  let swipeApi: typeof import('./swipe') | undefined
  const loadSwipe = () =>
    (swipeModule ??= import('./swipe').then((module) => {
      swipeApi = module
      return module
    }))

  interface Swipe {
    toast: Toast
    axis: 'x' | 'y'
    sign: -1 | 0 | 1
    size: number
    /** Travel so far along the dismiss direction (px); negative is against it. */
    along: number
    /** Where the toast was when the drag grabbed it (px along), mid-release or at rest. */
    offset: number
    track?: SwipeTrack
  }
  let pressed: Toast | undefined
  let swipe: Swipe | undefined

  /** The dismiss direction along an axis, toward the stack's edge (bottom-end: down or right). */
  function directionOn(axis: 'x' | 'y'): -1 | 0 | 1 {
    const { side, align } = placement.value
    if (axis === 'y') return side === 'top' ? -1 : 1
    if (align === 'center') return 0
    const rtl = getComputedStyle(host).direction === 'rtl'
    return (align === 'end') !== rtl ? 1 : -1
  }

  function progressOf(current: Swipe, track: SwipeTrack) {
    const { along } = current
    const limit = swipeApi?.RESISTANCE ?? 24
    const give = (distance: number) => rubberband(distance, limit) / limit
    // No dismissal on this axis: a rubber band both ways around the middle.
    if (current.sign === 0) return track.rest + Math.sign(along) * give(Math.abs(along)) * track.rest
    if (along >= 0) return track.rest + (along / track.travel) * (1 - track.rest)
    return track.rest * (1 - give(-along))
  }

  /**
   * The toast follows the pointer from where it is on screen: a drag that grabs it while it springs
   * back takes over the same track (interrupting the release) from its current position.
   */
  function begin(current: Swipe) {
    void loadSwipe().then((module) => {
      const { toast } = current
      if (swipe !== current || toast.phase !== 'visible') return
      let track = toast.track
      if (track && track.axis === current.axis && track.sign === current.sign) {
        current.offset = module.travelled(track, track.scrub.value)
        current.along += current.offset
      } else {
        track?.scrub.cancel()
        track = toast.track = module.track(toast.root, current.axis, current.sign, current.size)
      }
      current.track = track
      track.scrub.progress(progressOf(current, track))
    })
  }

  usePointerDrag(host, {
    axis: 'both',
    filter(event) {
      if (event.button !== 0) return false
      const target = event.target instanceof Element ? event.target : null
      if (target?.closest(EDITABLE)) return false
      const toast = toastOf(target)
      pressed = toast?.phase === 'visible' ? toast : undefined
      return !!pressed
    },
    onStart(info: DragInfo) {
      const toast = pressed
      if (!toast || toast.phase !== 'visible') return
      const axis = info.axis
      const current: Swipe = {
        toast,
        axis,
        sign: directionOn(axis),
        size: axis === 'x' ? toast.root.offsetWidth : toast.root.offsetHeight,
        along: 0,
        offset: 0,
      }
      swipe = current
      swiping.value = true
      toast.root.setAttribute('data-swiping', '')
      begin(current)
    },
    onMove(info: DragInfo) {
      const current = swipe
      if (!current) return
      current.along = current.offset + (current.axis === 'x' ? info.dx : info.dy) * (current.sign || 1)
      if (current.track) current.track.scrub.progress(progressOf(current, current.track))
    },
    onEnd(info: DragEndInfo) {
      const current = swipe
      swipe = undefined
      pressed = undefined
      if (!current) return
      const { toast, axis, sign, track } = current
      swiping.value = false
      current.along = current.offset + (axis === 'x' ? info.dx : info.dy) * (sign || 1)
      const speed = (axis === 'x' ? info.velocity.x : info.velocity.y) * (sign || 1)
      const commit =
        !info.canceled &&
        sign !== 0 &&
        toast.phase === 'visible' &&
        (speed > COMMIT_VELOCITY || (speed >= -COMMIT_VELOCITY && current.along > current.size / 2))
      // A toast swiped away keeps data-swiping while it leaves: CSS transitions outrank animations
      // in the cascade, so the skin's exit transition must not take over from the release.
      if (!commit) toast.root.removeAttribute('data-swiping')
      if (!track || !swipeApi) {
        if (commit) close(toast, 'swipe')
        return
      }
      // Progress per second, from the release velocity in px/ms, so the spring starts where the finger was.
      const velocity = (speed * 1000 * (1 - track.rest)) / track.travel
      track.scrub.progress(progressOf(current, track))
      if (commit) {
        // Under reduced motion the toast stays where the finger left it and the skin fades it out.
        if (swipeApi.reducedMotion()) toast.root.removeAttribute('data-swiping')
        else void track.scrub.release({ to: 1, velocity, spring: swipeApi.SPRING_DEFAULT })
        close(toast, 'swipe')
        return
      }
      void track.scrub.release({ to: track.rest, velocity }).then((arrived) => {
        if (!arrived || toast.track !== track || toast.phase === 'leaving') return
        track.scrub.cancel()
        toast.track = undefined
      })
    },
  })

  /* ------------------------------------------------------------ over modal dialogs
     A top-layer popover outside an open modal is inert, and a click on it would reach nothing
     (whatwg/html#10811). While a modal dialog is open, the region lives inside the topmost one and
     comes back when it closes. This move is the element's one documented re-parenting (§1.1). */

  // explicit: open modal dialogs in the order they opened, the last one on top
  const modals: HTMLDialogElement[] = []
  let home: { parent: Node; next: Node | null } | null = null
  let placedIn: HTMLDialogElement | null = null

  function moveTo(parent: Node, before: Node | null) {
    if (host.parentNode === parent && host.nextSibling === before) return
    const wasOpen = host.matches(':popover-open')
    instantly()
    const target = parent as Node & { moveBefore?: (node: Node, child: Node | null) => void }
    if (typeof target.moveBefore === 'function' && host.isConnected && parent.isConnected) {
      try {
        target.moveBefore(host, before)
      } catch {
        parent.insertBefore(host, before)
      }
    } else {
      parent.insertBefore(host, before)
    }
    // Showing again puts the region above the modal in the top layer (or back into it after a
    // plain insert, which closes popovers).
    if (wasOpen || toasts.length || leaving.size) {
      if (host.matches(':popover-open')) host.hidePopover()
      host.showPopover()
    }
  }

  function relocate() {
    for (let i = modals.length - 1; i >= 0; i--) {
      const dialog = modals[i]
      if (!dialog?.isConnected || !dialog.matches(':modal')) modals.splice(i, 1)
    }
    const top = modals.at(-1) ?? null
    if (top === placedIn) return
    removals.disconnect()
    if (top) {
      if (!placedIn && host.parentNode) home = { parent: host.parentNode, next: host.nextSibling }
      placedIn = top
      moveTo(top, null)
      removals.observe(document.documentElement, { childList: true, subtree: true })
      return
    }
    placedIn = null
    const back = home
    home = null
    if (!back) return
    const parent = back.parent.isConnected ? back.parent : document.body
    const next = back.next && back.next.parentNode === parent ? back.next : null
    moveTo(parent, next)
  }

  function trackModal(node: Node) {
    if (!(node instanceof HTMLDialogElement)) return
    const index = modals.indexOf(node)
    if (node.matches(':modal')) {
      if (index < 0) modals.push(node)
    } else if (index >= 0) {
      modals.splice(index, 1)
    }
  }

  for (const dialog of document.querySelectorAll('dialog')) trackModal(dialog)

  const dialogs = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === 'attributes') trackModal(record.target)
    }
    relocate()
  })
  dialogs.observe(document.documentElement, { attributes: true, attributeFilter: ['open'], subtree: true })

  // While the region lives in a dialog, also notice that dialog leaving the DOM (a framework may
  // remove it without closing it first).
  const removals = new MutationObserver(() => {
    if (placedIn && !placedIn.isConnected) relocate()
  })

  relocate()

  onScopeDispose(() => {
    dialogs.disconnect()
    removals.disconnect()
    cancelAnimationFrame(instantFrame)
    document.removeEventListener('visibilitychange', onVisibility)
    window.removeEventListener('blur', onWindowBlur)
    window.removeEventListener('focus', onWindowFocus)
    for (const toast of [...toasts, ...leaving]) {
      stop(toast)
      toast.track?.scrub.cancel()
      toast.root.remove()
    }
    toasts.length = 0
    leaving.clear()
    if (host.matches(':popover-open')) host.hidePopover()
    state('empty', true)
  })

  state('empty', true)
}
