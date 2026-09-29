// Vite plugin that turns every packages/elements/<tag>/playground.html fragment into a page
// at /elements/<tag>/ (dev server and build), wrapped in the playground shell, and lists
// them on the index page. Elements are discovered, never listed by hand.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin, ViteDevServer } from 'vite'
import { discoverElements, root } from '../../tooling/scripts/lib/elements.mjs'

export interface Page {
  tag: string
  title: string
  summary: string
  fragment: string
}

const escape = (text: string) => text.replace(/[&<>"]/g, (char) => `&${{ '&': 'amp', '<': 'lt', '>': 'gt', '"': 'quot' }[char]};`)

/** The first sentence of the element README after its heading, for the index. */
function summary(readme: string | undefined) {
  if (!readme) return ''
  const lines = readFileSync(readme, 'utf8').split('\n')
  return lines.find((line) => line.trim() && !line.startsWith('#'))?.trim() ?? ''
}

export function discoverPages(includeTemplate = false): Page[] {
  const elements = discoverElements()
  if (includeTemplate) {
    const dir = join(root, 'packages/elements/_template')
    elements.push({ tag: 'example-element', dir, playground: join(dir, 'playground.html'), readme: join(dir, 'README.md') } as (typeof elements)[number])
  }
  return elements
    .filter((element) => element.playground)
    .map((element) => ({
      tag: element.tag,
      title: element.tag.replace(/-/g, ' ').replace(/^./, (char) => char.toUpperCase()),
      summary: summary(element.readme),
      fragment: element.playground!,
    }))
}

/** Which @ui/css to load: its source for fast iteration, else its build. */
export function cssEntry() {
  if (existsSync(join(root, 'packages/css/src/index.css'))) return '@ui/css/src/index.css'
  if (existsSync(join(root, 'packages/css/dist/index.css'))) return '@ui/css'
  return undefined
}

function shell(page: Page, defineModule: string) {
  const fragment = readFileSync(page.fragment, 'utf8')
  return `<!doctype html>
<html lang="en" dir="ltr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="color-scheme" content="light dark">
  <title>${escape(page.title)} · playground</title>
  <link rel="stylesheet" href="/src/playground.css">
  <script type="module">
    import { setup } from '/src/shell.ts'
    await setup(${JSON.stringify({ tag: page.tag })})
    await import(${JSON.stringify(defineModule)})
    document.documentElement.dataset.ready = ''
  </script>
</head>
<body>
  <header class="playground-bar" data-playground>
    <a href="../../">Playground</a>
    <strong>&lt;${escape(page.tag)}&gt;</strong>
  </header>
  <main id="main">
${fragment}
  </main>
</body>
</html>
`
}

const cssModule = 'virtual:playground/css'

export function pages({ template = false } = {}): Plugin {
  let playgroundRoot = ''
  let list: Page[] = []
  const pagePath = (tag: string) => join(playgroundRoot, 'elements', tag, 'index.html')
  const byPath = () => new Map(list.map((page) => [pagePath(page.tag), page]))
  const defineModule = (page: Page) =>
    page.tag === 'example-element' ? '@ui/elements/_template/define.ts' : `@ui/elements/${page.tag}/define.ts`

  return {
    name: 'ui:playground-pages',
    enforce: 'pre',
    config(config) {
      playgroundRoot = config.root ?? process.cwd()
      list = discoverPages(template)
      return {
        build: {
          rolldownOptions: {
            input: Object.fromEntries([['index', join(playgroundRoot, 'index.html')], ...list.map((page) => [page.tag, pagePath(page.tag)])]),
          },
        },
      }
    },
    resolveId(id) {
      if (id === cssModule) return `\0${cssModule}`
      return byPath().has(id) ? id : null
    },
    load(id) {
      // The design system entry, chosen once: `await loadCss()` in the page scripts.
      if (id === `\0${cssModule}`) {
        const entry = cssEntry()
        return entry ? `export default () => import(${JSON.stringify(entry)})` : 'export default async () => {}'
      }
      const page = byPath().get(id)
      return page ? shell(page, defineModule(page)) : null
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        if (!html.includes('<!-- elements -->')) return html
        const items = list.length
          ? list
              .map((page) => `<li><a href="./elements/${page.tag}/"><code>&lt;${escape(page.tag)}&gt;</code></a>${page.summary ? ` <span>${escape(page.summary)}</span>` : ''}</li>`)
              .join('\n      ')
          : '<li>No element has a playground.html yet. Copy packages/elements/_template to start one.</li>'
        return html.replace('<!-- elements -->', items).replace('<!-- count -->', String(list.length))
      },
    },
    configureServer(server: ViteDevServer) {
      // Serve /elements/<tag>/ from the fragments, through Vite's HTML pipeline.
      server.middlewares.use((request, response, next) => {
        const url = request.url?.split('?')[0] ?? ''
        const match = url.match(/^\/elements\/([a-z][a-z\d-]*)\/?(?:index\.html)?$/)
        const page = match && list.find((entry) => entry.tag === match[1])
        if (!page) return next()
        if (!url.endsWith('/') && !url.endsWith('.html')) {
          response.writeHead(301, { location: `${url}/` }).end()
          return
        }
        server
          .transformIndexHtml(`/elements/${page.tag}/index.html`, shell(page, defineModule(page)), request.originalUrl)
          .then((html) => {
            response.setHeader('content-type', 'text/html')
            response.end(html)
          })
          .catch(next)
      })
      // A new or removed playground.html changes the page list.
      server.watcher.add(join(root, 'packages/elements'))
      const refresh = (file: string) => {
        if (!file.endsWith('playground.html')) return
        list = discoverPages(template)
        server.ws.send({ type: 'full-reload' })
      }
      server.watcher.on('add', refresh)
      server.watcher.on('unlink', refresh)
      server.watcher.on('change', refresh)
    },
  }
}
