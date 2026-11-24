import { computed, ref, toRaw, toValue, watch, watchEffect, type MaybeRefOrGetter } from '../reactivity'
import { inElement, useId } from '../context'
/** How the query narrows the list. `none` keeps every item, for results filtered elsewhere (a server). */
export type ListboxFilter = 'contains' | 'startswith' | 'fuzzy' | 'none'

export interface ListboxOptions<T> {
  /** The options, in document order. Elements (`[role=option]`, `<option>`) or plain data. */
  items: MaybeRefOrGetter<readonly T[]>
  /** The form value. Default: `data-value`, `value`, then the label. */
  getValue?: (item: T) => string
  /** The text matched and read out. Default: `aria-label`, `label`, then the text content. */
  getLabel?: (item: T) => string
  /** Aliases that also match. Default: `data-keywords`, split on commas and spaces. */
  getKeywords?: (item: T) => readonly string[]
  /** Default: `aria-disabled="true"` or `:disabled` for elements, `disabled` for data. */
  isDisabled?: (item: T) => boolean
  /** Allow more than one selected value. Default `false`. */
  multiple?: MaybeRefOrGetter<boolean | undefined>
  /** Default `contains`. */
  filter?: MaybeRefOrGetter<ListboxFilter | undefined>
  /** Order matches by score (best first); `false` keeps document order. Default `true`. */
  sort?: MaybeRefOrGetter<boolean | undefined>
  /** `move(±1)` wraps around the ends. Default `true`. */
  loop?: MaybeRefOrGetter<boolean | undefined>
  /** A new, non-empty query activates the best match. Default `true`. */
  autoHighlight?: MaybeRefOrGetter<boolean | undefined>
}

let optionCount = 0

/**
 * State for listbox-like widgets (combobox, select fallback, command palette): the active option
 * (`aria-activedescendant`), selection and query filtering with ranking.
 *
 * The controller holds no DOM listeners: the element maps keys to `move`, `first`, `last`, `select` and
 * `toggle`, and writes `query` from its input. `bindActiveDescendant(input)` wires the active option.
 *
 * Ranking, best first: exact label, label prefix, a match at a word start, a match inside a word, all
 * query words somewhere, then (in `fuzzy` mode) characters in order. Matching ignores case and accents,
 * and keywords rank just below the label.
 */
