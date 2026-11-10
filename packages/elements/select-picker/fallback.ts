// The fallback picker, for engines without appearance: base-select (Firefox, older Chromium and
// Safari): an APG select-only combobox built from the select's own options in the shadow root.
// https://www.w3.org/WAI/ARIA/apg/patterns/combobox/examples/combobox-select-only/
//
// - The <select> stays in light DOM as the form control, visually hidden (mechanics.css), out of
//   the tab order and the accessibility tree. A choice sets its selectedIndex and fires the
//   native input and change events from it, once. Its value is never mirrored anywhere else.
// - The trigger takes its name from the select's labels through ARIA element reflection.
// - Option content is cloned without ids, handlers or focusability. `data-part` names become
//   part names, so skins style rich content: ::part(icon), and ::part(value-icon) in the trigger.
//
// Loaded only where it runs; delete it once every engine ships the customizable select.
import { onScopeDispose, watch, watchEffect, type Ref } from '@ui/core'
import { useTypeahead, type ElementContext, type PropsOf } from '@ui/core'
import type { SelectPicker } from './schema'

export interface FallbackPicker {
  /** Opens the listbox; `instant` skips the animation (keyboard). */
  open(instant?: boolean): void
  /** Closes the listbox without choosing; `instant` skips the animation. */
  close(instant?: boolean): void
  /** Moves focus to the trigger. */
  focus(): void
}

interface Entry {
  option: HTMLOptionElement
  node: HTMLElement
}

/** Content that never renders inside the picker. */
const DROPPED = new Set(['script', 'style', 'link', 'meta', 'template', 'noscript', 'slot', 'iframe', 'frame', 'object', 'embed'])
/** Children of a select that are not listed: the select's own button, the listbox parts it can't hold. */
const SKIPPED = new Set([...DROPPED, 'button', 'selectedcontent', 'legend', 'datalist', 'select', 'input', 'textarea'])
/** Attributes a clone must not keep: ids and references into light DOM, handlers, focus and commands. */
const STRIPPED = new Set([
  'id', 'name', 'form', 'for', 'tabindex', 'autofocus', 'accesskey', 'contenteditable', 'slot',
  'popover', 'popovertarget', 'popovertargetaction', 'command', 'commandfor', 'interestfor',
  'aria-labelledby', 'aria-describedby', 'aria-controls', 'aria-owns', 'aria-activedescendant',
  'aria-details', 'aria-errormessage', 'aria-flowto', 'aria-actions',
])
/** Attributes an option passes to its listbox option. */
const COPIED = ['aria-label', 'aria-description', 'title', 'lang', 'dir']
const FOCUSABLE = 'a[href], area[href], button, input, select, textarea, summary, iframe, audio[controls], video[controls]'
/** Options a PageUp or PageDown jumps over. */
const PAGE = 10
/** A press that opened the listbox and moves this far selects where it is released. */
const DRAG_DISTANCE = 4

const reflection = typeof Element !== 'undefined' && 'ariaLabelledByElements' in Element.prototype
const anchoring = typeof CSS !== 'undefined' && CSS.supports('anchor-name: --a')

/**
 * Sets up the fallback picker for `select` inside the calling effect scope, which tears it all
 * down: the listbox, the trigger's state and the select's attributes.
 */
