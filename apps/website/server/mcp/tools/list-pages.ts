// MCP: every page in sidebar order, with its Markdown address.
import { z } from 'zod'
import { useEvent } from 'nitropack/runtime'
import { siteOutline } from '../../utils/outline'

export default defineMcpTool({
  description:
    'List the webui.dev documentation pages in reading order: getting started, the method, guides, frameworks, elements, patterns and the design system. Returns each page title, path, description and the URL of its Markdown.',
  inputSchema: {
    section: z.string().optional().describe('Only this sidebar group, such as "Elements", "Patterns", "Guides" or "Method".'),
  },
  annotations: { readOnlyHint: true, openWorldHint: false },
  handler: async ({ section }) => {
    const event = useEvent()
    const site = useRuntimeConfig(event).public.site.url
    const groups = (await siteOutline(event)).filter((group) => !section || group.title.toLowerCase() === section.toLowerCase())
    return groups.map((group) => ({
      section: group.title,
      pages: group.pages.map((page) => ({ ...page, markdown: `${site}${page.path}.md` })),
    }))
  },
})
