import {
  computed,
  effectScope,
  modality,
  shallowRef,
  useAdaptive,
  useElement,
  watch,
  watchEffect,
} from '@ui/core'
import type { FallbackPicker } from './fallback'
import type { SelectPicker } from './schema'

/** The behavior: runs once per mount, in an effect scope the element owns (docs/plan.md §3.4). */
export default function behavior() {
  // Behavior only (docs/contracts/element-api.md). The native <select> stays the form control on
  // every path: the element never sets a form value and never dispatches events of its own.
  //
  // - Native path (appearance: base-select; Chrome 135+, Safari 27): the browser renders and drives
  //   the picker. The element re-syncs <selectedcontent> after option mutations (the browser
  //   clones the option once), adds <button><selectedcontent> when a framework stripped it, and
  //   tracks :state(open) and :state(instant) for the skin.
  // - Fallback path (Firefox, older engines): fallback.ts, loaded only there, renders an APG
  //   select-only combobox from the same options inside the shadow root.
  // - Touch: coarse pointers keep the operating system's picker unless native-on-touch="false".
  // - Forced colors: the classic select, as in the base styles.

  type Mode = 'native' | 'fallback' | 'none'

  const context = useElement<typeof SelectPicker>()
  const { host, root, props, state, slotted, onCommand, warn } = context

  const children = slotted()
  const select = computed(
    () => children.value.find((node): node is HTMLSelectElement => node instanceof HTMLSelectElement) ?? null,
  )

  /** Bumped by every mutation of the select's subtree the element didn't cause itself. */
  const revision = shallowRef(0)

  const supportsBaseSelect = typeof CSS !== 'undefined' && CSS.supports('appearance', 'base-select')
  // Starts listening now, so the first command already knows how it was invoked.
  modality()
  const finePointer = useAdaptive('(pointer: fine)')
  const coarsePointer = useAdaptive('(pointer: coarse)')
  const forcedColors = useAdaptive('(forced-colors: active)')

  const mode = computed<Mode>(() => {
    void revision.value
    const el = select.value
    // Multiple selects and list boxes are already lists: combo-box covers multi-select.
    if (!el || el.multiple || el.size > 1 || forcedColors.value) return 'none'
    if (supportsBaseSelect) return finePointer.value || !props.nativeOnTouch ? 'native' : 'none'
    return coarsePointer.value && props.nativeOnTouch ? 'none' : 'fallback'
  })

  const empty = computed(() => {
    void revision.value
    const el = select.value
    return !!el && ![...el.options].some((option) => !isPlaceholder(option))
  })

  watchEffect(() => state('native', mode.value === 'native'))
  watchEffect(() => state('loading', props.loading))
  watchEffect(() => state('empty', empty.value))

  // A busy select while options load; an aria-busy the author set stays theirs.
  watch(
    [select, () => props.loading] as const,
    ([el, loading], _, onCleanup) => {
      if (!el || !loading || el.hasAttribute('aria-busy')) return
      el.setAttribute('aria-busy', 'true')
      onCleanup(() => el.removeAttribute('aria-busy'))
    },
    { immediate: true },
  )

  /* -------------------------------------------------------------------- mutations */

  /** Attributes the element writes on the select itself. */
  const OWN_ATTRIBUTES = new Set(['aria-hidden', 'aria-busy', 'tabindex'])

  watch(
    select,
    (el, _, onCleanup) => {
      if (!el) return
      const listeners = new AbortController()
      if (supportsBaseSelect) {
        harden(el)
        // On every path: the touch path keeps the system picker, but the button is still in the tree.
        const options = { signal: listeners.signal }
        // Also after each choice: a disabled placeholder chosen by --clear or a reset.
        el.addEventListener('change', () => repair(el), options)
        el.form?.addEventListener('reset', () => setTimeout(() => repair(el)), options)
        repair(el)
      }
      const observer = new MutationObserver((records) => {
        const relevant = records.filter(
          (record) =>
            !(record.type === 'attributes' && record.target === el && OWN_ATTRIBUTES.has(record.attributeName ?? '')) &&
            !inSelectButton(el, record.target),
        )
        if (!relevant.length) return
        revision.value++
        if (!supportsBaseSelect) return
        harden(el)
        resync(el, relevant)
      })
      observer.observe(el, { childList: true, subtree: true, characterData: true, attributes: true })
      onCleanup(() => {
        observer.disconnect()
        listeners.abort()
      })
      if (import.meta.env.DEV) {
        if (el.multiple || el.size > 1) warn('multiple selects and list boxes stay native; use combo-box to pick several values')
        else if (!el.labels?.length && !el.hasAttribute('aria-label') && !el.hasAttribute('aria-labelledby')) {
          warn('the select has no label: point a <label for> at it')
        }
      }
    },
    { immediate: true },
  )

  /* ------------------------------------------------------------------ native path */

  watch(
    [select, mode] as const,
    ([el, current], _, onCleanup) => {
      if (!el || current !== 'native') return
      // The picker has no open or close events: read :open after anything that may toggle it.
      let frame = 0
      const sync = () => {
        cancelAnimationFrame(frame)
        frame = requestAnimationFrame(() => state('open', isOpen(el)))
      }
      // Keyboard-initiated opening and a choice close without animation (skins read :state(instant)).
      const instant = (on: boolean) => {
        state('instant', on)
        sync()
      }
      const listeners = new AbortController()
      const options = { signal: listeners.signal }
      el.addEventListener('pointerdown', (event) => instant(inPicker(el, event.target)), { ...options, capture: true })
      // One highlight: the option under the pointer takes focus, as Chromium does on its own
      // (WebKit keeps focus where the keys left it, so Enter and a click would disagree).
      el.addEventListener(
        'pointerover',
        (event) => {
          if (event.pointerType === 'touch' || !inPicker(el, event.target)) return
          const option = (event.target as Element).closest('option')
          if (option && !option.disabled && document.activeElement !== option) option.focus({ preventScroll: true })
        },
        options,
      )
      // A press anywhere else while the picker is open is a light dismiss: it animates, whatever
      // opened the picker.
      document.addEventListener(
        'pointerdown',
        (event) => {
          if (isOpen(el) && !event.composedPath().includes(el)) instant(false)
        },
        { ...options, capture: true },
      )
      el.addEventListener('keydown', () => instant(true), { ...options, capture: true })
      el.addEventListener('input', () => instant(true), options)
      el.addEventListener('click', (event) => (inPicker(el, event.target) ? instant(true) : sync()), options)
      for (const type of ['focusin', 'focusout', 'keyup', 'change']) el.addEventListener(type, sync, options)
      sync()
      onCleanup(() => {
        listeners.abort()
        cancelAnimationFrame(frame)
        state('open', false)
        state('instant', false)
      })
    },
    { immediate: true },
  )

  // Which side of the field the browser put the picker on, before the first frame paints: options
  // get their size when the picker opens, and ResizeObserver reports it after layout, before paint.
  // The skin grows the picker from the field's edge (:state(above) when it flipped).
  watch(
    [select, mode, revision] as const,
    ([el, current], _, onCleanup) => {
      if (!el || current !== 'native') return
      const observer = new ResizeObserver(() => {
        if (!isOpen(el)) return
        const field = el.getBoundingClientRect()
        const option = [...el.options].find((node) => node.getBoundingClientRect().height > 0)
        if (option) state('above', option.getBoundingClientRect().bottom <= field.top + 1)
      })
      for (const option of el.options) observer.observe(option)
      onCleanup(() => {
        observer.disconnect()
        state('above', false)
      })
    },
    { immediate: true },
  )

  /* ---------------------------------------------------------------- fallback path */

  // explicit: set once the fallback module has loaded
  let picker: FallbackPicker | undefined
  let waiting: ((picker: FallbackPicker) => void)[] = []

  watch(
    [select, mode] as const,
    ([el, current], _, onCleanup) => {
      if (!el || current !== 'fallback') return
      const scope = effectScope(true)
      let active = true
      onCleanup(() => {
        active = false
        scope.stop()
        picker = undefined
        waiting = []
        state('fallback', false)
      })
      import('./fallback').then(
        ({ useFallbackPicker }) => {
          if (!active) return
          // Sets :state(fallback) itself, once the trigger shows the selection.
          picker = scope.run(() => useFallbackPicker(context, el, revision))
          if (picker) for (const run of waiting.splice(0)) run(picker)
        },
        (error: unknown) => console.error('[select-picker] the fallback picker failed to load', error),
      )
    },
    { immediate: true },
  )

  function withPicker(run: (picker: FallbackPicker) => void) {
    if (picker) run(picker)
    else waiting.push(run)
  }

  /* -------------------------------------------------------------------- commands */

  onCommand('--open', () => {
    const el = select.value
    if (!el || el.matches(':disabled')) return
    // An invoker pressed with the keyboard opens without animation, as the keys on the field do.
    const instant = modality() === 'keyboard'
    if (mode.value === 'fallback') return withPicker((fallback) => fallback.open(instant))
    state('instant', instant)
    try {
      el.showPicker()
    } catch {
      // Safari has no showPicker() for select, and it needs a user activation elsewhere.
      el.focus()
    }
  })

  onCommand('--close', () => {
    const el = select.value
    if (!el) return
    if (mode.value === 'fallback') return picker?.close()
    if (isOpen(el)) closeNative(el)
  })

  onCommand('--clear', (event) => {
    const el = select.value
    if (!el || el.matches(':disabled')) return
    const inside = event.source instanceof Element && host.contains(event.source)
    if (mode.value === 'fallback') picker?.close(true)
    else if (isOpen(el)) closeNative(el)
    clear(el)
    // A clear button inside the picker usually hides once there is nothing to clear: keep focus on the control.
    if (!inside) return
    if (mode.value === 'fallback' && picker) picker.focus()
    else el.focus()
  })

  /* --------------------------------------------------------------------- helpers */

  /** A prompt such as <option value="" disabled selected>Choose…</option>, not a choice. */
  function isPlaceholder(option: HTMLOptionElement) {
    return option.value === '' && (option.disabled || option.hidden)
  }

  /** Selects the placeholder or empty option (none when there is neither), as a user choice would. */
  function clear(el: HTMLSelectElement) {
    const blank = [...el.options].find((option) => option.value === '')
    const index = blank ? blank.index : -1
    if (el.selectedIndex === index) return
    el.selectedIndex = index
    el.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
    el.dispatchEvent(new Event('change', { bubbles: true }))
  }

  function isOpen(el: HTMLSelectElement) {
    try {
      return el.matches(':open')
    } catch {
      return false
    }
  }

  /**
   * There is no API to close a customizable select's picker. Switching its appearance for a single
   * style resolution does, in Chromium and WebKit, without a painted frame in between.
   */
  function closeNative(el: HTMLSelectElement) {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync('::slotted(select) { appearance: auto !important; }')
    root.adoptedStyleSheets.push(sheet)
    void getComputedStyle(el).appearance
    root.adoptedStyleSheets.splice(root.adoptedStyleSheets.indexOf(sheet), 1)
    el.focus()
    state('open', false)
  }

  /** The select's own button (<button><selectedcontent>), which the browser fills in. */
  function inSelectButton(el: HTMLSelectElement, target: Node) {
    const node = target instanceof Element ? target : target.parentElement
    const button = node?.closest('button')
    return !!button && button.parentElement === el
  }

  /** Inside the open picker (an option, a group), rather than on the select's button. */
  function inPicker(el: HTMLSelectElement, target: EventTarget | null) {
    return target instanceof Element && target !== el && el.contains(target) && !inSelectButton(el, target)
  }

  /**
   * SSR and hydration hardening: frameworks can strip the customizable select's
   * <button><selectedcontent>. Adds one when the select has no button at all.
   */
  function harden(el: HTMLSelectElement) {
    if (el.multiple || el.size > 1) return
    for (const child of el.children) if (child.localName === 'button') return
    const content = document.createElement('selectedcontent')
    const option = el.selectedOptions[0]
    if (option) content.append(...cloneChildren(option))
    const button = document.createElement('button')
    button.append(content)
    el.prepend(button)
  }

  /**
   * WebKit leaves <selectedcontent> empty when the parser selects a disabled option (the usual
   * placeholder). Fill it in when the select connects, if it doesn't show the selection.
   */
  function repair(el: HTMLSelectElement) {
    const option = el.selectedOptions[0]
    if (!option) return
    for (const content of el.querySelectorAll(':scope > button selectedcontent')) {
      if (content.textContent !== option.textContent || content.childElementCount !== option.childElementCount) {
        content.replaceChildren(...cloneChildren(option))
      }
    }
  }

  /** <selectedcontent> is a one-time clone: clone again when the selected option's content changes. */
  function resync(el: HTMLSelectElement, records: MutationRecord[]) {
    const option = el.selectedOptions[0]
    if (!option || !records.some((record) => option.contains(record.target))) return
    for (const content of el.querySelectorAll(':scope > button selectedcontent')) {
      content.replaceChildren(...cloneChildren(option))
    }
  }

  function cloneChildren(option: HTMLOptionElement) {
    return [...option.childNodes].map((node) => node.cloneNode(true))
  }
}
