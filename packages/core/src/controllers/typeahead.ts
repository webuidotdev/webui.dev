import { onScopeDispose, toValue, type MaybeRefOrGetter } from '../reactivity'
export interface TypeaheadOptions<T> {
  /** Milliseconds of silence that end a search. Default `500`. */
  timeout?: number
  /** Index the search starts from. Default: the event target's index in `items`, else none. */
  current?: MaybeRefOrGetter<number | undefined>
  /** Items the search passes over, such as disabled ones. */
  skip?: (item: T) => boolean
}

// Case- and accent-insensitive, in the user's locale: "e" finds "Éclair".
const collator = new Intl.Collator(undefined, { sensitivity: 'base', usage: 'search' })

/**
 * Type-to-select for lists, menus and listboxes (APG typeahead).
 *
 * - Characters typed within `timeout` of each other form one search; the next item whose label starts
 *   with it wins, wrapping around.
 * - A single character starts after the current item, so pressing "a" again cycles through the items
 *   that start with "a" ("aaa" cycles too). Longer searches may stay on the current item.
 * - Space joins a search in progress (`searching()`); otherwise it is left to the caller (activation).
 * - Keys with Control, Meta or Alt, and keys during IME composition, are ignored.
 *
 * @returns `onKey(event)`, which returns the matched index or `-1`, and calls `preventDefault()` on
 *   every key it takes as part of a search.
 */
export function useTypeahead<T>(
  items: MaybeRefOrGetter<readonly T[]>,
  getLabel: (item: T) => string,
  options: TypeaheadOptions<T> = {},
) {
  let search = ''
  let timer = 0

  const reset = () => {
    search = ''
    window.clearTimeout(timer)
  }

  const onKey = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return -1
    const { key } = event
    // Printable keys have a one-character value; named keys ("ArrowDown", "Enter") never do.
    if ([...key].length !== 1 || (key === ' ' && !search)) return -1
    event.preventDefault()
    search += key
    window.clearTimeout(timer)
    timer = window.setTimeout(reset, options.timeout ?? 500)

    const list = toValue(items)
    const current = toValue(options.current) ?? list.indexOf(event.target as T)
    const repeated = [...search].every((character) => character === search[0])
    const query = (repeated ? key : search).normalize('NFC')
    // A single character moves on from the current item; a longer search may stay on it.
    const first = current < 0 ? 0 : query.length === 1 ? current + 1 : current
    for (let offset = 0; offset < list.length; offset++) {
      const index = (first + offset) % list.length
      const item = list[index]
      if (item === undefined || options.skip?.(item)) continue
      const label = getLabel(item).trim().normalize('NFC')
      if (collator.compare(label.slice(0, query.length), query) === 0) return index
    }
    return -1
  }

  onScopeDispose(reset, true)

  return {
    onKey,
    /** Ends the current search now, for example when the list closes. */
    reset,
    /**
     * Whether a search is in progress: Space then joins the search instead of activating an item.
     * Read it before calling `onKey` for a Space.
     */
    searching: () => search !== '',
  }
}