export function useFallbackPicker(
  context: ElementContext<PropsOf<typeof SelectPicker>>,
  select: HTMLSelectElement,
  revision: Ref<number>,
): FallbackPicker {
  const { root, props, state, part } = context
  const trigger = part('trigger') as HTMLButtonElement
  const value = part('value')
  const listbox = part('listbox')
  // explicit: the template always has it
  const valueText = trigger.querySelector('[data-value-text]') as HTMLElement
  const listeners = new AbortController()
  const { signal } = listeners

  let entries: Entry[] = []
  let active = -1
  // explicit: nothing is shown before the first render
  let shown: HTMLOptionElement | null | undefined
  let closing = false
  // The person moved the highlight with keys since the listbox opened: only then does Tab choose.
  let moved = false

  /* ------------------------------------------------------------- the select */

  // The select stays the form control, but people meet the trigger: keep the select out of the
  // tab order and the accessibility tree, and send any focus it gets (a label click, a
  // validation message, select.focus()) to the trigger.
  const restoreSelect = [swap(select, 'tabindex', '-1'), swap(select, 'aria-hidden', 'true')]
  // The customizable select's own <button> never renders here: keep it out of the tab order too.
  const buttons = new Map<Element, () => void>()
  const quietButtons = () => {
    for (const button of select.querySelectorAll(':scope > button')) {
      if (!buttons.has(button)) buttons.set(button, swap(button, 'tabindex', '-1'))
    }
  }
  quietButtons()
  // Shows the trigger and hides the select (mechanics.css).
  state('fallback', true)
  select.addEventListener('focus', () => trigger.focus(), { signal })
  if (select.matches(':focus')) trigger.focus()

  const refresh = () => {
    renderValue()
    if (open()) paint()
    syncInvalid()
  }
  select.addEventListener('change', refresh, { signal })
  select.addEventListener('input', refresh, { signal })
  select.addEventListener('invalid', () => setTimeout(syncInvalid), { signal })
  // A form reset restores the selection after the reset event.
  document.addEventListener(
    'reset',
    (event) => {
      if (event.target === select.form) setTimeout(refresh)
    },
    { signal, capture: true },
  )
  // Script and frameworks select options without events: check after interactions anywhere,
  // and now and then in between (a timer, a fetch or a socket updating the value).
  onScopeDispose(watchSelection(refresh, () => (select.selectedOptions[0] ?? null) !== shown))

  // A disabled fieldset disables the select without touching it.
  const fieldsets = new MutationObserver(() => mirror())
  for (let node = select.parentElement?.closest('fieldset'); node; node = node.parentElement?.closest('fieldset')) {
    fieldsets.observe(node, { attributes: true, attributeFilter: ['disabled'] })
  }

  watch(revision, () => {
    quietButtons()
    mirror()
    renderValue(true)
    if (!open()) return
    const kept = entries[active]?.option
    render()
    const index = kept ? entries.findIndex((entry) => entry.option === kept) : -1
    highlight(index >= 0 ? index : initialIndex(), false)
  })

  // Busy where people meet it: the combobox, and the list while it waits for options.
  watchEffect(() => {
    for (const node of [trigger, listbox]) attribute(node, 'aria-busy', props.loading ? 'true' : null)
  })

  /* --------------------------------------------------------- the trigger */

  function mirror() {
    const labelledBy = select.hasAttribute('aria-labelledby') ? references(select, 'aria-labelledby') : []
    const label = select.getAttribute('aria-label')
    const names = labelledBy.length || label ? labelledBy : [...(select.labels ?? [])]
    for (const node of [trigger, listbox]) {
      if (reflection) {
        node.ariaLabelledByElements = names.length ? names : null
        attribute(node, 'aria-label', names.length ? null : label)
      } else {
        // No element reflection (Chromium before 135): the labels' text, copied.
        attribute(node, 'aria-label', label ?? (names.map((name) => name.textContent?.trim()).join(' ') || null))
      }
    }
    const describedBy = select.hasAttribute('aria-describedby') ? references(select, 'aria-describedby') : []
    if (reflection) trigger.ariaDescribedByElements = describedBy.length ? describedBy : null
    attribute(trigger, 'aria-description', select.getAttribute('aria-description'))
    attribute(trigger, 'aria-required', select.required ? 'true' : null)
    const disabled = select.matches(':disabled')
    trigger.disabled = disabled
    if (disabled) hide(true)
    syncInvalid()
  }

  function syncInvalid() {
    const invalid = select.getAttribute('aria-invalid') === 'true' || matches(select, ':user-invalid')
    attribute(trigger, 'aria-invalid', invalid ? 'true' : null)
  }

  /** The selected option's content in the trigger; its label as the combobox's value. */
  function renderValue(force = false) {
    const option = select.selectedOptions[0] ?? null
    if (!force && option === shown) return
    shown = option
    value.replaceChildren(...(option ? contentOf(option, 'value-') : []))
    valueText.textContent = option ? labelOf(option) : ''
  }

  /* --------------------------------------------------------- the listbox */

  /** Builds the listbox from the select: options, groups with their legend, separators. */
  function render() {
    const listed = new Set([...select.options].filter((option) => !option.hidden))
    const fragment = document.createDocumentFragment()
    entries = []
    active = -1
    let groups = 0
    const walk = (parent: Element, into: Node) => {
      for (const child of parent.children) {
        if (child instanceof HTMLOptionElement) {
          if (listed.has(child)) into.appendChild(optionNode(child))
        } else if (child instanceof HTMLOptGroupElement) {
          if (child.hidden) continue
          const group = element('div', { part: 'group', role: 'group', 'aria-labelledby': `group-${groups}` })
          const label = element('div', { part: 'group-label', role: 'presentation', id: `group-${groups++}` })
          const legend = [...child.children].find((node) => node.localName === 'legend')
          if (legend) label.append(...contentOf(legend, ''))
          else label.textContent = child.label
          group.append(label)
          walk(child, group)
          if (group.childElementCount > 1) into.appendChild(group)
        } else if (child.localName === 'hr') {
          into.appendChild(element('div', { part: 'separator', 'aria-hidden': 'true' }))
        } else if (!SKIPPED.has(child.localName)) {
          walk(child, into)
        }
      }
    }
    walk(select, fragment)
    listbox.replaceChildren(fragment)
    paint()
  }

  function optionNode(option: HTMLOptionElement) {
    const node = element('div', { id: `option-${entries.length}`, role: 'option' })
    for (const name of COPIED) attribute(node, name, option.getAttribute(name))
    node.append(...contentOf(option, ''))
    entries.push({ option, node })
    return node
  }

  function paint() {
    for (let index = 0; index < entries.length; index++) paintEntry(index)
    attribute(trigger, 'aria-activedescendant', entries[active]?.node.id ?? null)
  }

  function paintEntry(index: number) {
    const entry = entries[index]
    if (!entry) return
    const { option, node } = entry
    const disabled = isDisabled(option)
    const names = ['option', option.selected && 'selected', index === active && 'highlighted', disabled && 'disabled']
    node.setAttribute('part', names.filter(Boolean).join(' '))
    node.setAttribute('aria-selected', String(option.selected))
    attribute(node, 'aria-disabled', disabled ? 'true' : null)
  }

  /** Visual focus (aria-activedescendant): DOM focus stays on the trigger. */
  function highlight(index: number, reveal: 'nearest' | 'center' | false = 'nearest') {
    const previous = active
    active = entries[index] ? index : -1
    if (previous !== active) paintEntry(previous)
    paintEntry(active)
    const node = entries[active]?.node
    attribute(trigger, 'aria-activedescendant', node?.id ?? null)
    if (node && reveal) scrollToOption(node, reveal === 'center')
  }

  /** The option `delta` enabled options away, stopping at the ends like a native select. */
  function step(from: number, delta: number) {
    const direction = delta > 0 ? 1 : -1
    let remaining = Math.abs(delta)
    let index = from
    for (let next = from + direction; remaining > 0 && next >= 0 && next < entries.length; next += direction) {
      if (isDisabled(entries[next]!.option)) continue
      index = next
      remaining--
    }
    return index
  }

  const first = () => step(-1, 1)
  const last = () => step(entries.length, -1)

  function initialIndex() {
    const selected = entries.findIndex((entry) => entry.option.selected)
    return selected >= 0 && !isDisabled(entries[selected]!.option) ? selected : first()
  }

  /** Scrolls within the listbox only, keeping its padding around the option. */
  function scrollToOption(node: HTMLElement, center: boolean) {
    const box = listbox.getBoundingClientRect()
    const item = node.getBoundingClientRect()
    const inset = Number.parseFloat(getComputedStyle(listbox).paddingBlockStart) || 0
    if (center) listbox.scrollTop += item.top + item.height / 2 - (box.top + box.height / 2)
    else if (item.top < box.top + inset) listbox.scrollTop -= box.top + inset - item.top
    else if (item.bottom > box.bottom - inset) listbox.scrollTop += item.bottom - (box.bottom - inset)
  }

  /* ---------------------------------------------------------- open, close */

  const open = () => listbox.matches(':popover-open')

  function show(instant: boolean, target?: number | 'first' | 'last') {
    if (open() || trigger.disabled) return
    // Nothing to list: stay closed, unless options are on their way (the listbox shows it busy).
    if (!select.options.length && !props.loading) return
    renderValue()
    render()
    unguardPlacement()
    orderFallbacks()
    state('instant', instant)
    moved = false
    try {
      listbox.showPopover({ source: trigger })
    } catch {
      return
    }
    if (anchoring) guardPlacement()
    placeOrigin()
    const index = typeof target === 'number' ? target : target === 'first' ? first() : target === 'last' ? last() : initialIndex()
    highlight(index, target === undefined ? 'center' : 'nearest')
  }

  function hide(instant: boolean) {
    if (!open()) return
    state('instant', instant)
    closing = true
    listbox.hidePopover()
    closing = false
  }

  listbox.addEventListener(
    'beforetoggle',
    (event) => {
      const opening = (event as ToggleEvent).newState === 'open'
      if (!opening) {
        // Light dismiss is a pointer action: animate it. And leave towards the trigger, even after a flip.
        if (!closing) state('instant', false)
        placeOrigin()
        highlight(-1, false)
        typeahead.reset()
        pressed = undefined
      }
      state('open', opening)
      trigger.setAttribute('aria-expanded', String(opening))
    },
    { signal },
  )

  /** Where the listbox grows from: the trigger's center on the facing edge. */
  function placeOrigin() {
    const box = listbox.getBoundingClientRect()
    if (!box.width && !box.height) return
    listStyle('--transform-origin', originOf(box, trigger.getBoundingClientRect()))
  }

  // Placement as position-area, in an adopted sheet of this shadow root, rebuilt on each change
  // (WebKit ignores in-place edits of adopted sheets).
  const sheet = new CSSStyleSheet()
  root.adoptedStyleSheets.push(sheet)
  const declarations = document.createElement('div').style
  function listStyle(property: string, next: string | null) {
    if ((declarations.getPropertyValue(property) || null) === next) return
    if (next === null) declarations.removeProperty(property)
    else declarations.setProperty(property, next)
    sheet.replaceSync(`[part~="listbox"] { ${declarations.cssText} }`)
  }
  const placement = () => props.placement.trim() || 'block-end span-inline-end'
  watchEffect(() => listStyle('position-area', selfArea(placement())))

  /**
   * Firefox (155) misplaces anchored boxes inside a right-to-left section of a left-to-right
   * page, even off-screen. When the listbox lands clear of its trigger, center it instead, as
   * engines without anchor positioning do; the next opening tries again.
   */
  function guardPlacement() {
    const box = listbox.getBoundingClientRect()
    const anchor = trigger.getBoundingClientRect()
    const inline = /\b(inline-(start|end)|left|right|x-(start|end))\b/.test(placement()) && !/\bblock-|top|bottom/.test(placement())
    const detached = inline ? box.bottom <= anchor.top || box.top >= anchor.bottom : box.right <= anchor.left || box.left >= anchor.right
    if (!detached) return
    listStyle('position-area', 'none')
    listStyle('inset', '0')
    listStyle('margin', 'auto')
  }

  function unguardPlacement() {
    listStyle('inset', null)
    listStyle('margin', null)
    listStyle('position-area', selfArea(placement()))
  }

  /**
   * The placement side while the list fits there, the other side next, and when it fits on
   * neither, the side with more room, shrunk (`--shrink` in mechanics.css). Inline placements
   * flip inline first.
   */
  function orderFallbacks() {
    const area = placement()
    const inline = !/\b(block-(start|end)|top|bottom|y-(start|end))\b/.test(area) && /\b(inline-(start|end)|left|right|x-(start|end))\b/.test(area)
    const box = trigger.getBoundingClientRect()
    const below = document.documentElement.clientHeight - box.bottom
    const above = box.top
    const preferAbove = /\b(block-start|top|y-start)\b/.test(area)
    const flipIsRoomier = preferAbove ? below > above : above > below
    const flips = inline ? 'flip-inline, flip-block, flip-block flip-inline' : 'flip-block, flip-inline, flip-block flip-inline'
    const shrink = flipIsRoomier ? '--shrink flip-block, --shrink' : '--shrink, --shrink flip-block'
    listStyle('position-try-fallbacks', `${flips}, ${shrink}`)
  }

  /* ------------------------------------------------------------- choosing */

  /** Chooses an option and closes; focus returns to the trigger unless it is moving on (Tab). */
  function choose(index: number, refocus = true) {
    const option = entries[index]?.option
    // Choosing closes at once: no exit animation.
    hide(true)
    // Safari moves focus off a button on mousedown: bring it back.
    if (refocus && root.activeElement !== trigger) trigger.focus({ preventScroll: true })
    if (!option || isDisabled(option) || option.selected) return
    select.selectedIndex = option.index
    renderValue()
    select.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
    select.dispatchEvent(new Event('change', { bubbles: true }))
  }

  /* ------------------------------------------------------------- keyboard */

  const typeahead = useTypeahead(() => entries.map((entry) => entry.option), labelOf, {
    current: () => active,
    skip: isDisabled,
  })

  trigger.addEventListener(
    'keydown',
    (event) => {
      if (event.isComposing || trigger.disabled) return
      if (!(open() ? openKey(event) : closedKey(event))) return
      event.preventDefault()
      // The button would click on Enter and Space: that click is this key, already handled.
      if (event.key === 'Enter' || event.key === ' ') keyed = true
    },
    { signal },
  )
  trigger.addEventListener('keyup', () => setTimeout(() => (keyed = false)), { signal })

  /** Keys on the closed combobox. Keyboard-initiated opening never animates. */
  function closedKey(event: KeyboardEvent) {
    const { key, altKey, ctrlKey, metaKey } = event
    if (ctrlKey || metaKey) return false
    if (key === 'ArrowDown' || key === 'ArrowUp' || key === 'Enter' || key === ' ') show(true)
    else if (key === 'Home' || key === 'End') show(true, key === 'Home' ? 'first' : 'last')
    else {
      // Typing a character opens the listbox on the first match, from the chosen option on.
      if (altKey || [...key].length !== 1) return false
      render()
      active = entries.findIndex((entry) => entry.option.selected)
      const index = typeahead.onKey(event)
      if (index >= 0) {
        show(true, index)
        moved = true
      }
      return false
    }
    return true
  }

  /** Keys while the listbox is open: DOM focus stays on the combobox. */
  function openKey(event: KeyboardEvent) {
    const { key, altKey } = event
    const move = (index: number) => {
      moved = true
      highlight(index)
    }
    switch (key) {
      case 'ArrowDown':
        move(step(active, 1))
        return true
      case 'ArrowUp':
        if (altKey) choose(active)
        else move(step(active, -1))
        return true
      case 'Home':
        move(first())
        return true
      case 'End':
        move(last())
        return true
      case 'PageDown':
        move(step(active, PAGE))
        return true
      case 'PageUp':
        move(step(active, -PAGE))
        return true
      case 'Enter':
        choose(active)
        return true
      case 'Escape':
        // Handled here, so a dialog or sheet around the picker stays open.
        hide(true)
        event.stopPropagation()
        return true
      case 'Tab':
        // Chooses what the keys moved to, then focus moves on as usual. Opening the list only to
        // look (or pointing at an option) and tabbing away leaves the value alone, like the
        // customizable select: a required field is never answered by accident.
        if (moved) choose(active, false)
        else hide(true)
        return false
    }
    // Space chooses, unless it continues a typed search.
    const index = typeahead.onKey(event)
    if (event.defaultPrevented) {
      if (index >= 0) move(index)
      return false
    }
    if (key === ' ') {
      choose(active)
      return true
    }
    return false
  }

  /* -------------------------------------------------------------- pointer */

  // The press that opened the listbox with a mouse, for press, drag and release.
  let pressed: { x: number; y: number } | undefined
  let ignoreClick = false
  let keyed = false
  let lastPoint = ''

  trigger.addEventListener(
    'pointerdown',
    (event) => {
      ignoreClick = false
      // Mice open on press, like the native picker; touch and pens open on click, so a scroll never does.
      if (event.pointerType !== 'mouse' || event.button !== 0 || event.ctrlKey || trigger.disabled) return
      ignoreClick = true
      // Safari doesn't focus buttons on click.
      trigger.focus({ preventScroll: true })
      if (open()) return hide(false)
      show(false)
      if (!open()) return
      pressed = { x: event.clientX, y: event.clientY }
      window.addEventListener('pointerup', release, { capture: true, once: true, signal })
    },
    { signal },
  )

  // Touch, pens and assistive technology click. The invoker's own toggle is always cancelled.
  trigger.addEventListener(
    'click',
    (event) => {
      event.preventDefault()
      // Safari doesn't focus a clicked button, and blurs the one focused on pointerdown.
      if (root.activeElement !== trigger) trigger.focus({ preventScroll: true })
      if (ignoreClick || (keyed && event.detail === 0)) {
        ignoreClick = false
        return
      }
      if (open()) hide(false)
      else show(false)
    },
    { signal },
  )

  // The pointerdown above focuses the trigger itself: keep the press from moving focus again
  // (Safari blurs a button on mousedown), so losing focus always means leaving the picker.
  trigger.addEventListener(
    'mousedown',
    (event) => {
      if (event.button === 0) event.preventDefault()
    },
    { signal },
  )

  // Focus leaving for anything but the listbox closes it, like a native select: another
  // control, nothing (script blur(), an iframe), or another window.
  trigger.addEventListener(
    'focusout',
    (event) => {
      const next = event.relatedTarget
      if (open() && !(next instanceof Node && listbox.contains(next))) hide(false)
    },
    { signal },
  )

  trigger.addEventListener('focusin', () => mirror(), { signal })

  function release(event: PointerEvent) {
    const start = pressed
    pressed = undefined
    // The click of this press (if it lands on the trigger) comes next, in the same task.
    setTimeout(() => (ignoreClick = false))
    if (!start || !open()) return
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) < DRAG_DISTANCE) return
    const index = indexOf(event.composedPath()[0])
    if (index >= 0 && !isDisabled(entries[index]!.option)) choose(index)
  }

  listbox.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType === 'touch') return
      // Content scrolling under a resting pointer isn't a move.
      const point = `${event.screenX},${event.screenY}`
      if (point === lastPoint) return
      lastPoint = point
      const index = indexOf(event.target)
      if (index >= 0 && index !== active && !isDisabled(entries[index]!.option)) highlight(index, false)
    },
    { signal },
  )

  listbox.addEventListener(
    'click',
    (event) => {
      const index = indexOf(event.target)
      if (index >= 0 && !isDisabled(entries[index]!.option)) choose(index)
    },
    { signal },
  )

  // Focus stays on the trigger while the pointer is in the listbox.
  listbox.addEventListener('mousedown', (event) => event.preventDefault(), { signal })

  function indexOf(target: EventTarget | null | undefined) {
    const node = target instanceof Element ? target.closest('[role="option"]') : null
    return node && listbox.contains(node) ? Number(node.id.slice('option-'.length)) : -1
  }

  /* ------------------------------------------------------------ lifecycle */

  mirror()
  renderValue()

  onScopeDispose(() => {
    listeners.abort()
    fieldsets.disconnect()
    if (open()) listbox.hidePopover()
    state('open', false)
    state('instant', false)
    state('fallback', false)
    listbox.replaceChildren()
    value.replaceChildren()
    valueText.textContent = ''
    trigger.disabled = false
    trigger.setAttribute('aria-expanded', 'false')
    for (const name of ['aria-activedescendant', 'aria-invalid', 'aria-required', 'aria-label', 'aria-description']) {
      trigger.removeAttribute(name)
    }
    trigger.removeAttribute('aria-busy')
    listbox.removeAttribute('aria-label')
    listbox.removeAttribute('aria-busy')
    if (reflection) {
      trigger.ariaLabelledByElements = null
      trigger.ariaDescribedByElements = null
      listbox.ariaLabelledByElements = null
    }
    for (const restore of [...restoreSelect, ...buttons.values()]) restore()
    const index = root.adoptedStyleSheets.indexOf(sheet)
    if (index >= 0) root.adoptedStyleSheets.splice(index, 1)
  })

  return {
    // Focus first: keys reach the listbox through the trigger (aria-activedescendant), and an
    // invoker outside the picker would otherwise keep them.
    open: (instant = false) => {
      if (root.activeElement !== trigger) trigger.focus({ preventScroll: true })
      show(instant)
    },
    close: (instant = false) => hide(instant),
    focus: () => trigger.focus(),
  }
}

