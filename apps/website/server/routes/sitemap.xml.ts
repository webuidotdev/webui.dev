// Every page, from the content collections and the few Vue pages. Prerendered.
import { queryCollection } from '@nuxt/content/server'

export default defineEventHandler(async (event) => {
  const site = useRuntimeConfig(event).public.site.url
  const [docs, elements, patterns] = await Promise.all([
    queryCollection(event, 'docs').select('path').all(),
    queryCollection(event, 'elements').select('path').all(),
    queryCollection(event, 'patterns').select('path').all(),
  ])
  const paths = ['/', '/elements', '/patterns', ...[...docs, ...elements, ...patterns].map((entry) => entry.path)]
  const urls = [...new Set(paths)].toSorted().map((path) => `  <url><loc>${site}${path === '/' ? '' : path}</loc></url>`)
  setResponseHeader(event, 'content-type', 'application/xml; charset=utf-8')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`
})
