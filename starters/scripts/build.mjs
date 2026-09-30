#!/usr/bin/env node
/**
 * Renders the nine starters (blank, site, app × html, vite, nuxt) from starters/src into
 * starters/<template>/<flavor>/, then checks each against the boilerplate rules.
 * The boilerplate head exists once, here, in the order of the plan (§7.1).
 * The app shell is also the app-shell pattern: its HTML, CSS and script are written to
 * registry/items/app-shell/ from the same sources (meta.json there is written by hand).
 *
 * Usage: node starters/scripts/build.mjs [--check]
 *   --check  renders in memory and fails when a committed starter or the app-shell pattern is
 *            out of date, or a starter is broken.
 */
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { checkProject } from './check.mjs'
import { renderImages } from './lib/icons.mjs'
import { hex, oklch } from './lib/image.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const src = join(root, 'src')
const patternDir = resolve(root, '..', 'registry', 'items', 'app-shell')
const { values: args } = parseArgs({ options: { check: { type: 'boolean' } } })

const site = {
  name: 'Example',
  url: 'https://example.com',
  lang: 'en',
  dir: 'ltr',
  // security.txt must expire within a year; `npx webui.dev new` moves it forward on every new project
  expires: '2027-09-28T00:00:00.000Z',
}

/** Colors of the default theme (packages/tokens): --color-bg-page is gray-1, the accent is accent-9. */
const colors = {
  page: oklch(0.993, 0.012 * 0.202, 262),
  pageDark: oklch(0.165, 0.012 * 0.6, 262),
  surface: oklch(1, 0, 0),
  border: oklch(0.9, 0.012 * 0.6, 262),
  line: oklch(0.93, 0.012 * 0.5, 262),
  accent: oklch(0.545, 0.2, 266),
  accentDark: oklch(0.72, 0.15, 266),
}

const cdn = {
  base: 'https://cdn.jsdelivr.net/npm/webui.dev@0/',
  css: 'dist/css/index.css',
  autoloader: 'dist/cdn/autoloader.js',
  polyfills: 'dist/cdn/polyfills.js',
}

const templates = {
  blank: {
    title: 'Blank',
    summary: 'The recommended HTML boilerplate with the design system CSS and nothing else.',
    pages: [
      { name: 'index', path: '/', title: site.name, description: 'A page on the recommended HTML boilerplate.' },
      { name: '404', notFound: true },
    ],
  },
  site: {
    title: 'Site',
    summary: 'A content site: landmarks, a skip link, search, prose, cross-document view transitions, prerendering on hover and a color scheme toggle that never flashes.',
    pages: [
      { name: 'index', path: '/', title: site.name, description: 'Notes on building calm, fast websites with the platform.' },
      { name: 'about', path: '/about.html', title: `About this site · ${site.name}`, description: 'What the starter includes and how to make it yours.' },
      { name: 'search', path: '/search.html', title: `Search · ${site.name}`, description: 'Search every page of the site.', noindex: true },
      { name: '404', notFound: true },
    ],
  },
  app: {
    title: 'App',
    summary: 'An installable app shell: a header with search, a sidebar that becomes a swipeable drawer below 64rem, a tab bar on phones that tucks away while you scroll, a command palette on ⌘K, toasts and settings in a sheet.',
    pages: [
      { name: 'index', path: '/', title: `Home · ${site.name}`, description: 'Your projects at a glance.' },
      { name: 'projects', path: '/projects.html', title: `Projects · ${site.name}`, description: 'Every project and its open tasks.' },
      { name: '404', notFound: true },
    ],
  },
}
const flavors = ['html', 'vite', 'nuxt']

const icons = {
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="m15.5 15.5 4 4"/>',
  settings: '<path d="M4 8h9m4 0h3M4 16h3m4 0h9"/><circle cx="15" cy="8" r="2"/><circle cx="9" cy="16" r="2"/>',
  home: '<path d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z"/>',
  folder: '<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  theme: '<circle cx="12" cy="12" r="7.5"/><path d="M12 4.5a7.5 7.5 0 0 1 0 15z" fill="currentColor"/>',
}

const read = path => readFile(join(src, path), 'utf8')
const themeScript = (await read('theme.js')).trim()
const speculationRules = (await read('speculation-rules.json')).trim()
JSON.parse(speculationRules)
const shellScript = (await read('shell.js')).trim()
const indent = (text, spaces) => text.split('\n').map(line => (line ? ' '.repeat(spaces) + line : line)).join('\n')

/** CSP hashes of the two inline scripts in <head>, as the pages render them (indented four spaces). */
const inlineHashes = [themeScript, speculationRules].map(text => scriptHash(`\n${indent(text, 4)}\n  `))

// ── markup ──────────────────────────────────────────────────────────────────

function pageInfo(template, page) {
  if (page.notFound) return { ...page, path: '/404.html', title: `Page not found · ${site.name}`, description: 'This page does not exist.' }
  return page
}

async function partial(template, page) {
  const file = page.notFound ? 'shared/404.html' : `${template}/${page.name}.html`
  let html = (await read(`pages/${file}`)).trim()
  const mainAttributes = { blank: '', site: ' class="site-main" tabindex="-1"', app: ' class="app-main" tabindex="-1"' }[template]
  html = html.replace('<main id="main">', `<main id="main"${mainAttributes}>`)
  return html
}

