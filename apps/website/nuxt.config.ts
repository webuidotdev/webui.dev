// webui.dev: the documentation site. Nuxt 4 + Nuxt Content 3; the chrome dogfoods the design
// system (the CSS from source) through the webui.dev Nuxt module.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { codeTheme } from './shared/code-theme'
import { stripCodeNotation } from './shared/code-notation'
import { renderDiagrams } from './shared/diagrams'
import { addPackageVariants } from './shared/package-commands'

const root = fileURLToPath(new URL('../..', import.meta.url))

const jobIds = ['present', 'ask', 'offer', 'orient', 'focus', 'inform', 'manipulate', 'reveal', 'wait', 'permit']
/** `present-what-is-this` → `present`, in the page and in its table of contents. */
function shortenJobAnchors(nodes: unknown[], toc: { id: string; children?: { id: string }[] }[]) {
  const short = (id: unknown) => (typeof id === 'string' ? jobIds.find((job) => id.startsWith(`${job}-`)) : undefined)
  for (const node of nodes) {
    if (!Array.isArray(node)) continue
    const [tag, attributes] = node as [string, Record<string, unknown>]
    const job = /^h[2-4]$/.test(tag) ? short(attributes.id) : undefined
    if (job) attributes.id = job
  }
  for (const link of toc.flatMap((entry) => [entry, ...(entry.children ?? [])])) link.id = short(link.id) ?? link.id
}
const ui = join(root, 'packages/ui/dist')
const paths = {
  // Demo assets: the published package build, or the CSS build alone before elements exist.
  css: existsSync(join(ui, 'css/index.css')) ? join(ui, 'css') : join(root, 'packages/css/dist'),
  cdn: join(ui, 'cdn'),
  // Element metadata (manifest, tags, web-features digest) from `pnpm metadata`.
  generated: process.env.UI_GENERATED_DIR ? resolve(process.env.UI_GENERATED_DIR) : join(root, 'tooling/generated'),
  registry: join(root, 'registry/dist/r'),
  tokens: join(root, 'packages/tokens/dist'),
}

const inputs = [
  { file: join(paths.css, 'index.css'), what: 'the design system CSS (node packages/css/scripts/build.mjs)' },
  { file: join(paths.cdn, 'autoloader.js'), what: 'the element build (pnpm build:ui)' },
  { file: join(paths.tokens, 'tokens.meta.json'), what: 'the token catalog (node packages/tokens/scripts/build.mjs)' },
  { file: join(paths.registry, 'index.json'), what: 'the registry (node registry/scripts/build.mjs)' },
]
for (const { file, what } of inputs) {
  if (!existsSync(file)) console.warn(`[website] Missing ${what}. Pages that use it show a notice until it is built.`)
}

