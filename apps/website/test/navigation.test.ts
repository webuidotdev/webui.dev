import { describe, expect, it } from 'vitest'
import { buildNavigation, flattenNavigation } from '../app/composables/useSiteNavigation'

const docs = [
  { path: '/getting-started', title: 'Introduction', order: 1 },
  { path: '/getting-started/installation', title: 'Installation', order: 2 },
  { path: '/method', title: 'The method', navTitle: 'Overview', order: 1 },
  { path: '/guides', title: 'Guides', navTitle: 'Overview', order: 0 },
  { path: '/guides/forms', title: 'Forms', order: 3 },
  { path: '/design-system', title: 'Design system', navTitle: 'Overview', order: 1 },
  { path: '/boilerplate', title: 'HTML boilerplate', navTitle: 'The boilerplate', order: 1 },
  { path: '/acknowledgements', title: 'Acknowledgements' },
  { path: '/', title: 'Home' },
]
const elements = [
  { path: '/elements/zoom-thing', title: 'Zoom thing', tag: 'zoom-thing', category: 'Unusual' },
  { path: '/elements/select-picker', title: 'Select picker', tag: 'select-picker', category: 'Forms' },
  { path: '/elements/sheet-view', title: 'Sheet view', tag: 'sheet-view', category: 'Overlays' },
  { path: '/elements/pop-over', title: 'Popover', tag: 'pop-over', category: 'Overlays' },
]
const patterns = [
  { path: '/patterns/validated-form', title: 'Validated form' },
  { path: '/patterns/alert-dialog', title: 'Alert dialog' },
]

describe('buildNavigation', () => {
  const groups = buildNavigation(docs, elements, patterns)

  it('orders the groups like the sidebar', () => {
    expect(groups.map((group) => group.title)).toEqual(['Getting started', 'Method', 'Guides', 'Elements', 'Patterns', 'Design system', 'Boilerplate', 'Project'])
  })

  it('groups elements by category, known categories first, tags sorted', () => {
    const sections = groups.find((group) => group.title === 'Elements')?.sections ?? []
    expect(sections.map((section) => section.title)).toEqual([undefined, 'Overlays', 'Forms', 'Unusual'])
    expect(sections[1]?.items.map((item) => item.title)).toEqual(['<pop-over>', '<sheet-view>'])
  })

  it('uses sidebar titles, and full titles for previous and next links', () => {
    const items = flattenNavigation(groups)
    const guides = items.find((item) => item.path === '/guides')
    expect(guides).toMatchObject({ title: 'Overview', fullTitle: 'Guides' })
    expect(items.find((item) => item.path === '/elements')).toMatchObject({ title: 'Overview', fullTitle: 'Elements' })
    expect(items.find((item) => item.path === '/patterns')).toMatchObject({ title: 'Overview', fullTitle: 'Patterns' })
  })

  it('puts top-level pages under Project, never the home page', () => {
    const project = groups.find((group) => group.title === 'Project')
    expect(project?.sections[0]?.items.map((item) => item.path)).toEqual(['/acknowledgements'])
    expect(flattenNavigation(groups).some((item) => item.path === '/')).toBe(false)
  })

  it('walks every page once, in sidebar order', () => {
    const paths = flattenNavigation(groups).map((item) => item.path)
    expect(new Set(paths).size).toBe(paths.length)
    expect(paths.slice(0, 5)).toEqual(['/getting-started', '/getting-started/installation', '/method', '/guides', '/guides/forms'])
    expect(paths.indexOf('/patterns/alert-dialog')).toBeLessThan(paths.indexOf('/patterns/validated-form'))
  })
})
