// MCP: a pattern's files from the registry, ready to write into a project.
import { z } from 'zod'
import { readJsonAsset } from '../../utils/assets'

interface RegistryItem {
  name: string
  title?: string
  description?: string
  files?: { path: string; target?: string; content?: string }[]
  dependencies?: string[]
}

export default defineMcpTool({
  description:
    'Get a webui.dev pattern (a recipe of HTML, CSS and JS) from the registry with the content of each file and where `npx webui.dev add <name>` writes it. Pattern names are the last part of /patterns/<name> paths in list-pages.',
  inputSchema: {
    name: z.string().regex(/^[a-z\d-]+$/).describe('The pattern name, such as "alert-dialog".'),
  },
  annotations: { readOnlyHint: true, openWorldHint: false },
  handler: async ({ name }) => {
    const item = await readJsonAsset<RegistryItem>('registry', `${name}.json`)
    if (!item) throw createError({ statusCode: 404, statusMessage: `No pattern named ${name}.` })
    return {
      name: item.name,
      title: item.title,
      description: item.description,
      install: `npx webui.dev add ${item.name}`,
      dependencies: item.dependencies ?? [],
      files: (item.files ?? []).map((file) => ({ path: file.target ?? file.path, content: file.content ?? '' })),
    }
  },
})
