// MCP: search every section of every page.
import { z } from 'zod'
import { useEvent } from 'nitropack/runtime'
import { queryCollectionSearchSections } from '@nuxt/content/server'
import { rankSections } from '#shared/search'

export default defineMcpTool({
  description:
    'Search the webui.dev documentation for a topic, an element, an attribute or a platform feature. Returns the best matching sections with their page path and a short excerpt; read a whole page with get-page.',
  inputSchema: {
    query: z.string().min(1).describe('Words to find, such as "sheet detents" or "form validation message".'),
  },
  annotations: { readOnlyHint: true, openWorldHint: false },
  handler: async ({ query }) => {
    const event = useEvent()
    const sections = (
      await Promise.all((['docs', 'elements', 'patterns'] as const).map((collection) => queryCollectionSearchSections(event, collection)))
    ).flat()
    return rankSections(sections, query).map((section) => ({
      path: section.id.split('#')[0],
      anchor: section.id,
      title: [...section.titles, section.title].join(' › '),
      excerpt: section.content.length > 400 ? `${section.content.slice(0, 400)}…` : section.content,
    }))
  },
})