async function body(template, page, flavor) {
  let main = await partial(template, page)
  main = main.replace('%edit%', {
    html: '<code>index.html</code> and <code>styles.css</code>',
    vite: '<code>index.html</code> and <code>src/styles.css</code>',
    nuxt: '<code>app/pages/index.vue</code> and <code>app/assets/css/styles.css</code>',
  }[flavor])
  if (template === 'blank') return main
  let shell = (await read(`shells/${template}.html`)).trim()
  // the page's own links in the shell (navigation, tab bar) are marked as current
  if (page.path) shell = shell.replace(new RegExp(`<a (class="[^"]*" )?href="${page.path.replace('.', '\\.')}">`, 'g'), (tag, cls = '') => cls.includes('site-name') || cls.includes('app-name') ? tag : `<a ${cls}href="${page.path}" aria-current="page">`)
  const marker = /^([ \t]*)<!-- page -->$/m.exec(shell)
  return shell.replace(marker[0], indent(main, marker[1].length))
}

/** `%icon:name%` draws an icon; `%option-icon:name%` is the icon part of a listbox option. */
function withIcons(html) {
  return html.replace(/%(icon|option-icon):(\w+)%/g, (_, kind, name) => {
    if (!icons[name]) throw new Error(`Unknown icon "${name}"`)
    return `<svg class="icon"${kind === 'option-icon' ? ' data-part="icon"' : ''} viewBox="0 0 24 24" fill="none" aria-hidden="true">${icons[name]}</svg>`
  })
}

function head(template, flavor, page) {
  const viewport = `width=device-width, initial-scale=1, viewport-fit=cover${template === 'app' ? ', interactive-widget=resizes-content' : ''}`
  const lines = [
    '<meta charset="utf-8">',
    `<meta name="viewport" content="${viewport}">`,
    '<meta name="color-scheme" content="light dark">',
    '<meta name="text-scale" content="scale">',
    `<title>${page.title}</title>`,
    `<script>\n${indent(themeScript, 2)}\n</script>`,
  ]
  if (flavor === 'html') {
    lines.push(
      `<link rel="stylesheet" href="${cdn.base}${cdn.css}">`,
      '<link rel="stylesheet" href="/styles.css">',
      `<link rel="modulepreload" href="${cdn.base}${cdn.autoloader}">`,
    )
    if (template === 'app') lines.push(`<script type="module" src="${cdn.base}${cdn.polyfills}"></script>`)
    lines.push(`<script type="module" src="${cdn.base}${cdn.autoloader}"></script>`)
    if (template !== 'blank') lines.push('<script type="module" src="/shell.js"></script>')
  } else {
    lines.push('<link rel="stylesheet" href="/src/styles.css">', '<script type="module" src="/src/main.js"></script>')
  }
  lines.push(`<script type="speculationrules">\n${indent(speculationRules, 2)}\n</script>`)
  lines.push(`<meta name="description" content="${page.description}">`)
  if (page.notFound || page.noindex) lines.push('<meta name="robots" content="noindex">')
  if (!page.notFound) lines.push(`<link rel="canonical" href="${site.url}${page.path}">`)
  lines.push(
    '<link rel="icon" href="/favicon.ico" sizes="32x32">',
    '<link rel="icon" href="/icon.svg" type="image/svg+xml">',
    '<link rel="apple-touch-icon" href="/apple-touch-icon.png">',
    '<link rel="manifest" href="/manifest.webmanifest">',
    `<meta name="theme-color" content="${hex(colors.page)}" media="(prefers-color-scheme: light)">`,
    `<meta name="theme-color" content="${hex(colors.pageDark)}" media="(prefers-color-scheme: dark)">`,
  )
  if (!page.notFound) {
    lines.push(
      '<meta property="og:type" content="website">',
      `<meta property="og:url" content="${site.url}${page.path}">`,
      `<meta property="og:title" content="${page.title}">`,
      `<meta property="og:description" content="${page.description}">`,
      `<meta property="og:image" content="${site.url}/og-image.png">`,
      `<meta property="og:image:alt" content="The ${site.name} icon">`,
      '<meta name="twitter:card" content="summary_large_image">',
    )
  }
  lines.push('<link rel="stylesheet" href="/print.css" media="print">')
  if (template !== 'blank') lines.push('<link rel="expect" href="#main" blocking="render">')
  return lines.map(line => indent(line, 2)).join('\n')
}

async function htmlPage(template, flavor, page) {
  return [
    '<!doctype html>',
    `<html lang="${site.lang}" dir="${site.dir}" class="no-js">`,
    '<head>',
    head(template, flavor, page),
    '</head>',
    '<body>',
    indent(withIcons(await body(template, page, flavor)), 2),
    '</body>',
    '</html>',
    '',
  ].join('\n')
}

// ── companion files ─────────────────────────────────────────────────────────

function manifest(template) {
  return `${JSON.stringify({
    id: '/',
    name: site.name,
    short_name: site.name,
    description: templates[template].summary,
    lang: site.lang,
    dir: site.dir,
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: hex(colors.page),
    theme_color: hex(colors.page),
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-mask.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    screenshots: [
      { src: '/screenshot-wide.png', sizes: '1280x720', type: 'image/png', form_factor: 'wide', label: `${site.name} on a wide screen` },
      { src: '/screenshot-narrow.png', sizes: '720x1280', type: 'image/png', form_factor: 'narrow', label: `${site.name} on a phone` },
    ],
  }, null, 2)}\n`
}

function routes(template, flavor) {
  return templates[template].pages
    .filter(page => !page.notFound && !page.noindex)
    .map(page => (flavor === 'nuxt' ? page.path.replace(/\.html$/, '') : page.path))
}