/* ----------------------------------------------------------------- helpers */

/**
 * The option's name, what the combobox reads as its value and typeahead matches: aria-label,
 * the label attribute, else its text without aria-hidden decoration (icons, flags), with
 * image alternatives.
 */
function labelOf(option: HTMLOptionElement) {
  const label = option.getAttribute('aria-label') ?? option.getAttribute('label') ?? textOf(option)
  return label.replace(/\s+/g, ' ').trim()
}

const BLOCKS = /^(address|article|aside|blockquote|br|dd|details|div|dl|dt|figcaption|figure|footer|h[1-6]|header|hr|li|ol|p|pre|section|summary|table|td|th|tr|ul)$/

function textOf(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? ''
  if (!(node instanceof Element) || DROPPED.has(node.localName)) return ''
  if (node.getAttribute('aria-hidden') === 'true' || node.hasAttribute('hidden')) return ''
  const own = node.getAttribute('aria-label') ?? (node instanceof HTMLImageElement ? node.alt : null)
  let text = own ?? ''
  if (own === null) for (const child of node.childNodes) text += textOf(child)
  return BLOCKS.test(node.localName) || own !== null ? ` ${text} ` : text
}

function isDisabled(option: HTMLOptionElement) {
  return option.matches(':disabled')
}

function matches(node: Element, selector: string) {
  try {
    return node.matches(selector)
  } catch {
    return false
  }
}

