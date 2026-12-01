// The sidebar: docs grouped by their first path segment, elements by category, patterns by
// title (shared/navigation.ts). Prev/next links walk the same order.
import { buildNavigation, type DocEntry, type ElementEntry, type NavGroup, type PatternEntry } from '#shared/navigation'

export function useSiteNavigation() {
  return useAsyncData(
    'site-navigation',
    async () => {
      const [docs, elements, patterns] = await Promise.all([
        queryCollection('docs').select('path', 'title', 'navTitle', 'order', 'badge').all(),
        queryCollection('elements').select('path', 'title', 'tag', 'category', 'status').all(),
        queryCollection('patterns').select('path', 'title', 'status').all(),
      ])
      return buildNavigation(docs as DocEntry[], elements as ElementEntry[], patterns as PatternEntry[])
    },
    { default: () => [] as NavGroup[] },
  )
}