function sitemap(template, flavor) {
  const urls = routes(template, flavor).map(path => `  <url>\n    <loc>${site.url}${path}</loc>\n  </url>`)
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`
}

const robots = `# Every crawler may read every page. Add Disallow lines for anything private.
User-agent: *
Allow: /

Sitemap: ${site.url}/sitemap.xml
`

const securityTxt = `# Where to report security issues (RFC 9116). Replace the contact; keep Expires within a year.
Contact: mailto:security@example.com
Expires: ${site.expires}
Preferred-Languages: en
Canonical: ${site.url}/.well-known/security.txt
`

function scriptHash(text) {
  return `'sha256-${createHash('sha256').update(text).digest('base64')}'`
}

function headersFile(flavor, hashes) {
  const scripts = ['\'self\'', ...hashes]
  const styles = ['\'self\'']
  if (flavor === 'html') {
    scripts.push(cdn.base)
    styles.push(cdn.base)
  }
  const policy = [
    'default-src \'self\'',
    `script-src ${scripts.join(' ')}`,
    `style-src ${styles.join(' ')}`,
    'img-src \'self\' data:',
    'object-src \'none\'',
    'base-uri \'none\'',
    'form-action \'self\'',
    'frame-ancestors \'self\'',
    'upgrade-insecure-requests',
  ].join('; ')
  const note = {
    html: '# The two script hashes match the inline scripts: the color-scheme script and the speculation rules.\n# Change a script and its hash must change too; `npx webui.dev new` computes them when it creates the project.\n# (A hash, not \'inline-speculation-rules\': browsers ignore that keyword once a policy has hashes.)',
    vite: '# The two script hashes match the inline scripts: the color-scheme script and the speculation rules.\n# `vite build` refreshes them in dist/_headers. (A hash, not \'inline-speculation-rules\': browsers ignore\n# that keyword once a policy has hashes.)',
    nuxt: '# `nuxt generate` adds the hashes of the inline scripts (the color-scheme script and Nuxt\'s config)\n# to script-src in .output/public/_headers.',
  }[flavor]
  const cache = { html: '', vite: '\n# Hashed build output never changes.\n/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n', nuxt: '\n# Hashed build output never changes.\n/_nuxt/*\n  Cache-Control: public, max-age=31536000, immutable\n' }[flavor]
  return `# Security and caching headers for static hosts that read a _headers file.
# On other hosts, set the same headers in the server or CDN configuration.
${note}
# HSTS: on a new domain start with max-age=300 and raise it once HTTPS works everywhere.

/*
  Content-Security-Policy: ${policy}
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
  Cross-Origin-Opener-Policy: same-origin-allow-popups
${cache}`
}

async function stylesFor(template) {
  if (template === 'blank') return read('styles/blank.css')
  return `${(await read('styles/shared.css')).trimEnd()}\n${await read(`styles/${template}.css`)}`
}

// ── flavors ─────────────────────────────────────────────────────────────────

async function htmlFlavor(template, images) {
  const files = {}
  for (const page of templates[template].pages.map(entry => pageInfo(template, entry))) {
    files[`${page.name}.html`] = await htmlPage(template, 'html', page)
  }
  files['styles.css'] = await stylesFor(template)
  if (template !== 'blank') files['shell.js'] = `${shellScript}\n\nsetup()\n`
  Object.assign(files, companions(template, 'html', images, ''))
  files['_headers'] = headersFile('html', inlineHashes)
  return files
}

async function viteFlavor(template, images) {
  const files = {}
  const pages = templates[template].pages.map(page => pageInfo(template, page))
  for (const page of pages) files[`${page.name}.html`] = await htmlPage(template, 'vite', page)
  files['src/styles.css'] = `@import "webui.dev/css";\n\n${await stylesFor(template)}`
  files['src/main.js'] = [
    template === 'app' ? '// Invoker commands, dialog closedby and interest invokers where the browser lacks them.\nimport \'webui.dev/polyfills\'' : '',
    '// Defines each custom element the first time it appears on a page.\nimport \'webui.dev/autoloader\'',
    template === 'blank' ? '' : 'import { setup } from \'./shell.js\'\n\nsetup()',
  ].filter(Boolean).join('\n') + '\n'
  if (template !== 'blank') files['src/shell.js'] = `${shellScript}\n`
  Object.assign(files, companions(template, 'vite', images, 'public/'))
  files['public/_headers'] = headersFile('vite', inlineHashes)
  files['vite.config.js'] = (await read('vite.config.js')).replace('%pages%', pages.map(page => `'${page.name}.html'`).join(', '))
  files['package.json'] = `${JSON.stringify({
    name: `${template}-vite`,
    private: true,
    type: 'module',
    scripts: { dev: 'vite', build: 'vite build', preview: 'vite preview' },
    dependencies: { 'webui.dev': 'latest' },
    devDependencies: { vite: '^8.3.1' },
  }, null, 2)}\n`
  files['_gitignore'] = 'node_modules/\ndist/\n.DS_Store\n'
  return files
}

/** Converts page markup to a Vue template: internal links become NuxtLink, routes lose .html. */
function toVue(html) {
  return html
    .replace(/<a ((?:class="[^"]*" )?)href="(\/[^"]*)"(?: aria-current="page")?>([\s\S]*?)<\/a>/g, (_, cls, href, inner) => `<NuxtLink ${cls}to="${href.replace(/\.html$/, '')}">${inner}</NuxtLink>`)
    .replace(/(action|data-href)="(\/[^"]*)\.html"/g, '$1="$2"')
}

function nuxtHead(template, page) {
  const meta = [
    `      description: '${page.description.replace(/'/g, '\\\'')}',`,
    `      ogTitle: '${page.title.replace(/'/g, '\\\'')}',`,
    `      ogDescription: '${page.description.replace(/'/g, '\\\'')}',`,
    `      ogUrl: '${site.url}${page.path.replace(/\.html$/, '')}',`,
  ]
  return `<script setup lang="ts">
useSeoMeta({
  title: '${page.title.replace(/'/g, '\\\'')}',
${meta.map(line => line.slice(4)).join('\n')}
})
useHead({ link: [{ rel: 'canonical', href: '${site.url}${page.path.replace(/\.html$/, '')}' }] })
</script>
`
}

async function nuxtFlavor(template, images) {
  const files = {}
  const hasShell = template !== 'blank'
  const pages = templates[template].pages.map(page => pageInfo(template, page))

  files['nuxt.config.ts'] = nuxtConfig(template)
  files['app/app.vue'] = hasShell
    ? '<template>\n  <NuxtLayout>\n    <NuxtPage />\n  </NuxtLayout>\n</template>\n'
    : '<template>\n  <NuxtPage />\n</template>\n'

  if (hasShell) {
    const shell = withIcons(toVue((await read(`shells/${template}.html`)).trim()))
    const marker = /^([ \t]*)<!-- page -->$/m.exec(shell)
    const layout = shell.replace(marker[0], `${marker[1]}<slot />`)
    files['app/layouts/default.vue'] = `<template>\n${indent(layout, 2)}\n</template>\n`
  }

  for (const page of pages.filter(entry => !entry.notFound)) {
    if (template === 'site' && page.name === 'search') {
      files['app/pages/search.vue'] = await read('nuxt/search.vue')
      continue
    }
    const main = toVue(withIcons((await partial(template, page)).replace('%edit%', '<code>app/pages/index.vue</code> and <code>app/assets/css/styles.css</code>')))
    files[`app/pages/${page.name}.vue`] = `${nuxtHead(template, page)}\n<template>\n${indent(main, 2)}\n</template>\n`
  }

  const notFound = (await partial(template, { notFound: true }))
    .replace('<h1>Page not found</h1>', '<h1>{{ notFound ? \'Page not found\' : \'Something went wrong\' }}</h1>')
    .replace('<p>The page you asked for does not exist or has moved.</p>', '<p>{{ notFound ? \'The page you asked for does not exist or has moved.\' : \'Try again in a moment.\' }}</p>')
    .replace('<a href="/">Go to the home page</a>', '<a href="/" @click.prevent="clearError({ redirect: \'/\' })">Go to the home page</a>')
  files['app/error.vue'] = `<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{ error: NuxtError }>()
const notFound = computed(() => props.error.statusCode === 404)

useSeoMeta({
  title: () => \`\${notFound.value ? 'Page not found' : 'Something went wrong'} · ${site.name}\`,
  description: 'This page does not exist.',
  robots: 'noindex',
})
</script>

<template>
${indent(hasShell ? `<NuxtLayout>\n${indent(notFound, 2)}\n</NuxtLayout>` : notFound, 2)}
</template>
`

  files['app/assets/css/styles.css'] = hasShell
    ? `${await stylesFor(template)}\n/* Nuxt renders the app inside #__nuxt; its children lay out as if they were in <body>. */\n#__nuxt {\n  display: contents;\n}\n`
    : await stylesFor(template)

  files['app/plugins/color-scheme.server.ts'] = `/**
 * Rendered on the server only. The inline script in <head> rewrites these tags when a light or
 * dark choice is stored, and the client must not reset them during hydration.
 */
export default defineNuxtPlugin(() => {
  useHead({
    htmlAttrs: { class: 'no-js' },
    meta: [
      // right after the viewport: the color scheme decides the first paint
      { name: 'color-scheme', content: 'light dark', tagPriority: -14 },
      { name: 'theme-color', content: '${hex(colors.page)}', media: '(prefers-color-scheme: light)' },
      { name: 'theme-color', content: '${hex(colors.pageDark)}', media: '(prefers-color-scheme: dark)' },
    ],
  })
})
`
  if (hasShell) {
    files['app/plugins/shell.client.ts'] = await read('nuxt/shell.client.ts')
    files['app/lib/shell.js'] = `${shellScript}\n`
  }
  files['modules/security-headers.ts'] = await read('nuxt/security-headers.ts')

  Object.assign(files, companions(template, 'nuxt', images, 'public/'))
  files['public/_headers'] = headersFile('nuxt', [])
  files['package.json'] = `${JSON.stringify({
    name: `${template}-nuxt`,
    private: true,
    type: 'module',
    scripts: { dev: 'nuxt dev', build: 'nuxt build', generate: 'nuxt generate', preview: 'nuxt preview', postinstall: 'nuxt prepare' },
    dependencies: { 'nuxt': '^4.5.2', 'vue': '^3.5.43', 'vue-router': '^5.3.1', 'webui.dev': 'latest' },
  }, null, 2)}\n`
  files['tsconfig.json'] = await read('nuxt/tsconfig.json')
  files['_gitignore'] = 'node_modules/\n.nuxt/\n.output/\n.data/\ndist/\n.DS_Store\n'
  return files
}

function nuxtConfig(template) {
  const quote = text => `'${text.replace(/\\/g, '\\\\').replace(/'/g, '\\\'')}'`
  const home = templates[template].pages[0]
  return `// The head mirrors the HTML boilerplate. Unhead orders it the capo way: charset, viewport,
// title, the critical inline script, stylesheets, preloads, module scripts, then the rest.
// The color-scheme and theme-color metas and the no-js class are rendered on the server only
// (app/plugins/color-scheme.server.ts) so the client never resets a stored choice.
const colorSchemeScript = \`${themeScript.replace(/`/g, '\\`').replace(/\$\{/g, '\\${')}\`

export default defineNuxtConfig({
  compatibilityDate: '2026-09-29',
  modules: ['webui.dev/nuxt', './modules/security-headers'],
  css: ['~/assets/css/styles.css'],
  // stylesheets stay files, so the CSP needs no 'unsafe-inline' for styles
  features: { inlineStyles: false },
${template === 'blank' ? '' : '  // same-document view transitions between pages (Chromium, Safari, Firefox 144+)\n  experimental: { viewTransition: true },\n'}  vue: {
    compilerOptions: {
      // <search> is a native element that Vue's compiler does not list yet
      isCustomElement: tag => tag === 'search',
    },
  },
  app: {
    head: {
      htmlAttrs: { lang: '${site.lang}', dir: '${site.dir}' },
      title: ${quote(home.title)},
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover${template === 'app' ? ', interactive-widget=resizes-content' : ''}' },
        { name: 'text-scale', content: 'scale', tagPriority: -13 },
        { name: 'description', content: ${quote(home.description)} },
        { property: 'og:type', content: 'website' },
        { property: 'og:image', content: '${site.url}/og-image.png' },
        { property: 'og:image:alt', content: 'The ${site.name} icon' },
        { name: 'twitter:card', content: 'summary_large_image' },
      ],
      link: [
        { rel: 'icon', href: '/favicon.ico', sizes: '32x32' },
        { rel: 'icon', href: '/icon.svg', type: 'image/svg+xml' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
        { rel: 'manifest', href: '/manifest.webmanifest' },
        { rel: 'stylesheet', href: '/print.css', media: 'print', tagPriority: 100 },
      ],
      script: [{ innerHTML: colorSchemeScript, tagPriority: 'critical' }],
    },
  },
  // Speculation rules are left out: the router navigates in place, and links prefetch on their own.
})
`
}

function companions(template, flavor, images, prefix) {
  const files = {}
  for (const [name, data] of Object.entries(images)) files[`${prefix}${name}`] = data
  files[`${prefix}print.css`] = printCss
  files[`${prefix}manifest.webmanifest`] = manifest(template)
  files[`${prefix}robots.txt`] = robots
  files[`${prefix}sitemap.xml`] = sitemap(template, flavor)
  files[`${prefix}.well-known/security.txt`] = securityTxt
  return files
}

const printCss = await read('print.css')

// ── the app-shell pattern ───────────────────────────────────────────────────

const patternCss = `/*
  App shell: the layout of the app starter. A header with search; a sidebar from 64rem that is a
  drawer below it; the content in a scroll area whose direction tucks the phone tab bar into its
  icons; a command palette on ⌘K; settings in a sheet; toasts. The element skins draw the drawer,
  the sheet, the palette's list, the toasts and the hints; this file lays out the page around them.

    .app-shell       one screen tall (100dvh): header, sidebar, content and the tab bar on phones
    .app-content     the <scroll-area> the page scrolls in; <main id="main"> is inside it
    .app-sidebar     the navigation from 64rem; #drawer holds the same links below it
    .tab-bar         phones only; links and buttons with .tab-bar-item
    #command-palette a <dialog> around <combo-box inline>; #settings a <dialog> around <sheet-view>
*/
`

const patternScriptHeader = `/**
 * App shell: closes the drawer when a link in it is followed, runs what is chosen in the command
 * palette (data-href opens a page, data-dialog opens that dialog, data-action runs an action),
 * opens the palette on ⌘K or Ctrl+K, confirms "Create project" with a toast, and keeps the theme
 * toggle and the keyboard inset. Each feature looks for its markup. With a client-side router,
 * pass its navigation to setup({ navigate }) at the end of this file.
 */
`

/** The pattern's script: the shell script without the site's search, run once. */
function patternScript(source) {
  let text = source
  const edits = [
    [/^\/\*\*[\s\S]*?\*\/\n/, patternScriptHeader],
    [/\n\/\*\* Site search:[\s\S]*?\n}\n/, '\n'],
    ['  if (search) setupSearchResults()\n', ''],
    [' * `search: false` leaves the search page to a framework that renders the results itself.\n', ''],
    ['{ search = true, navigate', '{ navigate'],
    [/^export (async )?function /gm, '$1function '],
  ]
  for (const [pattern, replacement] of edits) {
    const next = text.replace(pattern, replacement)
    if (next === text) throw new Error(`The app-shell script no longer matches ${pattern}; update patternScript() in starters/scripts/build.mjs`)
    text = next
  }
  return `${text.trimEnd()}\n\nsetup()\n`
}

/** The app shell as a pattern: the home page's body, the styles in ui.components, the script. */
async function appShellPattern() {
  const home = templates.app.pages[0]
  const plainLinks = text => text.replace(/(href|data-href)="(\/[^"]*)\.html"/g, '$1="$2"')
  const shared = (await read('styles/shared.css')).replace(/^\/\*[\s\S]*?\*\/\n+/, '')
  const styles = `${shared.trimEnd()}\n\n${(await read('styles/app.css')).trimEnd()}`
  return {
    'app-shell.html': `${plainLinks(withIcons(await body('app', home, 'html')))}\n`,
    'app-shell.css': `${patternCss}@layer ui.components {\n${indent(styles, 2)}\n}\n`,
    'app-shell.js': patternScript(shellScript),
  }
}

