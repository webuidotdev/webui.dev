// /llms.txt: the pages in sidebar order, each linked to its Markdown twin. Prerendered.
import { llmsIndex } from '#shared/llms'
import { llmsIntro, siteOutline } from '../utils/outline'

export default defineEventHandler(async (event) => {
  const site = useRuntimeConfig(event).public.site.url
  setResponseHeader(event, 'content-type', 'text/plain; charset=utf-8')
  return llmsIndex(site, llmsIntro, await siteOutline(event))
})
