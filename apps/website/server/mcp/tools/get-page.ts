// MCP: one page as Markdown, the same text as its .md address.
import { z } from 'zod'
import { useEvent } from 'nitropack/runtime'
import { queryCollection } from '@nuxt/content/server'
import type { MarkdownPage } from '#shared/markdown'
import { markdownOf } from '../../utils/markdown'

export default defineMcpTool({
  description:
    'Read a webui.dev documentation page as Markdown: guides, an element reference (API, keyboard, platform support, when to use it) or a pattern with its code. Takes a path from list-pages or search-docs, such as "/elements/sheet-view".',
  inputSchema: {
    path: z.string().describe('The page path, such as "/guides/forms" or "/elements/combo-box".'),
  },
  annotations: { readOnlyHint: true, openWorldHint: false },
  handler: async ({ path }) => {
    const event = useEvent()
    const clean = `/${path.replace(/^https?:\/\/[^/]+/, '').replace(/^\/+|\/+$|\.md$/g, '')}`
    const kind = clean.startsWith('/elements/') ? 'elements' : clean.startsWith('/patterns/') ? 'patterns' : 'docs'
    const page = await queryCollection(event, kind).path(clean).first()
    if (!page) throw createError({ statusCode: 404, statusMessage: `No page at ${clean}. Use list-pages to see them.` })
    return markdownOf(event, page as unknown as MarkdownPage, kind) // explicit: the three collections share these fields
  },
})
