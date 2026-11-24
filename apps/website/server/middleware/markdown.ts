// A docs, element or pattern page as Markdown (shared/markdown.ts), at its address plus `.md`
// or at its own address when the request prefers Markdown (`Accept: text/markdown`, which
// coding agents send). Pages prerender their twin (usePageMarkdown), so the files are static in
// production, where Vercel routes the Accept header to them (nuxt.config.ts).
import { queryCollection } from '@nuxt/content/server'
import { overviewMarkdown } from '#shared/llms'
import type { MarkdownPage } from '#shared/markdown'
import { markdownOf } from '../utils/markdown'
import { siteOutline } from '../utils/outline'

/** The overview pages are Vue pages: their Markdown lists their group from the sidebar. */
const overviews: Record<string, { group: string; title: string; description: string }> = {
  '/elements': {
    group: 'Elements',
    title: 'Elements',
    description: 'Headless custom elements that add behavior, accessibility and gestures to the HTML you write. They work in plain HTML and in every framework.',
  },
  '/patterns': {
    group: 'Patterns',
    title: 'Patterns',
    description: 'Recipes that compose native HTML, the design system and elements into real interfaces. Copy one into your project with `npx webui.dev add <name>`.',
  },
}

/** Whether the client asked for Markdown over HTML. */
function prefersMarkdown(accept: string) {
  const weight = (type: string) => {
    const entry = accept.split(',').find((part) => part.trim().split(';')[0]?.trim() === type)
    if (!entry) return 0
    const q = /;\s*q=([\d.]+)/.exec(entry)?.[1]
    return q === undefined ? 1 : Number(q)
  }
  const markdown = weight('text/markdown')
  return markdown > 0 && markdown >= weight('text/html')
}

export default defineEventHandler(async (event) => {
  const { pathname } = getRequestURL(event)
  const twin = /^(\/[a-z\d][a-z\d\-/]*?)\.md$/.exec(pathname)?.[1]
  const negotiated = !twin && /^\/[a-z\d][a-z\d\-/]*$/.test(pathname) && prefersMarkdown(getRequestHeader(event, 'accept') ?? '')
  const path = twin ?? (negotiated ? pathname.replace(/\/$/, '') : undefined)
  if (!path) return

  const overview = overviews[path]
  if (overview) {
    const pages = (await siteOutline(event)).find((group) => group.title === overview.group)?.pages ?? []
    setResponseHeaders(event, { 'content-type': 'text/markdown; charset=utf-8', vary: 'Accept' })
    return overviewMarkdown(useRuntimeConfig(event).public.site.url, overview, pages)
  }

  const kind = path.startsWith('/elements/') ? 'elements' : path.startsWith('/patterns/') ? 'patterns' : 'docs'
  const page = await queryCollection(event, kind).path(path).first()
  if (!page) {
    // Not a content page (an API route, a Vue page): leave it to its own handler.
    if (negotiated) return
    throw createError({ statusCode: 404, statusMessage: 'Page not found' })
  }
  setResponseHeaders(event, { 'content-type': 'text/markdown; charset=utf-8', vary: 'Accept' })
  return markdownOf(event, page as unknown as MarkdownPage, kind) // explicit: the three collections share these fields
})
