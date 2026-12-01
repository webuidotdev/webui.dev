// /llms-full.txt: every page's Markdown in sidebar order, one file. Prerendered.
import { queryCollection } from '@nuxt/content/server'
import { llmsFull } from '#shared/llms'
import type { MarkdownPage } from '#shared/markdown'
import { markdownOf } from '../utils/markdown'
import { llmsIntro, siteOutline } from '../utils/outline'

const kindOf = (path: string) => (path.startsWith('/elements/') ? 'elements' : path.startsWith('/patterns/') ? 'patterns' : 'docs')

export default defineEventHandler(async (event) => {
  const site = useRuntimeConfig(event).public.site.url
  const paths = (await siteOutline(event)).flatMap((group) => group.pages.map((page) => page.path))
  const pages = []
  for (const path of paths) {
    const kind = kindOf(path)
    const page = await queryCollection(event, kind).path(path).first()
    if (page) pages.push({ path, markdown: await markdownOf(event, page as unknown as MarkdownPage, kind) }) // explicit: the three collections share these fields
  }
  setResponseHeader(event, 'content-type', 'text/plain; charset=utf-8')
  return llmsFull(site, llmsIntro, pages)
})
