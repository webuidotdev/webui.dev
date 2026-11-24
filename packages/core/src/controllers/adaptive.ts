import { readonly, ref, toValue, watchEffect, type MaybeRefOrGetter } from '../reactivity'
/**
 * A media query as a reactive boolean, for adaptive presentations such as
 * `adaptive="(width < 40rem)"` switching a popover to a sheet.
 *
 * The query may change (an attribute), an empty one never matches, and an invalid one never matches
 * either (`matchMedia` parses it as `not all`).
 */
export function useAdaptive(query: MaybeRefOrGetter<string | null | undefined>) {
  const matches = ref(false)
  watchEffect((onCleanup) => {
    const text = toValue(query)?.trim()
    if (!text || typeof matchMedia === 'undefined') {
      matches.value = false
      return
    }
    const list = matchMedia(text)
    const update = () => (matches.value = list.matches)
    update()
    list.addEventListener('change', update)
    onCleanup(() => list.removeEventListener('change', update))
  })
  return readonly(matches)
}