/** Sets an attribute, or removes it for `null`. */
function attribute(node: Element, name: string, next: string | null) {
  if (next === null) node.removeAttribute(name)
  else if (node.getAttribute(name) !== next) node.setAttribute(name, next)
}

/** Sets an attribute on an author node and returns how to put the previous value back. */
function swap(node: Element, name: string, next: string) {
  const previous = node.getAttribute(name)
  node.setAttribute(name, next)
  return () => attribute(node, name, previous)
}

function element(tag: string, attributes: Record<string, string>) {
  const node = document.createElement(tag)
  for (const [name, next] of Object.entries(attributes)) node.setAttribute(name, next)
  return node
}

/** The elements an IDREF list attribute of `node` points at, in its own tree. */
function references(node: Element, name: string) {
  const scope = node.getRootNode() as Document | ShadowRoot
  return (node.getAttribute(name) ?? '')
    .split(/\s+/)
    .map((id) => (id ? scope.getElementById(id) : null))
    .filter((found): found is HTMLElement => found !== null)
}

/**
 * A safe copy of an option's (or a legend's) content: no scripts, ids, handlers, references into
 * light DOM or focusable controls. `data-part` names become part names, prefixed in the trigger.
 */
function contentOf(source: Element, prefix: string): Node[] {
  // An option labelled by attribute with no markup shows its label, like a native select.
  if (source instanceof HTMLOptionElement && !source.childElementCount && source.hasAttribute('label')) {
    return [document.createTextNode(source.label)]
  }
  const nodes: Node[] = []
  for (const child of source.childNodes) {
    if (child.nodeType === Node.COMMENT_NODE || (child instanceof Element && DROPPED.has(child.localName))) continue
    const copy = child.cloneNode(true)
    if (copy instanceof Element) sanitize(copy, prefix)
    nodes.push(copy)
  }
  return nodes
}

