import {
  type AnchorSide,
  computed,
  type ListboxFilter,
  matchScore,
  modality,
  normalizeQuery,
  onScopeDispose,
  setDocumentRule,
  shallowRef,
  useAnchor,
  useDismiss,
  useElement,
  useHighlight,
  useId,
  useListbox,
  useLiveRegion,
  useStrings,
  watch,
  watchEffect,
} from '@ui/core'
import * as en from '@ui/core/strings/en/combo-box'
import { filtered as written } from './hidden'
import type { ComboBox } from './schema'

/** The behavior: runs once per mount, in an effect scope the element owns (docs/plan.md §3.4). */
export default function behavior() {
  // Behavior of <combo-box> (docs/specs/combo-box.md, APG combobox with a listbox popup). The input
  // is yours and keeps focus the whole time; options are highlighted through aria-activedescendant.
  // - Listbox mode: `[data-part=listbox]` holds `[role=option]`s. It becomes a manual popover
  //   anchored to the field (or stays in flow with `inline`, for command palettes).
  // - Datalist mode: no listbox, the input's <datalist> gives the options. The browser draws the
  //   suggestions; the element adds the value, strict matching, commit events and `search`.
  // Writes on author nodes stay within §1.1: ARIA, `id`, `tabindex`, `hidden`, `data-highlighted`
  // and the inline `anchor-name` on the field. Two more, documented in the README: the `popover`
  // attribute on the popup (the spec's "the listbox becomes popover=manual") and the input's text.

  const {
    host,
    props,
    state,
    setVar,
    hostStyle,
    dispatch,
    onCommand,
    onFormDisabled,
    onFormReset,
    onFormStateRestore,
    setFormValue,
    setValidity,
    warn,
  } = useElement<typeof ComboBox>()

  const idBase = useId()
  const FILTERS: readonly ListboxFilter[] = ['contains', 'startswith', 'fuzzy', 'none']
  const SIDES: readonly AnchorSide[] = ['top', 'right', 'bottom', 'left']
  /** Rows skipped by a PageUp / PageDown. */
  const PAGE = 10
  const anchoring =
    typeof CSS !== 'undefined' && CSS.supports('anchor-name: --a') && CSS.supports('position-area: block-end')
  const popovers = typeof HTMLElement !== 'undefined' && 'showPopover' in HTMLElement.prototype
  /** Anchored top-layer popup; otherwise the popup stays in flow, below the field (`:state(fallback)`). */
  const topLayer = anchoring && popovers
  modality()

  /* ------------------------------------------------------------------ anatomy */

  /** Bumped by every change of the author's markup the element cares about. */
  const revision = shallowRef(0)
  const WATCHED = [
    'role',
    'data-part',
    'data-value',
    'data-label',
    'data-keywords',
    'aria-label',
    'aria-disabled',
    'label',
    'value',
    'disabled',
    'list',
    'hidden',
  ]
  /** Whether a mutation changes what the element reads from your markup. */
  function relevant(record: MutationRecord) {
    if (record.type !== 'attributes') return true
    const target = record.target as HTMLElement
    // `hidden` matters only on options, and only when you wrote it, not the filtering.
    if (record.attributeName === 'hidden') {
      return target.getAttribute('role') === 'option' && (!written.has(target) || written.get(target) !== target.hidden)
    }
    // The input's own attributes changing its value (a reset) are not a change of options.
    return !(target instanceof HTMLInputElement)
  }
  const observer = new MutationObserver((records) => {
    if (records.some(relevant)) revision.value++
  })
  observer.observe(host, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: WATCHED })
  onScopeDispose(() => observer.disconnect())

  const find = <T extends Element = HTMLElement>(selector: string) => {
    void revision.value
    return host.querySelector<T>(selector)
  }

  /** Whether `el` has focus, also inside another component's shadow root. */
  const focused = (el: Element) => (el.getRootNode() as Document | ShadowRoot).activeElement === el

  const listbox = computed(() => find('[data-part~="listbox"]'))
  const input = computed(() => {
    void revision.value
    for (const node of host.querySelectorAll('input')) {
      if (node.type !== 'hidden' && !listbox.value?.contains(node)) return node
    }
    return null
  })
  const datalist = computed(() => {
    if (listbox.value) return null
    return input.value?.list ?? find<HTMLDataListElement>('datalist')
  })
  const mode = computed(() => (listbox.value ? 'listbox' : datalist.value ? 'datalist' : 'none'))
  /** The surface that opens and closes: a `[data-part=popup]` around the listbox, else the listbox. */
  const popup = computed(() => {
    const list = listbox.value
    const wrapper = list?.parentElement?.closest<HTMLElement>('[data-part~="popup"]')
    return wrapper && host.contains(wrapper) ? wrapper : list
  })
  const field = computed(() => find('[data-part~="field"]'))
  const anchor = computed(() => field.value ?? input.value)
  const trigger = computed(() => find('[data-part~="trigger"]'))
  const emptyPart = computed(() => find('[data-part~="empty"]'))
  const loadingPart = computed(() => find('[data-part~="loading"]'))

  // A <datalist> outside the element is watched too: async results replace its options.
  watch(
    datalist,
    (list, _, onCleanup) => {
      if (!list || host.contains(list)) return
      const external = new MutationObserver(() => revision.value++)
      external.observe(list, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: WATCHED })
      onCleanup(() => external.disconnect())
    },
    { immediate: true },
  )

  /** An option you hid yourself: `hidden` that the filtering didn't write. */
  const hiddenByAuthor = (option: Element) =>
    option instanceof HTMLElement && option.hidden && written.get(option) !== true

  const options = computed<Element[]>(() => {
    void revision.value
    if (listbox.value) return [...listbox.value.querySelectorAll('[role="option"]')].filter((option) => !hiddenByAuthor(option))
    return datalist.value ? [...datalist.value.options] : []
  })

  /* ------------------------------------------------------------------ labels and values */

  /** Decoration and secondary text that is not part of an option's label. */
  const NOT_LABEL =
    '[aria-hidden="true"], [hidden], [data-part~="description"], [data-part~="meta"], [data-part~="shortcut"], [data-part~="icon"], kbd'

  /**
   * Parts of a row (a name, a description) and blocks hold separate words; inline markup such as
   * <mark> around the matched letters does not.
   */
  const separates = (node: Element) => node.hasAttribute('data-part') || /^(?:div|p|br|li|ul|ol|dl|dt|dd)$/.test(node.localName)

  /** Everything the option shows, without decoration. */
  function visibleText(root: Element) {
    let text = ''
    const walk = (node: Node) => {
      for (const child of node.childNodes) {
        if (child.nodeType === Node.TEXT_NODE) text += child.textContent ?? ''
        else if (child instanceof Element && !child.matches('[aria-hidden="true"], [hidden], kbd')) {
          if (separates(child)) text += ' '
          walk(child)
        }
      }
    }
    walk(root)
    return text.replace(/\s+/g, ' ').trim()
  }

  function textOf(root: Element) {
    let text = ''
    const walk = (node: Node) => {
      for (const child of node.childNodes) {
        if (child.nodeType === Node.TEXT_NODE) text += child.textContent ?? ''
        else if (child instanceof Element && !child.matches(NOT_LABEL)) {
          if (separates(child)) text += ' '
          walk(child)
        }
      }
    }
    walk(root)
    return text.replace(/\s+/g, ' ').trim()
  }

  /** The text that fills the input: data-label, aria-label, a [data-part=label], else the visible text. */
  function computeLabel(option: Element) {
    // A datalist fills in the option's value.
    if (option instanceof HTMLOptionElement) return option.value
    const explicit = option.getAttribute('data-label') ?? option.getAttribute('aria-label')
    if (explicit?.trim()) return explicit.trim()
    const part = option.querySelector('[data-part~="label"]')
    return textOf(part ?? option)
  }

  const labels = computed(() => new Map(options.value.map((option) => [option, computeLabel(option)])))
  const labelOf = (option: Element) => labels.value.get(option) ?? computeLabel(option)
  const valueOf = (option: Element) =>
    option instanceof HTMLOptionElement ? option.value : (option.getAttribute('data-value') ?? labelOf(option))

  /** Aliases that match too: data-keywords, and the rest of what the option shows (a description). */
  function computeKeywords(option: Element) {
    const keywords = (option.getAttribute('data-keywords') ?? '').split(/[\s,]+/).filter(Boolean)
    // A datalist option's label is a description the browser shows next to the value.
    if (option instanceof HTMLOptionElement) {
      if (option.label && option.label !== option.value) keywords.push(option.label)
      return keywords
    }
    const shown = visibleText(option)
    if (shown && shown !== labelOf(option)) keywords.push(shown)
    return keywords
  }
  const keywords = computed(() => new Map(options.value.map((option) => [option, computeKeywords(option)])))
  const keywordsOf = (option: Element) => keywords.value.get(option) ?? computeKeywords(option)
  const isDisabled = (option: Element) =>
    option.getAttribute('aria-disabled') === 'true' || (option instanceof HTMLOptionElement && option.disabled)

  const filterMode = computed<ListboxFilter>(() =>
    FILTERS.includes(props.filter as ListboxFilter) ? (props.filter as ListboxFilter) : 'contains',
  )
  const free = computed(() => props.free || !props.strict)
  /**
   * Typing highlights the best match, so Enter chooses it: strict fields, inline lists and inline
   * completion. A free field highlights nothing until the arrows move, so Enter keeps the text.
   */
  const autoHighlight = computed(
    () => props.inline || !free.value || input.value?.getAttribute('aria-autocomplete') === 'both',
  )

  const list = useListbox<Element>({
    items: options,
    getLabel: labelOf,
    getValue: valueOf,
    getKeywords: keywordsOf,
    isDisabled,
    filter: filterMode,
    // Your nodes are never reordered, so arrows follow the document; ranking picks the highlight.
    sort: false,
    loop: true,
    autoHighlight: false,
  })
  const { query, filtered, active, activeItem } = list

  /** The option whose value is committed, when it is in the list. */
  const selectedOption = computed(() =>
    props.value === '' ? undefined : options.value.find((option) => valueOf(option) === props.value),
  )

  /** How well an option matches the query, for the highlight. */
  function score(option: Element, needle: string) {
    const mode = filterMode.value
    const label = normalizeQuery(labelOf(option))
    const keywords = keywordsOf(option).map((keyword) => 0.95 * matchScore(needle, normalizeQuery(keyword), mode))
    return Math.max(matchScore(needle, label, mode), ...keywords)
  }

  /** Highlights the best match for the query: exact, then prefix, then word start (see useListbox). */
  function highlightBest() {
    const needle = normalizeQuery(query.value)
    const items = filtered.value
    if (!needle) {
      if (props.inline) list.first()
      else list.highlight(null)
      return
    }
    let best = -1
    let bestScore = 0
    items.forEach((option, index) => {
      if (isDisabled(option)) return
      const value = score(option, needle)
      if (value > bestScore) {
        best = index
        bestScore = value
      }
    })
    list.highlight(best)
  }

  /* ------------------------------------------------------------------ presentation */

  const popupMode = computed(() => mode.value === 'listbox' && !props.inline)
  const loading = computed(() => props.loading)
  const empty = computed(
    () => mode.value !== 'none' && !loading.value && normalizeQuery(query.value) !== '' && filtered.value.length === 0,
  )
  const inPopup = (node: Element | null) => !!node && !!popup.value?.contains(node)
  /** Something to show: options, or a message inside the popup. */
  const hasContent = computed(
    () =>
      filtered.value.length > 0 ||
      (empty.value && inPopup(emptyPart.value)) ||
      (loading.value && inPopup(loadingPart.value)),
  )
  const shown = computed(() => popupMode.value && props.open && hasContent.value)
  const expanded = computed(() => mode.value === 'listbox' && (props.inline || shown.value))

  watchEffect(() => state('inline', props.inline))
  watchEffect(() => state('open', expanded.value))
  watchEffect(() => state('loading', loading.value))
  watchEffect(() => state('empty', empty.value))
  watchEffect(() => state('has-value', props.value !== ''))

  // A popup that has never been opened by a person doesn't animate on first paint.
  state('instant', true)

  /* ------------------------------------------------------------------ ARIA on your nodes */

  /** Attributes the element added, removed again when it unmounts. */
  function own(node: Element, name: string, value: string, onCleanup: (fn: () => void) => void, { replace = true } = {}) {
    const before = node.getAttribute(name)
    if (before !== null && !replace) return
    if (before !== value) node.setAttribute(name, value)
    onCleanup(() => {
      if (!node.isConnected || node.getAttribute(name) !== value) return
      if (before === null) node.removeAttribute(name)
      else node.setAttribute(name, before)
    })
  }

  watch(
    [input, listbox, mode],
    ([el, list, current], _, onCleanup) => {
      if (!el || !list || current !== 'listbox') return
      if (!list.id) {
        list.id = `${idBase}-listbox`
        onCleanup(() => list.id === `${idBase}-listbox` && list.removeAttribute('id'))
      }
      own(list, 'role', 'listbox', onCleanup, { replace: false })
      own(el, 'role', 'combobox', onCleanup)
      own(el, 'aria-autocomplete', 'list', onCleanup, { replace: false })
      own(el, 'aria-controls', list.id, onCleanup)
      // The list has the field's name, so its options are announced in context.
      if (!list.hasAttribute('aria-label') && !list.hasAttribute('aria-labelledby')) nameList(list, el, onCleanup)
    },
    { immediate: true },
  )

  function nameList(list: HTMLElement, el: HTMLInputElement, onCleanup: (fn: () => void) => void) {
    const labelledBy = el.getAttribute('aria-labelledby')
    const label = el.getAttribute('aria-label')
    const labels = [...(el.labels ?? [])]
    if (labelledBy) return own(list, 'aria-labelledby', labelledBy, onCleanup)
    if (label) return own(list, 'aria-label', label, onCleanup)
    if (!labels.length) return
    if ('ariaLabelledByElements' in list) {
      list.ariaLabelledByElements = labels
      onCleanup(() => (list.ariaLabelledByElements = null))
      return
    }
    const text = labels.map((node) => node.textContent?.trim()).filter(Boolean).join(' ')
    if (text) own(list, 'aria-label', text, onCleanup)
  }

  watch(
    [input, mode, expanded],
    ([el, current, isExpanded], _, onCleanup) => {
      if (!el || current !== 'listbox') return
      el.setAttribute('aria-expanded', String(isExpanded))
      onCleanup(() => el.removeAttribute('aria-expanded'))
    },
    { immediate: true },
  )

  watch(
    [trigger, listbox],
    ([button, list], _, onCleanup) => {
      if (!button || !list) return
      own(button, 'tabindex', '-1', onCleanup, { replace: false })
      own(button, 'aria-controls', list.id, onCleanup)
      if (import.meta.env.DEV && !button.hasAttribute('aria-label') && !button.textContent?.trim()) {
        warn('the trigger has no name: add aria-label="Show options"')
      }
    },
    { immediate: true, flush: 'post' },
  )
  watchEffect(() => trigger.value?.setAttribute('aria-expanded', String(expanded.value)))

  watch(
    [listbox, loading],
    ([list, busy], _, onCleanup) => {
      if (list && busy) own(list, 'aria-busy', 'true', onCleanup)
    },
    { immediate: true },
  )

  // The committed option reads as selected.
  watch(
    [options, selectedOption, mode],
    ([all, chosen, current]) => {
      if (current !== 'listbox') return
      for (const option of all) {
        if (option === chosen) option.setAttribute('aria-selected', 'true')
        else if (option.getAttribute('aria-selected') === 'true') option.removeAttribute('aria-selected')
      }
    },
    { immediate: true, flush: 'post' },
  )

  // Filtering: options that don't match, groups left empty, and separators while searching, hide.
  watch(
    [filtered, options, mode, emptyPart, loadingPart, empty, loading],
    () => {
      const visible = new Set(filtered.value)
      const list = listbox.value
      if (list && mode.value === 'listbox') {
        for (const option of options.value) hide(option, !visible.has(option))
        for (const group of list.querySelectorAll('[role="group"]')) {
          const members = [...group.querySelectorAll('[role="option"]')]
          hide(group, !members.some((option) => visible.has(option)))
        }
        const searching = filterMode.value !== 'none' && normalizeQuery(query.value) !== ''
        for (const separator of list.querySelectorAll('[data-part~="separator"], [role="separator"]')) hide(separator, searching)
      }
      if (emptyPart.value) hide(emptyPart.value, !empty.value)
      if (loadingPart.value) hide(loadingPart.value, !loading.value)
    },
    { immediate: true, flush: 'post' },
  )

  function hide(node: Element, hidden: boolean) {
    if (!(node instanceof HTMLElement)) return
    written.set(node, hidden)
    if (node.hidden !== hidden) node.hidden = hidden
  }

  /* ------------------------------------------------------------------ the popup */

  const anchorKey = `anchor-${idBase}`
  const popupId = computed(() => {
    const el = popup.value
    if (!el) return ''
    // The listbox already has one; a popup wrapper gets one for its document rule.
    if (!el.id) el.id = `${idBase}-popup`
    return el.id
  })

  /** Anchoring declarations for the popup, written into its document-scoped rule. */
  const declarations = new Map<string, string>()
  let ruleQueued = false
  function flushRule() {
    ruleQueued = false
    const id = popupId.value
    if (!id || !popupMode.value) return setDocumentRule(host, anchorKey, null)
    const base = topLayer
      ? { inset: 'auto', 'min-inline-size': 'anchor-size(inline)' }
      : { position: 'absolute', 'inset-block-start': '100%', 'inset-inline-start': '0', 'min-inline-size': '100%' }
    const body = Object.entries({ ...base, ...Object.fromEntries(declarations) })
      .map(([name, value]) => `${name}: ${value};`)
      .join(' ')
    setDocumentRule(host, anchorKey, body, { target: id })
  }
  function queueRule() {
    if (ruleQueued) return
    ruleQueued = true
    queueMicrotask(flushRule)
  }
  state(anchorKey, true)
  watch([popupId, popupMode], queueRule, { immediate: true })
  onScopeDispose(() => setDocumentRule(host, anchorKey, null))

  watchEffect((onCleanup) => {
    if (topLayer || !popupMode.value) return
    state('fallback', true)
    hostStyle('position', 'relative')
    onCleanup(() => {
      state('fallback', false)
      hostStyle('position', null)
    })
  })

  const placement = useAnchor(() => (topLayer && popupMode.value ? popup.value : null), anchor, {
    placement: () => props.placement.trim() || 'block-end span-inline-end',
    flip: true,
    active: shown,
    implicit: true,
    // A field whose direction differs from the page's (an Arabic field on an English page): the
    // placement becomes physical insets in the field's direction, which Firefox also places right.
    direction: 'auto',
    setStyle: (property, value) => {
      if (property.startsWith('--')) return setVar(property as `--${string}`, value)
      if (value === null) declarations.delete(property)
      else declarations.set(property, value)
      queueRule()
    },
    onSide: (side) => {
      for (const name of SIDES) state(`side-${name}`, name === side)
    },
  })
  watch(() => props.placement, () => placement.update())

  // The popup is a manual popover (the spec's `popover="manual"`), unless you wrote your own.
  watch(
    [popup, popupMode],
    ([el, isPopup], _, onCleanup) => {
      if (!el || !isPopup || !topLayer || el.hasAttribute('popover')) return
      el.setAttribute('popover', 'manual')
      onCleanup(() => {
        if (el.matches(':popover-open')) el.hidePopover()
        if (el.getAttribute('popover') === 'manual') el.removeAttribute('popover')
      })
    },
    { immediate: true },
  )

  // An author's `popover="auto"` light-dismisses itself: follow it.
  watch(
    popup,
    (el, _, onCleanup) => {
      if (!el) return
      const onToggle = (event: Event) => {
        if ((event as ToggleEvent).newState === 'closed' && props.open && event.target === el) props.open = false
      }
      el.addEventListener('toggle', onToggle)
      onCleanup(() => el.removeEventListener('toggle', onToggle))
    },
    { immediate: true },
  )

  // Declared before the immediate watcher below, which calls measure() on an element that starts open.
  let listHeight = 0
  watch(
    [shown, popup, popupMode],
    ([isShown, el, isPopup]) => {
      if (!el) return
      if (!isPopup) {
        // Inline: always there. Leaving popup mode must not leave the list hidden.
        if (!topLayer) hide(el, false)
        return
      }
      if (!topLayer) {
        hide(el, !isShown)
      } else if (el.hasAttribute('popover')) {
        const open = el.matches(':popover-open')
        if (isShown && !open) {
          try {
            el.showPopover({ source: anchor.value ?? undefined } as ShowPopoverOptions)
          } catch {
            // Not showable right now (disconnected, or inside a closed dialog).
          }
        } else if (!isShown && open) {
          el.hidePopover()
        }
      }
      if (isShown) {
        // The field's direction may have changed since the last opening.
        queueRule()
        placement.update()
        measure()
      }
    },
    { immediate: true, flush: 'post' },
  )

  type ShowPopoverOptions = { source?: HTMLElement }

  /* ------------------------------------------------------------------ list height */

  /**
   * Publishes `--list-height`: the natural height of the list's content, in layout pixels. The
   * popup may be mid-entrance (scaled), so rects are divided by the scale they are drawn at.
   */
  function measure() {
    const el = listbox.value
    if (!el?.isConnected || !el.offsetHeight) return
    const box = el.getBoundingClientRect()
    if (!box.height) return
    const scale = box.height / el.offsetHeight
    const style = getComputedStyle(el)
    let bottom = -Infinity
    for (const child of el.children) {
      const rect = child.getBoundingClientRect()
      if (!rect.width && !rect.height) continue
      const end = (rect.bottom - box.top) / scale + (Number.parseFloat(getComputedStyle(child).marginBlockEnd) || 0)
      bottom = Math.max(bottom, end)
    }
    const edge = (Number.parseFloat(style.paddingBlockEnd) || 0) + (Number.parseFloat(style.borderBlockEndWidth) || 0)
    const start = (Number.parseFloat(style.paddingBlockStart) || 0) + (Number.parseFloat(style.borderBlockStartWidth) || 0)
    // offsetHeight is rounded: while scaled, round up by half a pixel more, so the list never clips.
    const exact = bottom === -Infinity ? start + edge : bottom + el.scrollTop + edge
    const height = Math.ceil(exact + (Math.abs(scale - 1) > 0.001 ? 0.5 : 0))
    if (height === listHeight) return
    listHeight = height
    setVar('--list-height', `${height}px`)
  }
  watch([filtered, empty, loading], () => expanded.value && measure(), { flush: 'post' })
  watch(
    listbox,
    (el, _, onCleanup) => {
      if (!el) return
      const resize = new ResizeObserver(() => expanded.value && measure())
      resize.observe(el)
      onCleanup(() => resize.disconnect())
    },
    { immediate: true },
  )

  /* ------------------------------------------------------------------ highlight */

  list.bindActiveDescendant(() => (mode.value === 'listbox' ? input.value : null))

  // A closed popup has no highlight; the inline list always has one; new results get the best match.
  watch(expanded, (isExpanded) => {
    if (!isExpanded) list.highlight(null)
  })
  watch(
    [filtered, () => props.inline],
    () => {
      if (!expanded.value && !props.inline) return
      if (active.value < 0 && (props.inline || (autoHighlight.value && normalizeQuery(query.value)))) highlightBest()
    },
    { immediate: true },
  )

  // The characters that match the query are painted (::highlight(match)), never wrapped in
  // markup; descriptions, shortcuts and icons don't count toward a match, so they stay plain.
  const matches = useHighlight()
  watch(
    [filtered, query, expanded],
    ([shown, text, isExpanded]) => {
      if ((!isExpanded && !props.inline) || props.filter === 'none' || !normalizeQuery(text)) return matches.clear()
      matches.mark(shown, text, { exclude: NOT_LABEL })
    },
    { flush: 'post' },
  )

  /** Arrows moved the highlight since the last typing: Home, End and Tab then act on the list. */
  let navigating = false

  function highlightOnOpen(where: 'first' | 'last' | 'selected' | 'none') {
    if (where === 'none') return
    const chosen = selectedOption.value
    if (where === 'selected' || chosen) {
      const index = chosen ? filtered.value.indexOf(chosen) : -1
      if (index >= 0) return list.highlight(index)
      if (where === 'selected') return
    }
    if (where === 'last') list.last()
    else list.first()
  }

  /* ------------------------------------------------------------------ opening and closing */

  /**
   * `<combo-box disabled>` (or a disabled fieldset around it) matches :disabled. Read at setup, then
   * followed through `formDisabledCallback`, which reports the host's own attribute and fieldsets alike.
   */
  const hostDisabled = shallowRef(host.matches(':disabled'))
  onFormDisabled((disabled) => (hostDisabled.value = disabled))

  /** Whether people can change the field: its input is enabled and writable, and so is the host. */
  function editable() {
    const el = input.value
    return !!el && !el.disabled && !el.readOnly && !hostDisabled.value
  }

  function canOpen() {
    return popupMode.value && editable()
  }

  // A disabled host reads as disabled on the input and the trigger, and its popup closes.
  watch(
    [hostDisabled, input, trigger],
    ([disabled, el, button], _, onCleanup) => {
      if (!disabled) return
      closePopup(true)
      for (const node of [el, button]) if (node) own(node, 'aria-disabled', 'true', onCleanup, { replace: false })
    },
    { immediate: true },
  )

  function openPopup(instant: boolean, where: 'first' | 'last' | 'selected' | 'none' = 'none') {
    if (!canOpen()) return
    if (!props.open) {
      state('instant', instant)
      props.open = true
    }
    highlightOnOpen(where)
  }

  function closePopup(instant: boolean) {
    if (!props.open) return
    state('instant', instant)
    props.open = false
    navigating = false
  }

  // Open at load: shown without animating (the `instant` state is already on).

  /* ------------------------------------------------------------------ search */

  let searchTimer = 0
  // explicit: the controller of the search in flight
  let searching: AbortController | undefined

  function scheduleSearch() {
    window.clearTimeout(searchTimer)
    const run = () => {
      searching?.abort()
      const controller = new AbortController()
      searching = controller
      dispatch('search', { detail: { query: query.value, signal: controller.signal } })
    }
    if (props.debounce > 0) searchTimer = window.setTimeout(run, props.debounce)
    else run()
  }

  function cancelSearch() {
    window.clearTimeout(searchTimer)
    searching?.abort()
    searching = undefined
  }
  onScopeDispose(cancelSearch)

  /* ------------------------------------------------------------------ value */

  /** The text that shows the committed value, for reverting and for results that are gone. */
  let committedText = ''
  /** Set while the element itself writes `value`, so the text isn't synced back. */
  let ownWrite: string | undefined

  function setText(text: string) {
    const el = input.value
    if (el && el.value !== text) el.value = text
  }

  /** Commits a value; `change` fires when it differs. */
  function commitValue(value: string, text: string) {
    committedText = text
    if (props.value === value) return
    ownWrite = value
    props.value = value
    dispatch('change', { event: new Event('change', { bubbles: true }) })
  }

  function resetQuery() {
    query.value = ''
    navigating = false
  }

  /** Chooses an option: `select` (cancelable), then the value and `change`. */
  function accept(option: Element) {
    if (isDisabled(option)) return false
    const value = valueOf(option)
    const label = labelOf(option)
    cancelSearch()
    if (!dispatch('select', { detail: { option, value }, cancelable: true })) return false
    setText(label)
    resetQuery()
    closePopup(true)
    commitValue(value, label)
    // The caret goes after the chosen text, not at a leftover inline completion.
    const el = input.value
    if (el && focused(el)) el.setSelectionRange(label.length, label.length)
    return true
  }

  /** Commits whatever the field holds, as `strict` or `free` asks. */
  function commitText() {
    const el = input.value
    if (!el || !editable()) return
    // Whatever commits, results for the old query are no longer wanted.
    cancelSearch()
    const text = el.value
    const needle = normalizeQuery(text)
    if (!needle) {
      resetQuery()
      return commitValue('', '')
    }
    const current = selectedOption.value
    if (current ? normalizeQuery(labelOf(current)) === needle : props.value !== '' && normalizeQuery(committedText) === needle) {
      resetQuery()
      return
    }
    const match = options.value.find((option) => !isDisabled(option) && normalizeQuery(labelOf(option)) === needle)
    if (match && accept(match)) return
    resetQuery()
    if (free.value) return commitValue(text, text)
    // Strict: text that names no option goes back to the committed choice.
    setText(committedText)
  }

  function clear() {
    cancelSearch()
    setText('')
    resetQuery()
    commitValue('', '')
  }

  /** Shows the value's label in the field: at mount, and when `value` is set from outside. */
  function syncText() {
    const el = input.value
    if (!el) return
    // Typing in progress belongs to the old value.
    if (query.value) resetQuery()
    const option = selectedOption.value
    if (option) {
      committedText = labelOf(option)
      setText(committedText)
    } else if (props.value === '') {
      committedText = ''
      setText('')
    } else if (free.value) {
      committedText = props.value
      setText(props.value)
    } else {
      // Strict, and the option isn't here (yet): keep what the field shows.
      committedText = el.value
    }
  }

  watch(
    () => props.value,
    (value) => {
      if (value === ownWrite) {
        ownWrite = undefined
        return
      }
      ownWrite = undefined
      syncText()
    },
  )

  // Results that arrive later, or options that change, show the value's label once the field is idle.
  watch(selectedOption, (option) => {
    const el = input.value
    if (!option || !el || focused(el) || query.value) return
    syncText()
  })

  watch(input, (el) => el && (el.value === '' || selectedOption.value) && syncText(), { immediate: true })

  /* ------------------------------------------------------------------ form */

  const t = useStrings({ noResults: en.noResults, results: en.results, fillField: en.fillField })

  // The browser's own message is in the person's UI language; the pack covers browsers without one.
  const requiredMessage = (() => {
    const probe = document.createElement('input')
    probe.required = true
    return probe.validationMessage || t('fillField')
  })()

  // Synchronous: Enter commits the text and submits the form in the same task.
  watchEffect(
    () => {
      setFormValue(props.value, { value: props.value, text: committedText })
      if (props.required && props.value === '') setValidity({ valueMissing: true }, requiredMessage, input.value ?? undefined)
      else setValidity({})
    },
    { flush: 'sync' },
  )

  watchEffect((onCleanup) => {
    const el = input.value
    if (!el || !props.required || mode.value !== 'listbox') return
    own(el, 'aria-required', 'true', onCleanup, { replace: false })
  })

  onFormReset(() => {
    cancelSearch()
    closePopup(true)
    resetQuery()
    ownWrite = undefined
    // The input resets itself after the element (document order): show the value once it has.
    queueMicrotask(syncText)
  })

  onFormStateRestore((restored) => {
    const saved = restored as { value?: unknown; text?: unknown } | string | null
    const value = typeof saved === 'string' ? saved : typeof saved?.value === 'string' ? saved.value : ''
    const text = typeof saved === 'object' && typeof saved?.text === 'string' ? saved.text : value
    ownWrite = value
    props.value = value
    committedText = text
    queueMicrotask(() => setText(selectedOption.value ? labelOf(selectedOption.value) : text))
  })

  /* ------------------------------------------------------------------ keyboard */

  function onKeydown(event: KeyboardEvent) {
    if (event.isComposing || event.keyCode === 229 || event.defaultPrevented) return
    // A datalist's keys belong to the browser's suggestions; the input's change commits.
    if (mode.value !== 'listbox') return
    // Read-only or disabled: nothing opens or clears, and Escape reaches the dialog around.
    if (!editable()) return
    const isOpen = expanded.value
    const item = activeItem.value
    switch (event.key) {
      case 'ArrowDown': {
        event.preventDefault()
        removeCompletion()
        if (!props.inline && !props.open) return openPopup(true, event.altKey ? 'none' : 'first')
        if (event.altKey) return
        if (active.value < 0) list.first()
        else list.move(1)
        navigating = true
        return
      }
      case 'ArrowUp': {
        event.preventDefault()
        removeCompletion()
        if (event.altKey) return closePopup(true)
        if (!props.inline && !props.open) return openPopup(true, 'last')
        if (active.value < 0) list.last()
        else list.move(-1)
        navigating = true
        return
      }
      case 'PageDown':
      case 'PageUp': {
        if (!isOpen || active.value < 0) return
        event.preventDefault()
        list.move(event.key === 'PageDown' ? PAGE : -PAGE)
        navigating = true
        return
      }
      case 'Home':
      case 'End': {
        if (!isOpen || !navigating || active.value < 0) return
        event.preventDefault()
        if (event.key === 'Home') list.first()
        else list.last()
        return
      }
      case 'Enter': {
        if (isOpen && item) {
          event.preventDefault()
          accept(item)
          return
        }
        closePopup(true)
        // Nothing highlighted: the text commits and the form may submit.
        commitText()
        return
      }
      case 'Escape': {
        if (shown.value) {
          event.preventDefault()
          event.stopPropagation()
          removeCompletion()
          closePopup(true)
          return
        }
        if (input.value?.value) {
          // A second Escape clears the field; with nothing to clear, it reaches the dialog around.
          event.preventDefault()
          event.stopPropagation()
          clear()
        }
        return
      }
      case 'Tab': {
        // Only what the arrows reached is chosen; the text commits when focus leaves.
        if (isOpen && item && navigating && !event.shiftKey) accept(item)
        return
      }
    }
  }

  /* ------------------------------------------------------------------ typing */

  /** Inline completion (`aria-autocomplete="both"`): the rest of the best match, selected. */
  let completion = ''

  function removeCompletion() {
    const el = input.value
    if (!el || !completion) return
    if (el.value === completion && el.selectionEnd === el.value.length) setText(query.value)
    completion = ''
  }

  function complete(event: InputEvent) {
    const el = input.value
    completion = ''
    if (!el || el.getAttribute('aria-autocomplete') !== 'both' || !event.inputType?.startsWith('insert')) return
    const option = activeItem.value
    const typed = el.value
    if (!option || el.selectionEnd !== typed.length) return
    const label = labelOf(option)
    if (label.length <= typed.length || !label.toLocaleLowerCase().startsWith(typed.toLocaleLowerCase())) return
    el.value = typed + label.slice(typed.length)
    el.setSelectionRange(typed.length, el.value.length, 'backward')
    completion = el.value
  }

  function onInput(event: Event) {
    const el = input.value
    if (!el || event.target !== el || !editable()) return
    const inputEvent = event as InputEvent
    // Typing is keyboard-initiated: the popup appears and disappears with results, without motion.
    state('instant', true)
    navigating = false
    completion = ''
    query.value = el.value
    if (mode.value === 'datalist') {
      // Picking a suggestion replaces the text in one step (no inputType, or insertReplacementText).
      const replaced = !inputEvent.inputType || inputEvent.inputType === 'insertReplacementText'
      const needle = normalizeQuery(el.value)
      const picked = replaced && needle ? options.value.find((option) => normalizeQuery(valueOf(option)) === needle) : undefined
      if (picked && accept(picked)) return
      scheduleSearch()
      return
    }
    if (!props.inline && !props.open) openPopup(true)
    if (autoHighlight.value) highlightBest()
    else list.highlight(null)
    complete(inputEvent)
    scheduleSearch()
  }

  /* ------------------------------------------------------------------ announcements */

  const live = useLiveRegion()
  let announced = ''

  watch(
    [() => filtered.value.length, empty, loading, query, expanded, mode],
    ([count, isEmpty, isLoading, text, isExpanded, current]) => {
      const el = input.value
      if (current !== 'listbox' || isLoading || !el || !focused(el) || !normalizeQuery(text)) {
        if (!normalizeQuery(text)) announced = ''
        return
      }
      if (!isExpanded && !isEmpty) return
      const message = isEmpty ? emptyPart.value?.textContent?.trim() || t('noResults') : t('results', { count })
      if (message === announced) return
      announced = message
      live.announce(message)
    },
    { flush: 'post' },
  )

  /* ------------------------------------------------------------------ listeners */

  watch(
    input,
    (el, _, onCleanup) => {
      if (!el) return
      const listeners = new AbortController()
      const options = { signal: listeners.signal }
      el.addEventListener('keydown', onKeydown, options)
      // A disabled host keeps its text: typing, pasting and dropping are refused.
      el.addEventListener('beforeinput', (event) => hostDisabled.value && event.preventDefault(), options)
      el.addEventListener('input', onInput, options)
      // The host's `change` is the commit and its `select` the choice: the input's own events of
      // those names (text edits, text selection) stop here, so listeners see one of each.
      el.addEventListener('select', (event) => event.stopPropagation(), options)
      el.addEventListener(
        'change',
        (event) => {
          event.stopPropagation()
          // A datalist commits on the input's own change (Enter, or leaving an edited field).
          if (mode.value === 'datalist') commitText()
        },
        options,
      )
      el.addEventListener(
        'click',
        () => {
          if (!props.open && modality() === 'pointer') openPopup(false, 'selected')
        },
        options,
      )
      onCleanup(() => listeners.abort())
      if (import.meta.env.DEV) {
        if (el.name) warn(`the input has name="${el.name}": put name on <combo-box>, which submits the value`)
        if (mode.value === 'listbox' && el.getAttribute('autocomplete') !== 'off') {
          warn('add autocomplete="off" to the input, so the browser’s own suggestions don’t cover the list')
        }
        if (!el.labels?.length && !el.hasAttribute('aria-label') && !el.hasAttribute('aria-labelledby')) {
          warn('the input has no label: point a <label for> at it')
        }
      }
    },
    { immediate: true },
  )

  // A click on an option chooses it; the mouse highlights what it rests on.
  watch(
    listbox,
    (el, _, onCleanup) => {
      if (!el) return
      const listeners = new AbortController()
      const options = { signal: listeners.signal }
      const optionAt = (target: EventTarget | null) => {
        const option = target instanceof Element ? target.closest('[role="option"]') : null
        return option && el.contains(option) ? option : null
      }
      el.addEventListener(
        'click',
        (event) => {
          const option = optionAt(event.target)
          if (!option || isDisabled(option) || !editable()) return
          list.highlight(option)
          accept(option)
        },
        options,
      )
      el.addEventListener(
        'pointermove',
        (event) => {
          if (event.pointerType === 'touch') return
          const option = optionAt(event.target)
          if (!option || isDisabled(option) || activeItem.value === option) return
          list.highlight(option)
        },
        options,
      )
      onCleanup(() => listeners.abort())
    },
    { immediate: true },
  )

  // Presses anywhere in the popup (options, a header, a footer button) keep focus in the input.
  watch(
    popup,
    (el, _, onCleanup) => {
      if (!el) return
      const onMousedown = (event: MouseEvent) => {
        const target = event.target instanceof Element ? event.target : null
        if (!target?.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) event.preventDefault()
      }
      el.addEventListener('mousedown', onMousedown)
      onCleanup(() => el.removeEventListener('mousedown', onMousedown))
    },
    { immediate: true },
  )

  watch(
    trigger,
    (button, _, onCleanup) => {
      if (!button) return
      const listeners = new AbortController()
      const options = { signal: listeners.signal }
      button.addEventListener('mousedown', (event) => event.preventDefault(), options)
      button.addEventListener(
        'click',
        () => {
          const keyboard = modality() === 'keyboard'
          if (shown.value) closePopup(keyboard)
          else openPopup(keyboard, 'selected')
          input.value?.focus()
        },
        options,
      )
      onCleanup(() => listeners.abort())
    },
    { immediate: true },
  )

  // Focus leaving the element closes the popup and commits the text. A window losing focus keeps
  // the field as it is (the input stays the active element).
  function onFocusout(event: FocusEvent) {
    const next = event.relatedTarget
    if (next instanceof Node && host.contains(next)) return
    const el = input.value
    if (!next && el && focused(el)) {
      closePopup(true)
      return
    }
    removeCompletion()
    closePopup(modality() === 'keyboard')
    commitText()
  }
  host.addEventListener('focusout', onFocusout)
  onScopeDispose(() => host.removeEventListener('focusout', onFocusout))

  // Presses outside, and the Android back gesture, close the popup (Escape is handled above first).
  useDismiss(popup, {
    enabled: shown,
    ignore: () => [host],
    onDismiss: (reason) => closePopup(reason !== 'outside'),
  })

  /* ------------------------------------------------------------------ commands */

  onCommand('--open', () => {
    if (!canOpen()) return
    const el = input.value
    if (el && !focused(el)) el.focus()
    openPopup(modality() === 'keyboard', 'selected')
  })

  onCommand('--close', () => closePopup(modality() === 'keyboard'))

  onCommand('--clear', (event) => {
    if (!editable()) return
    closePopup(true)
    clear()
    const source = (event as Event & { source?: Element | null }).source
    // A clear button usually hides once there is nothing to clear: focus goes back to the field.
    if (source instanceof Element && host.contains(source)) input.value?.focus()
  })

  if (import.meta.env.DEV) {
    watch(
      [input, mode],
      ([el, current]) => {
        if (!el) warn('add an <input> for people to type in')
        else if (current === 'none') warn('add a [data-part="listbox"] with [role="option"]s, or a <datalist>')
      },
      { flush: 'post' },
    )
  }
}
