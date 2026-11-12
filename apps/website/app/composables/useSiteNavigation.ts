// The sidebar: docs grouped by their first path segment, elements by category, patterns by
// title. Prev/next links walk the same order.

export interface NavItem {
  /** The sidebar label. */
  title: string
  /** The name out of the sidebar's context, for previous and next links ("Overview" → "Elements"). */
  fullTitle?: string
  path: string
  badge?: string
}

export interface NavSection {
  title?: string
  items: NavItem[]
}

export interface NavGroup {
  title: string
  /** The group's landing page, when it has one. */
  path?: string
  sections: NavSection[]
}

/** Sidebar groups for docs folders, in order. Top-level pages go to "Project". */
const docGroups = [
  { base: 'getting-started', title: 'Getting started' },
  { base: 'method', title: 'Method' },
  { base: 'guides', title: 'Guides' },
  { base: 'frameworks', title: 'Frameworks' },
  { base: 'design-system', title: 'Design system' },
  { base: 'boilerplate', title: 'Boilerplate' },
] as const

/** Element categories, in sidebar order (plan §5.1); unknown ones follow alphabetically. */
export const elementCategories = ['Overlays', 'Forms', 'Scroll', 'Navigation', 'Feedback', 'Collections', 'Gestures', 'Lab']

interface DocEntry {
  path: string
  title: string
  navTitle?: string
  order?: number
  badge?: string
}

interface ElementEntry {
  path: string
  title: string
  tag: string
  category?: string
  status?: string
}

interface PatternEntry {
  path: string
  title: string
  status?: string
}

const byOrder = (a: DocEntry, b: DocEntry) => (a.order ?? 100) - (b.order ?? 100) || a.path.localeCompare(b.path)
const docItem = (doc: DocEntry): NavItem => ({
  title: doc.navTitle || doc.title,
  fullTitle: doc.title,
  path: doc.path,
  ...(doc.badge ? { badge: doc.badge } : {}),
})

export function buildNavigation(docs: DocEntry[], elements: ElementEntry[], patterns: PatternEntry[]): NavGroup[] {
  const groups: NavGroup[] = []
  const section = (base: string) => docs.filter((doc) => doc.path === `/${base}` || doc.path.startsWith(`/${base}/`)).toSorted(byOrder)

  for (const { base, title } of docGroups.slice(0, 4)) {
    groups.push({ title, path: `/${base}`, sections: [{ items: section(base).map(docItem) }] })
  }

  const categories = [...new Set(elements.map((element) => element.category || 'Other'))].toSorted(
    (a, b) => (elementCategories.indexOf(a) + 1 || 99) - (elementCategories.indexOf(b) + 1 || 99) || a.localeCompare(b),
  )
  groups.push({
    title: 'Elements',
    path: '/elements',
    sections: [
      { items: [{ title: 'Overview', fullTitle: 'Elements', path: '/elements' }] },
      ...categories.map((category) => ({
        title: category,
        items: elements
          .filter((element) => (element.category || 'Other') === category)
          .toSorted((a, b) => a.tag.localeCompare(b.tag))
          .map((element) => ({ title: `<${element.tag}>`, path: element.path })),
      })),
    ],
  })

  groups.push({
    title: 'Patterns',
    path: '/patterns',
    sections: [
      {
        items: [
          { title: 'Overview', fullTitle: 'Patterns', path: '/patterns' },
          ...patterns.toSorted((a, b) => a.title.localeCompare(b.title)).map((pattern) => ({ title: pattern.title, path: pattern.path })),
        ],
      },
    ],
  })

  for (const { base, title } of docGroups.slice(4)) {
    groups.push({ title, path: `/${base}`, sections: [{ items: section(base).map(docItem) }] })
  }

  const grouped = new Set(groups.flatMap((group) => group.sections.flatMap((entry) => entry.items.map((item) => item.path))))
  const rest = docs.filter((doc) => !grouped.has(doc.path) && doc.path !== '/').toSorted(byOrder)
  if (rest.length) groups.push({ title: 'Project', sections: [{ items: rest.map(docItem) }] })

  return groups.filter((group) => group.sections.some((entry) => entry.items.length))
}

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

/** Every navigation item in sidebar order, without duplicates. */
export function flattenNavigation(groups: NavGroup[]) {
  const seen = new Set<string>()
  return groups
    .flatMap((group) => group.sections.flatMap((entry) => entry.items))
    .filter((item) => (seen.has(item.path) ? false : (seen.add(item.path), true)))
}