// Prerendered JSON: the registry and each pattern's standalone demo page.
const registryFiles = existsSync(paths.registry)
  ? readdirSync(paths.registry, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.json'))
  : []
const isPattern = (file: string) => {
  try {
    return JSON.parse(readFileSync(join(paths.registry, file), 'utf8'))?.meta?.type === 'registry:pattern'
  } catch {
    return false
  }
}
const patternNames = registryFiles
  .filter((file) => !file.includes('/') && file !== 'index.json' && isPattern(file))
  .map((file) => file.replace(/\.json$/, ''))

// Vercel: a request that prefers Markdown gets the page's .md twin (nitro.vercel below).
const markdownRoutes = [
  {
    src: `^/((?!api/|r/|ui/|_nuxt/|demos/|mcp|roadmap$|bundle$)[a-z0-9][a-z0-9/-]*?)/?$`,
    has: [{ type: 'header', key: 'accept', value: '(.*)text/markdown(.*)' }],
    dest: '/$1.md',
    headers: { vary: 'Accept', 'content-type': 'text/markdown; charset=utf-8' },
  },
  { src: `^/((?!api/|r/|ui/|_nuxt/|demos/|mcp)[a-z0-9][a-z0-9/-]*?)/?$`, headers: { vary: 'Accept' }, continue: true },
]

export default defineNuxtConfig({
  compatibilityDate: '2026-09-29',
  modules: ['@ui/nuxt', '@nuxt/content', 'nuxt-og-image', '@nuxtjs/mcp-toolkit'],

  // The docs as an MCP server at /mcp (server/mcp/tools): list, read and search pages, and get a
  // pattern's files. The one route that runs as a function; everything else is prerendered.
  mcp: { name: 'webui.dev', version: '1.0.0', route: '/mcp' },

  // Read by nuxt-og-image for absolute og:image URLs.
  site: { url: 'https://webui.dev', name: 'webui.dev' },

  // Social cards for docs, element and pattern pages (app/components/OgImage), rendered while
  // prerendering and served as static PNGs: no image function at runtime.
  ogImage: { zeroRuntime: true, defaults: { width: 1200, height: 630 } },
  devtools: { enabled: false },
  // Adds the view transition plugin; app.viewTransition below turns it on for every route.
  experimental: { viewTransition: true },

  // The webui.dev module: exact custom element tags, polyfills, the autoloader, hotkeys, tools
  // for AI agents and types. The site reads the CSS from source so edits show up live.
  elements: {
    css: '@ui/css/src/index.css',
    hotkeys: true,
    tools: true,
  },

  // Element and pattern pages are generated from these at startup (content.config.ts): restart the
  // dev server when the manifest is regenerated or the registry is rebuilt.
  watch: [join(paths.generated, 'custom-elements.json'), join(paths.registry, 'index.json')],

  css: [
    // Self-hosted variable faces for the type sets (app/utils/typefaces.ts); a face downloads only when used.
    '@fontsource-variable/geologica/index.css',
    '@fontsource-variable/martian-mono/wdth.css',
    '@fontsource-variable/geist/index.css',
    '@fontsource-variable/geist-mono/index.css',
    '@fontsource-variable/inter/index.css',
    '@fontsource-variable/jetbrains-mono/index.css',
    '@fontsource-variable/nunito/index.css',
    '~/assets/css/type.css',
    '~/assets/css/site.css', '~/assets/css/prose.css', '~/assets/css/code.css', '~/assets/css/components.css', '~/assets/css/home.css', '~/assets/css/depth.css'],
  // Stylesheets stay files: cacheable, and no 'unsafe-inline' for styles in a CSP.
  features: { inlineStyles: false },

  app: {
    // Client navigation crossfades the page through a view transition; Nuxt skips it under
    // reduced motion. The header and the sidebar keep their place (app/assets/css/site.css).
    viewTransition: true,
    head: {
      htmlAttrs: { lang: 'en', dir: 'ltr' },
      titleTemplate: '%s · webui.dev',
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        // Right after the viewport, as in the boilerplate: type follows the OS text size.
        { name: 'text-scale', content: 'scale', tagPriority: -13 },
        { name: 'description', content: 'A complete web-native UI library: design system, layouts, components, elements, patterns, forms, gestures and WebMCP, built on the latest web platform.' },
        { property: 'og:site_name', content: 'webui.dev' },
        { property: 'og:type', content: 'website' },
        { property: 'og:image', content: 'https://webui.dev/og-image.png' },
        { property: 'og:image:alt', content: 'webui.dev: extended HTML and CSS' },
        { name: 'twitter:card', content: 'summary_large_image' },
      ],
      link: [
        { rel: 'icon', href: '/favicon.ico', sizes: '32x32' },
        { rel: 'icon', href: '/icon.svg', type: 'image/svg+xml' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
        { rel: 'manifest', href: '/manifest.webmanifest' },
        { rel: 'alternate', type: 'application/atom+xml', title: 'webui.dev changelog', href: '/changelog.xml' },
        { rel: 'alternate', type: 'text/plain', title: 'Documentation for language models', href: '/llms.txt' },
      ],
    },
  },

  hooks: {
    // Shell blocks with npm commands get every package manager's version (nypm), and every block
    // loses its Shiki notation comments from the code it copies; ```mermaid blocks become SVG
    // diagrams (shared/diagrams.ts). All at build time.
    'content:file:afterParse'(context) {
      const content = context.content as { path?: string; body?: { value?: unknown[]; toc?: { links?: { id: string; children?: { id: string }[] }[] } } }
      const body = content.body
      // The ten jobs are linked as /method/jobs#<job> from every "When to use": their headings
      // ("Present: What is this?") answer to the job's id as well as to their full slug.
      if (content.path === '/method/jobs' && Array.isArray(body?.value)) shortenJobAnchors(body.value, body.toc?.links ?? [])
      if (Array.isArray(body?.value)) {
        renderDiagrams(body.value as never[], context.file?.id) // explicit: minimark nodes, untyped here
        stripCodeNotation(body.value)
        addPackageVariants(body.value)
      }
    },
  },

  content: {
    // Node's built-in SQLite (node:sqlite): no native addon to build.
    experimental: { sqliteConnector: 'native' },
    build: {
      markdown: {
        toc: { depth: 3, searchDepth: 2 },
        // Colors are CSS variables mapped to design tokens (shared/code-theme.ts, app/assets/css/code.css).
        highlight: {
          theme: { default: codeTheme },
          langs: ['html', 'css', 'js', 'ts', 'json', 'jsonc', 'vue', 'jsx', 'tsx', 'svelte', 'bash', 'shellscript', 'yaml', 'md', 'mdc', 'diff'],
        },
      },
    },
  },

  runtimeConfig: {
    public: {
      site: { url: 'https://webui.dev' },
    },
  },

  nitro: {
    // MCP tools read the request through useEvent().
    experimental: { asyncContext: true },
    publicAssets: [
      { dir: paths.css, baseURL: '/ui/css', maxAge: 60 * 60 },
      { dir: paths.cdn, baseURL: '/ui/cdn', maxAge: 60 * 60 },
    ],
    // Read by server routes: bundled into production builds, read live in development.
    serverAssets: [
      { baseName: 'generated', dir: paths.generated },
      { baseName: 'registry', dir: paths.registry },
      { baseName: 'tokens', dir: paths.tokens },
    ],
    prerender: {
      crawlLinks: true,
      routes: [
        '/',
        '/404.html',
        '/api/search.json',
        '/api/pages.json',
        '/sitemap.xml',
        '/llms.txt',
        '/llms-full.txt',
        '/changelog.xml',
        // The overview pages' Markdown (server/middleware/markdown.ts); content pages add their own.
        '/elements.md',
        '/patterns.md',
        ...registryFiles.map((file) => `/r/${file}`),
        ...patternNames.map((name) => `/demos/${name}`),
      ],
      failOnError: false,
    },
    // Vercel: a request that prefers Markdown (`Accept: text/markdown`, sent by coding agents) gets
    // the page's prerendered .md twin. These routes run before the filesystem, where a rewrite
    // can't reach a static file; Vary keeps caches from mixing the two.
    vercel: {
      config: {
        // explicit: Nitro types Build Output routes narrowly (no `has`, only cache-control headers)
        routes: markdownRoutes as never[],
      },
    },
  },

  routeRules: {
    '/r/**': { headers: { 'access-control-allow-origin': '*' } },
    // Demos opened in CodePen or StackBlitz load the design system and the elements from here.
    '/ui/**': { headers: { 'access-control-allow-origin': '*' } },
    // Framework setup moved out of Getting started, which covers the platform only.
    '/getting-started/frameworks': { redirect: { to: '/frameworks', statusCode: 301 } },
    '/getting-started/nuxt': { redirect: { to: '/frameworks/vue', statusCode: 301 } },
    // One depth design replaced the theme recipes.
    '/design-system/themes': { redirect: { to: '/design-system/depth', statusCode: 301 } },
  },

  vite: {
    // The monorepo links packages from outside the app root.
    server: { fs: { allow: [root] } },
  },

  typescript: {
    tsConfig: { compilerOptions: { noUncheckedIndexedAccess: true } },
  },
})
