// The search index: every section of every page (docs, elements, patterns). Prerendered to a
// static file; the search dialog loads it on first use.
import { queryCollectionSearchSections } from '@nuxt/content/server'

export default defineEventHandler(async (event) => {
  const [docs, elements, patterns] = await Promise.all([
    queryCollectionSearchSections(event, 'docs'),
    queryCollectionSearchSections(event, 'elements'),
    queryCollectionSearchSections(event, 'patterns'),
  ])
  return [...docs, ...elements, ...patterns].map(({ id, title, titles, level, content }) => ({
    id,
    title,
    titles,
    level,
    // Enough to rank and quote a match.
    content: content.length > 1200 ? `${content.slice(0, 1200)}…` : content,
  }))
})