// ── README ──────────────────────────────────────────────────────────────────

function readme(template, flavor) {
  const t = templates[template]
  const flavorName = { html: 'HTML', vite: 'Vite', nuxt: 'Nuxt' }[flavor]
  const pub = flavor === 'html' ? '' : 'public/'
  const pages = t.pages.map(page => (page.notFound ? '404' : page.name))
  const run = {
    html: `No build step. Serve the folder with any static file server and open it:

\`\`\`sh
npx serve .
\`\`\`

The design system and the element autoloader load from the CDN (\`https://cdn.jsdelivr.net/npm/webui.dev@…\`). To serve them yourself, create the project with \`npx webui.dev new <dir> --flavor html --vendor\`: the package files go to \`vendor/\` and the pages and the CSP point there.`,
    vite: `\`\`\`sh
npm install
npm run dev       # development server
npm run build     # static files in dist/
npm run preview   # serve dist/
\`\`\``,
    nuxt: `\`\`\`sh
npm install
npm run dev        # development server
npm run generate   # prerendered static site in .output/public/
npm run build      # server build in .output/
\`\`\``,
  }[flavor]

  const files = {
    html: [
      [pages.map(name => `\`${name}.html\``).join(', '), 'Pages. Each has the full boilerplate head (below).'],
      ['`styles.css`', 'Your styles, after the design system. Unlayered rules always win over `@layer ui.*`.'],
      ...(template === 'blank' ? [] : [['`shell.js`', 'Progressive enhancement: the theme toggle' + (template === 'site' ? ' and search filtering' : ', closing the drawer on navigation, the command palette\'s actions, the "Project created" toast and the keyboard inset') + '. Every feature checks for its markup.']]),
    ],
    vite: [
      [pages.map(name => `\`${name}.html\``).join(', '), 'Pages (a multi-page app: every page is an entry in `vite.config.js`).'],
      ['`src/styles.css`', 'Imports `webui.dev/css`, then your styles. Unlayered rules always win over `@layer ui.*`.'],
      ['`src/main.js`', `Loads the element autoloader${template === 'app' ? ', the polyfills' : ''}${template === 'blank' ? '' : ' and the shell enhancements'}.`],
      ...(template === 'blank' ? [] : [['`src/shell.js`', 'Progressive enhancement; every feature checks for its markup.']]),
      ['`vite.config.js`', 'Lists the pages, keeps `<head>` in order after Vite adds its tags, and refreshes the CSP hashes in `dist/_headers`.'],
    ],
    nuxt: [
      ['`nuxt.config.ts`', 'The boilerplate head in `app.head`, the `webui.dev/nuxt` module (the CSS, the element autoloader and the polyfills) and the security headers module.'],
      ['`app/pages/`', 'Pages; each sets its title, description, canonical and Open Graph tags.'],
      ...(template === 'blank' ? [] : [['`app/layouts/default.vue`', 'The shell: skip link, header, navigation' + (template === 'site' ? ', footer' : ', tab bar and dialogs') + '.']]),
      ['`app/error.vue`', 'The 404 page (and other errors), in the same shell.'],
      ['`app/plugins/color-scheme.server.ts`', 'The `no-js` class and the color-scheme and theme-color metas, server-rendered only so hydration never resets a stored choice.'],
      ...(template === 'blank' ? [] : [['`app/plugins/shell.client.ts`, `app/lib/shell.js`', 'Progressive enhancement, and focus moves to `<main>` after each navigation.']]),
      ['`modules/security-headers.ts`', 'After `nuxt generate`, adds the hashes of the inline scripts to the CSP in `_headers`.'],
    ],
  }[flavor]

  const companionsTable = [
    [`\`${pub}favicon.ico\``, '32×32, for browsers and tools that ask for /favicon.ico.'],
    [`\`${pub}icon.svg\``, 'The scalable icon, with its own dark-mode style.'],
    [`\`${pub}apple-touch-icon.png\``, '180×180 with an opaque background for iOS home screens.'],
    [`\`${pub}icon-192.png\`, \`${pub}icon-512.png\`, \`${pub}icon-mask.png\``, 'Manifest icons; the maskable one keeps the mark inside the safe zone.'],
    [`\`${pub}og-image.png\``, '1200×630 image for link previews.'],
    [`\`${pub}screenshot-wide.png\`, \`${pub}screenshot-narrow.png\``, 'Screenshots for the richer install dialog. Replace them with real ones.'],
    [`\`${pub}manifest.webmanifest\``, 'Makes the site installable: id, start URL, scope, `display: standalone`, colors, icons, screenshots.'],
    [`\`${pub}robots.txt\`, \`${pub}sitemap.xml\``, 'Crawling rules and the list of pages.'],
    [`\`${pub}.well-known/security.txt\``, 'Where to report vulnerabilities (RFC 9116).'],
    [`\`${pub}_headers\``, 'Security headers and caching for hosts that read `_headers`.'],
    [`\`${pub}print.css\``, 'Print styles, loaded with `media="print"` so they never block rendering.'],
  ]

  const table = rows => ['| File | What it does |', '| --- | --- |', ...rows.map(([a, b]) => `| ${a} | ${b} |`)].join('\n')

  const headSteps = flavor === 'nuxt'
    ? `\`nuxt.config.ts\` mirrors the boilerplate in \`app.head\`, and Unhead sorts the tags the capo.js way. Two deliberate touches keep the plan's order: the color-scheme and text-scale metas get a priority that places them right after the viewport, and the inline script gets \`tagPriority: 'critical'\`. Speculation rules are left out because the router navigates without loading documents; cross-page transitions use \`experimental.viewTransition\`.`
    : `Every page's \`<head>\` follows the same order (capo.js, with the color-scheme metas pulled forward on purpose):

1. \`<meta charset="utf-8">\`, then the viewport: \`width=device-width, initial-scale=1, viewport-fit=cover\`${template === 'app' ? ' and `interactive-widget=resizes-content` (the on-screen keyboard resizes the layout in Chromium and Firefox on Android; Safari ignores it)' : ''}. Zoom is never disabled.
2. \`<meta name="color-scheme" content="light dark">\`, early because it decides the first paint.
3. \`<meta name="text-scale" content="scale">\`: text follows the system text size (Chromium 146+). Type is sized in rem, so test at 200%.
4. \`<title>\`.
5. An inline classic script: \`no-js\` becomes \`js\` on \`<html>\`, and a stored \`light\` or \`dark\` choice (localStorage key \`color-scheme\`) rewrites the color-scheme and theme-color metas before the first paint. The CSS follows the system by default, so the page themes correctly even if the script fails.
6. The stylesheet${flavor === 'html' ? 's: the design system from the CDN, then yours' : ''}.
7. ${flavor === 'html' ? '`modulepreload` for the element autoloader, then the module scripts' : 'The module script; Vite adds `modulepreload` for its chunks'} (module scripts are deferred by default).
8. \`<script type="speculationrules">\`: links prerender when the pointer rests on them (moderate eagerness, Chromium). Add \`data-no-prerender\` or \`rel="nofollow"\` to links that must not prerender.
9. Everything else: description, canonical, icons, manifest, \`theme-color\` per color scheme, Open Graph, the print stylesheet${template === 'blank' ? '' : ', and `<link rel="expect" href="#main" blocking="render">` so a cross-page transition waits for the content'}.

Left out on purpose: \`X-UA-Compatible\`, \`shrink-to-fit\`, \`msapplication-*\`, \`mask-icon\`, \`apple-mobile-web-app-capable\` (the manifest covers it), a content-type \`http-equiv\`, \`type="text/javascript"\`, \`nomodule\`, \`rel="prerender"\`, a referrer meta, a CSP meta (headers only) and keywords.`

  const elements = template === 'app' ? `
## Elements

The shell is plain HTML; five elements add what the platform doesn't do yet. ${flavor === 'nuxt' ? 'The `webui.dev/nuxt` module defines each one after hydration, the first time it appears.' : flavor === 'vite' ? '`webui.dev/autoloader` defines each one the first time it appears.' : 'The autoloader from the CDN defines each one the first time it appears.'}

| Element | Where | What it adds |
| --- | --- | --- |
| \`<sheet-view side="start">\` | the navigation drawer below 64rem | slides in from the start edge, follows the finger and swipes back to close |
| \`<sheet-view detents="medium large">\` | the settings sheet | rests at half height, drags up to full height and down to close; the grabber moves it from the keyboard |
| \`<combo-box inline>\` | the command palette (⌘K or Ctrl+K) | filters pages and actions as you type, with keywords ("preferences" finds Settings), groups, arrow keys and Enter |
| \`<scroll-area>\` | the content | reports the scroll direction, so the tab bar on phones tucks into its icons while you scroll down |
| \`<toast-region>\` | the end of \`<body>\` | confirms actions such as "Project created", politely announced; Alt+T moves focus to it |
| \`<hint-popover>\` | the icon buttons | names each one on hover, keyboard focus or a long press |

To add a command, add a \`role="option"\` to the palette with \`data-href\` (a page), \`data-dialog\` (the id of a dialog to open) or \`data-action\` (handled in \`${flavor === 'html' ? 'shell.js' : flavor === 'vite' ? 'src/shell.js' : 'app/lib/shell.js'}\`), and \`data-keywords\` for other words that should find it. To confirm an action, call \`toast({ title, description, type })\` from the same file.
` : ''

  const shellNotes = {
    blank: '',
    site: `
## Behavior

- A skip link is the first focusable element; header, navigation, search, main and footer are landmarks.
- Search works without JavaScript (the search page lists every page); with it, the list filters to the query.
- The theme toggle in the footer has two states, like the platform: follow the device, or pin the opposite scheme. The choice survives reloads without a flash.
`,
    app: `
## Behavior

- A skip link is the first focusable element. \`<main id="main" tabindex="-1">\`${flavor === 'nuxt' ? ' receives focus after each client-side navigation, and the content scrolls back to the top.' : ' is the skip link target.'}
- From 64rem the navigation is a sidebar. Below it, the menu button opens the same links in a modal drawer (\`<dialog>\` with \`<sheet-view side="start">\`): the rest of the page is inert, Escape, a tap outside or a swipe back closes it, and following a link closes it too.
- On phones a floating tab bar holds the main destinations, with safe-area padding; the header keeps only the menu and the title. The bar shrinks to its icons while the content scrolls down and comes back when you scroll up, reach the end or move keyboard focus into it.
- ⌘K or Ctrl+K opens the command palette; it opens without animation because it is used many times a day.
- Modal tasks use \`<dialog>\` with \`command="show-modal"\`; \`closedby="any"\` closes the drawer, the palette and settings on a click outside (polyfilled where missing). Creating a project confirms it with a toast.
- The shell is \`100dvh\` tall and the content scrolls inside it, the page does not rubber-band (\`overscroll-behavior: none\`), and \`--keyboard-inset\` keeps dialogs on phones above the on-screen keyboard in Safari.
${elements}`,
  }[template]

  return `# ${t.title} starter · ${flavorName}

${t.summary}

Built on the latest recommended HTML boilerplate and the webui.dev design system. Created with:

\`\`\`sh
npx webui.dev new my-${template} --template ${template} --flavor ${flavor}
\`\`\`

## Run it

${run}

## Files

${table(files)}

Companion files${flavor === 'html' ? '' : ' (served as they are from `public/`)'}:

${table(companionsTable)}

## The head

${headSteps}
${shellNotes}
## Make it yours

- [ ] Replace "Example" and \`https://example.com\` in the ${flavor === 'nuxt' ? 'config, pages' : 'pages'}, \`${pub}manifest.webmanifest\`, \`${pub}robots.txt\`, \`${pub}sitemap.xml\` and \`${pub}.well-known/security.txt\`.
- [ ] Replace \`${pub}icon.svg\`, the PNG icons, \`${pub}og-image.png\` and the screenshots.
- [ ] Set the two \`theme-color\` values and the manifest colors to your page background (Chromium tints its toolbar with them; Safari samples the page itself).
- [ ] Put your security contact in \`${pub}.well-known/security.txt\` and keep \`Expires\` within a year.
- [ ] Add recipes: \`npx webui.dev init\`, then \`npx webui.dev add alert-dialog\`.

## Security headers

\`${pub}_headers\` sends a strict Content-Security-Policy (scripts only from ${flavor === 'html' ? 'this site, the package on the CDN' : 'this site'} and the hashes of the inline scripts${flavor === 'nuxt' ? '' : ': the color-scheme script and the speculation rules'}), HSTS, \`nosniff\`, a referrer policy, a permissions policy and a cross-origin opener policy${flavor === 'html' ? '' : ', plus long-lived caching for hashed build files'}. ${flavor === 'html' ? 'If you edit an inline script, update its hash: `printf %s "<script text>" | openssl dgst -sha256 -binary | base64`, or run `node -e` with `crypto.createHash`. A hash is used for the speculation rules too, because browsers ignore `\'inline-speculation-rules\'` once a policy contains hashes.' : flavor === 'vite' ? 'The build refreshes the script hashes, so editing the inline scripts is safe.' : 'The hashes are computed during `nuxt generate`.'}

