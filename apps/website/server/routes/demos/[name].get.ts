// A pattern's demo as a standalone page: /demos/<name>. Pattern previews and cards load it in a
// frame; the page's own ::demo runs the same files from the page. The document carries the demo
// runtime (shared/demo.ts): forms stay on the page, and a frame that lost its assets to a dev
// server restart tells its page, which loads it again.
import { demoDocument } from '#shared/demo'

interface RegistryItem {
  name: string
  title?: string
  files?: { path: string; content?: string }[]
  meta?: { type?: string }
}

export default defineEventHandler(async (event) => {
  const name = getRouterParam(event, 'name') ?? ''
  const item = /^[a-z\d-]+$/.test(name) ? await readJsonAsset<RegistryItem>('registry', `${name}.json`) : undefined
  if (!item || item.meta?.type !== 'registry:pattern') {
    throw createError({ statusCode: 404, message: `There is no pattern named “${name}”.` })
  }
  const code = (extension: string) =>
    (item.files ?? [])
      .filter((file) => file.path.endsWith(`.${extension}`) && file.content)
      .map((file) => file.content)
      .join('\n')
  setResponseHeader(event, 'content-type', 'text/html; charset=utf-8')
  // In development the registry changes under a running server: never serve a stale demo.
  if (import.meta.dev) setResponseHeader(event, 'cache-control', 'no-store')
  return demoDocument({
    title: item.title ?? name,
    files: { html: code('html'), css: code('css') || undefined, js: code('js') || undefined },
    fit: 'viewport',
    center: true,
    theme: 'default',
    dir: 'ltr',
    reducedMotion: false,
  })
})