export function useListbox<T>(options: ListboxOptions<T>) {
  const getLabel = options.getLabel ?? defaultLabel
  const getValue = options.getValue ?? ((item: T) => defaultValue(item, getLabel))
  const getKeywords = options.getKeywords ?? defaultKeywords
  const isDisabled = options.isDisabled ?? defaultDisabled
  const idBase = inElement() ? useId() : ''

  const query = ref('')
  const active = ref(-1)
  // explicit: selected values, empty at first
  const selected = ref<string[]>([])

  const entries = computed(() =>
    toValue(options.items).map((item, index) => ({
      item,
      index,
      label: normalize(getLabel(item)),
      keywords: getKeywords(item).map(normalize).filter(Boolean),
    })),
  )

  /** The matching items, ranked. `active` indexes into this list. */
  const filtered = computed(() => {
    const mode = toValue(options.filter) ?? 'contains'
    const needle = normalize(query.value)
    if (!needle || mode === 'none') return entries.value.map(({ item }) => item)
    const scored = entries.value
      .map((entry) => ({
        entry,
        score: Math.max(
          matchScore(needle, entry.label, mode),
          0.95 * Math.max(0, ...entry.keywords.map((keyword) => matchScore(needle, keyword, mode))),
        ),
      }))
      .filter(({ score }) => score > 0)
    if (toValue(options.sort) ?? true) scored.sort((a, b) => b.score - a.score || a.entry.index - b.entry.index)
    return scored.map(({ entry }) => entry.item)
  })

  const activeItem = computed(() => filtered.value[active.value])

  const enabledIndex = (list: readonly T[], from: number, direction: 1 | -1) => {
    for (let index = from; index >= 0 && index < list.length; index += direction) {
      if (!isDisabled(list[index]!)) return index
    }
    return -1
  }

  /** Moves the active option by `delta` enabled options. Steps of one wrap when `loop` is on. */
  const move = (delta: number) => {
    const list = filtered.value
    if (!delta || !list.length) return
    const direction = delta > 0 ? 1 : -1
    if (active.value < 0) {
      active.value = direction > 0 ? enabledIndex(list, 0, 1) : enabledIndex(list, list.length - 1, -1)
      return
    }
    const wrap = Math.abs(delta) === 1 && (toValue(options.loop) ?? true)
    let index = active.value
    for (let steps = Math.abs(delta); steps > 0; steps--) {
      let next = enabledIndex(list, index + direction, direction)
      if (next < 0 && wrap) next = enabledIndex(list, direction > 0 ? 0 : list.length - 1, direction)
      if (next < 0) break
      index = next
    }
    active.value = index
  }

  const first = () => (active.value = enabledIndex(filtered.value, 0, 1))
  const last = () => (active.value = enabledIndex(filtered.value, filtered.value.length - 1, -1))

  /** Makes `item` (or the item at an index of `filtered`) active; `null` clears it. */
  const highlight = (item: T | number | null) => {
    if (item === null) active.value = -1
    else if (typeof item === 'number') active.value = item
    // Items held in a deep ref come back as proxies, so compare the raw objects.
    else active.value = filtered.value.findIndex((entry) => toRaw(entry) === toRaw(item))
  }

  const isSelected = (item: T) => selected.value.includes(getValue(item))

  const select = (item: T) => {
    if (isDisabled(item)) return
    const value = getValue(item)
    if (!toValue(options.multiple)) selected.value = [value]
    else if (!selected.value.includes(value)) selected.value = [...selected.value, value]
  }

  const toggle = (item: T) => {
    if (isDisabled(item)) return
    const value = getValue(item)
    if (selected.value.includes(value)) selected.value = selected.value.filter((entry) => entry !== value)
    else selected.value = toValue(options.multiple) ? [...selected.value, value] : [value]
  }

  const clear = () => {
    selected.value = []
  }

  // Synchronous, so `activeItem` is right as soon as the element writes `query`.
  watch(
    [filtered, query],
    ([list, text], [previousList, previousText]) => {
      if (text !== previousText) {
        const auto = toValue(options.autoHighlight) ?? true
        active.value = auto && text.trim() ? enabledIndex(list, 0, 1) : -1
        return
      }
      const kept = previousList?.[active.value]
      active.value = kept === undefined ? -1 : list.indexOf(kept)
    },
    { flush: 'sync' },
  )

  /**
   * Points `aria-activedescendant` on `target` (the focused input or listbox) at the active option,
   * gives options an `id` when they lack one, marks the active option with `data-highlighted` and
   * scrolls it into view. Element items only. Returns a function that stops the binding.
   */
  const bindActiveDescendant = (target: MaybeRefOrGetter<Element | null | undefined>) => {
    // explicit: no option highlighted yet
    let previous: Element | undefined
    // explicit: the element that carries aria-activedescendant, once there is one
    let owner: Element | undefined
    return watchEffect(
      () => {
        const host = toValue(target)
        const item = activeItem.value
        const option = item instanceof Element ? item : undefined
        if (previous && previous !== option) previous.removeAttribute('data-highlighted')
        previous = option
        // The target changed (or went away): the old one must not keep pointing at an option.
        if (owner && owner !== host) owner.removeAttribute('aria-activedescendant')
        owner = host ?? undefined
        if (!host) return
        if (!option) return host.removeAttribute('aria-activedescendant')
        if (!option.id) option.id = idBase ? `${idBase}-option-${++optionCount}` : `ui-option-${++optionCount}`
        option.setAttribute('data-highlighted', '')
        host.setAttribute('aria-activedescendant', option.id)
        option.scrollIntoView({ block: 'nearest' })
      },
      { flush: 'post' },
    )
  }

  return {
    query,
    filtered,
    active,
    activeItem,
    selected,
    move,
    first,
    last,
    highlight,
    isSelected,
    select,
    toggle,
    clear,
    bindActiveDescendant,
  }
}