## Browser support

Baseline features are used natively. Newer ones are progressive: ${[
    flavor === 'nuxt' ? '' : 'speculation rules only prerender in Chromium',
    template === 'site' ? (flavor === 'nuxt' ? 'page transitions run where view transitions exist' : 'cross-document view transitions run in Chromium and Safari') : '',
    template === 'app' ? 'invoker commands, interest invokers and `closedby` are polyfilled where missing' : '',
    '`text-scale` is ignored outside Chromium',
    '`theme-color` only tints Chromium\'s toolbar',
  ].filter(Boolean).join(', ')}. Without JavaScript every page still renders, links and forms work, and the color scheme follows the device.
`
}

// ── write and check ─────────────────────────────────────────────────────────

const imagesByLayout = {}
const outputs = {}
for (const template of Object.keys(templates)) {
  imagesByLayout[template] = renderImages(template, colors)
  for (const flavor of flavors) {
    const images = imagesByLayout[template]
    const files = flavor === 'html' ? await htmlFlavor(template, images) : flavor === 'vite' ? await viteFlavor(template, images) : await nuxtFlavor(template, images)
    files['README.md'] = readme(template, flavor)
    outputs[`${template}/${flavor}`] = files
  }
}

const pattern = await appShellPattern()

let failed = false
if (args.check) {
  const stale = []
  for (const [file, content] of Object.entries(pattern)) {
    const path = join(patternDir, file)
    if (!existsSync(path) || (await readFile(path, 'utf8')) !== content) stale.push(file)
  }
  if (stale.length) {
    failed = true
    console.error(`✗ registry/items/app-shell is out of date (run node starters/scripts/build.mjs)${stale.map(file => `\n  - changed ${file}`).join('')}`)
  }
  for (const [folder, files] of Object.entries(outputs)) {
    const dir = join(root, folder)
    const existing = existsSync(dir) ? await list(dir) : []
    const expected = Object.keys(files).toSorted()
    const missing = expected.filter(file => !existing.includes(file))
    const extra = existing.filter(file => !expected.includes(file))
    const changed = []
    for (const file of expected.filter(name => existing.includes(name))) {
      if (Buffer.isBuffer(files[file])) continue // images depend on the zlib build; the pixels are checked below
      if ((await readFile(join(dir, file), 'utf8')) !== files[file]) changed.push(file)
    }
    if (missing.length || extra.length || changed.length) {
      failed = true
      console.error(`✗ starters/${folder} is out of date (run node starters/scripts/build.mjs)${[...missing.map(f => `\n  - missing ${f}`), ...extra.map(f => `\n  - unexpected ${f}`), ...changed.map(f => `\n  - changed ${f}`)].join('')}`)
    }
  }
  // check the rendered output itself in a scratch folder
  const scratch = await mkdtemp(join(tmpdir(), 'starters-'))
  await writeAll(scratch)
  failed = report(scratch) || failed
  await rm(scratch, { recursive: true, force: true })
} else {
  for (const folder of Object.keys(outputs)) await rm(join(root, folder), { recursive: true, force: true })
  await writeAll(root)
  await mkdir(patternDir, { recursive: true })
  for (const [file, content] of Object.entries(pattern)) await writeFile(join(patternDir, file), content)
  failed = report(root)
  console.log(`Wrote ${Object.keys(outputs).length} starters to ${relative(process.cwd(), root) || '.'} and the app-shell pattern to ${relative(process.cwd(), patternDir)}`)
}
process.exitCode = failed ? 1 : 0

async function writeAll(base) {
  for (const [folder, files] of Object.entries(outputs)) {
    for (const [file, content] of Object.entries(files)) {
      const path = join(base, folder, file)
      await mkdir(dirname(path), { recursive: true })
      await writeFile(path, content)
    }
  }
}

function report(base) {
  let bad = false
  for (const folder of Object.keys(outputs)) {
    const [template, flavor] = folder.split('/')
    const problems = checkProject(join(base, folder), { template, flavor })
    if (problems.length) {
      bad = true
      console.error(`✗ starters/${folder}\n${problems.map(problem => `  - ${problem}`).join('\n')}`)
    }
  }
  if (!bad) console.log(`✓ ${Object.keys(outputs).length} starters pass the boilerplate checks`)
  return bad
}

async function list(dir, base = dir) {
  const found = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      if (!['node_modules', 'dist', '.nuxt', '.output'].includes(entry.name)) found.push(...await list(full, base))
    } else {
      found.push(relative(base, full).split(sep).join('/'))
    }
  }
  return found.toSorted()
}