function sanitize(copy: Element, prefix: string) {
  for (const node of [copy, ...copy.querySelectorAll('*')]) {
    if (DROPPED.has(node.localName)) {
      node.remove()
      continue
    }
    // A snapshot: removing attributes while iterating the live map would skip some.
    for (const name of node.getAttributeNames()) {
      if (name.startsWith('on') || STRIPPED.has(name)) node.removeAttribute(name)
    }
    const names = node.getAttribute('data-part')?.trim()
    if (names) node.setAttribute('part', prefix ? names.split(/\s+/).map((name) => prefix + name).join(' ') : names)
    if (node.matches(FOCUSABLE)) node.setAttribute('tabindex', '-1')
  }
}

/** The point of the listbox's facing edge closest to the trigger's center. */
function originOf(box: DOMRect, anchor: DOMRect) {
  const x = px(clamp(anchor.left + anchor.width / 2 - box.left, 0, box.width))
  const y = px(clamp(anchor.top + anchor.height / 2 - box.top, 0, box.height))
  if (box.top >= anchor.bottom - 1) return `${x} top`
  if (box.bottom <= anchor.top + 1) return `${x} bottom`
  if (box.left >= anchor.right - 1) return `left ${y}`
  if (box.right <= anchor.left + 1) return `right ${y}`
  return 'center'
}