/**
 * How well `query` matches `text`, from 0 (no match) to 1 (equal). Both must be normalized
 * (see `normalizeQuery`). Exported for tests and custom rankings.
 */
export function matchScore(query: string, text: string, mode: ListboxFilter = 'contains'): number {
  if (mode === 'none' || !query) return 1
  if (!text) return 0
  if (text === query) return 1
  const at = text.indexOf(query)
  if (at === 0) return 0.9 + 0.09 * (query.length / text.length)
  if (mode === 'startswith') return 0
  // Earlier matches rank higher.
  if (at > 0) return (isWordStart(text, at) ? 0.8 : 0.6) - 0.01 * Math.min(at, 10)
  const words = query.split(' ').filter(Boolean)
  if (words.length > 1 && words.every((word) => text.includes(word))) return 0.5
  return mode === 'fuzzy' ? 0.45 * fuzzyScore(query, text) : 0
}

/** Lower-case, accent-free, trimmed, single-spaced: the form `matchScore` expects. */
export function normalizeQuery(text: string) {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase().trim().replace(/\s+/g, ' ')
}

const normalize = normalizeQuery

/** Characters of `query` in order within `text`: 0–1, favouring runs, word starts and short spans. */
function fuzzyScore(query: string, text: string) {
  const characters = [...query]
  const [head] = characters
  if (!head) return 0
  let best = 0
  for (let start = text.indexOf(head); start >= 0; start = text.indexOf(head, start + 1)) {
    let position = start
    let points = 1 + (isWordStart(text, start) ? 1 : 0)
    let matched = true
    for (const character of characters.slice(1)) {
      const found = text.indexOf(character, position + 1)
      if (found < 0) {
        matched = false
        break
      }
      points += 1 + (found === position + 1 ? 1 : 0) + (isWordStart(text, found) ? 1 : 0)
      position = found
    }
    // Later starts leave fewer characters, so they cannot match either.
    if (!matched) break
    const density = characters.length / (position - start + 1)
    best = Math.max(best, (points / (characters.length * 3)) * (0.5 + 0.5 * density))
  }
  return Math.min(best, 1)
}

function isWordStart(text: string, index: number) {
  return index === 0 || /[\s\-_/.:,()[\]]/.test(text[index - 1] ?? '')
}

function defaultLabel(item: unknown): string {
  if (item instanceof Element) {
    return (item.getAttribute('aria-label') ?? item.getAttribute('label') ?? item.textContent ?? '').trim()
  }
  if (item && typeof item === 'object' && 'label' in item) return String(item.label)
  return String(item)
}

function defaultValue<T>(item: T, getLabel: (item: T) => string): string {
  if (item instanceof Element) return item.getAttribute('data-value') ?? item.getAttribute('value') ?? getLabel(item)
  if (item && typeof item === 'object' && 'value' in item) return String(item.value)
  return getLabel(item)
}

function defaultKeywords(item: unknown): readonly string[] {
  if (item instanceof Element) return (item.getAttribute('data-keywords') ?? '').split(/[\s,]+/).filter(Boolean)
  if (item && typeof item === 'object' && 'keywords' in item && Array.isArray(item.keywords)) {
    return item.keywords.map(String)
  }
  return []
}

function defaultDisabled(item: unknown) {
  if (item instanceof Element) return item.getAttribute('aria-disabled') === 'true' || item.matches(':disabled')
  return !!(item && typeof item === 'object' && 'disabled' in item && item.disabled)
}
