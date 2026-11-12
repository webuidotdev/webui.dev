// `/<page>.md`: a docs, element or pattern page as Markdown (shared/markdown.ts). Pages
// prerender their twin (usePageMarkdown), so the files are static in production.
import { queryCollection } from '@nuxt/content/server'
import type { MarkdownPage } from '#shared/markdown'
import { markdownOf } from '../utils/markdown'

export default defineEventHandler(async (event) => {
  const { pathname } = getRequestURL(event)
  const match = /^(\/[a-z\d][a-z\d\-/]*?)\.md$/.exec(pathname)
  if (!match?.[1]) return
  const path = match[1]
  const kind = path.startsWith('/elements/') ? 'elements' : path.startsWith('/patterns/') ? 'patterns' : 'docs'
  const page = await queryCollection(event, kind).path(path).first()
  if (!page) throw createError({ statusCode: 404, statusMessage: 'Page not found' })
  setResponseHeader(event, 'content-type', 'text/markdown; charset=utf-8')
  return markdownOf(event, page as unknown as MarkdownPage, kind) // explicit: the three collections share these fields
})