/**
 * Logical position-area keywords resolve against the viewport's direction; their `self-` forms
 * resolve against the listbox's own, so a right-to-left section of a left-to-right page opens
 * on the correct side. Physical keywords stay as they are.
 */
function selfArea(area: string) {
  const words = area.split(/\s+/)
  if (words.some((word) => /(^|-)(top|bottom|left|right|x|y|self)(-|$)/.test(word))) return area
  return words.map((word) => word.replace(/^(span-)?((?:block|inline)-)?(start|end)$/, '$1self-$2$3')).join(' ')
}

function clamp(number: number, min: number, max: number) {
  return Math.min(Math.max(number, min), max)
}

function px(number: number) {
  return `${Math.round(number * 100) / 100}px`
}

/* ------------------------------------------------- programmatic selection */

// Setting select.value (or option.selected) fires no event and mutates nothing, and frameworks
// do exactly that, also from timers, fetches and sockets. One set of document listeners,
// installed while any fallback picker exists, checks every picker after an interaction
// anywhere, once the page's own handlers have run. A cheap poll (a comparison per picker, in a
// visible page only) catches the changes no interaction precedes.
interface Watch {
  /** Brings the picker up to date. */
  refresh: () => void
  /** Whether the selection moved since the picker last showed it. */
  stale: () => boolean
}

const watches = new Set<Watch>()
const INTERACTIONS = ['click', 'keyup', 'input', 'change', 'pointerup', 'submit', 'reset'] as const
/** How often the poll looks: quick enough to read as immediate, cheap enough to leave on. */
const POLL = 200
let timer = 0
let poll = 0

function schedule() {
  if (timer) return
  timer = window.setTimeout(() => {
    timer = 0
    for (const entry of watches) entry.refresh()
  })
}

function check() {
  if (document.visibilityState !== 'visible') return
  for (const entry of watches) if (entry.stale()) entry.refresh()
}

function watchSelection(refresh: () => void, stale: () => boolean) {
  if (!watches.size) {
    for (const type of INTERACTIONS) document.addEventListener(type, schedule, { capture: true, passive: true })
    window.addEventListener('pageshow', schedule)
    poll = window.setInterval(check, POLL)
  }
  const entry = { refresh, stale }
  watches.add(entry)
  return () => {
    watches.delete(entry)
    if (watches.size) return
    for (const type of INTERACTIONS) document.removeEventListener(type, schedule, { capture: true })
    window.removeEventListener('pageshow', schedule)
    window.clearTimeout(timer)
    window.clearInterval(poll)
    timer = 0
    poll = 0
  }
}
