#!/usr/bin/env node
// Checks every internal link in the generated site: each page, file and #fragment a link names
// must exist. Reads the HTML pages, the Markdown twins and llms.txt in .output/public.
//   pnpm --filter website generate && node apps/website/scripts/check-links.mjs
//   node apps/website/scripts/check-links.mjs apps/website/.vercel/output/static   (a Vercel build)
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const site = 'https://webui.dev'
const out = process.argv[2] ? resolve(process.argv[2]) : fileURLToPath(new URL('../.output/public/', import.meta.url))
if (!existsSync(out)) {
  console.error(`No generated site in ${out}. Run \`pnpm --filter website generate\` first.`)
  process.exit(1)
}

const files = readdirSync(out, { recursive: true, encoding: 'utf8' }).filter((file) => statSync(join(out, file)).isFile())
// Pattern demos link to pages of the app they imitate (/settings, /stories/1): not site links.
const pages = files.filter((file) => file.endsWith('.html') && !['200.html', '404.html'].includes(file) && !file.startsWith('demos/'))
const texts = files.filter((file) => file.endsWith('.md') || file === 'llms.txt')

/** The file a site path is served from, as Nitro's static output lays it out. */
function fileOf(path) {
  const clean = decodeURIComponent(path).replace(/^\/+/, '').replace(/\/$/, '')
  for (const candidate of [clean, `${clean}/index.html`, `${clean}.html`]) {
    if (candidate !== '' && existsSync(join(out, candidate)) && statSync(join(out, candidate)).isFile()) return candidate
  }
  return clean === '' ? 'index.html' : undefined
}

const ids = new Map()
/** The ids in a page, which #fragments point at. */
function idsOf(file) {
  if (!ids.has(file)) {
    const html = file.endsWith('.html') ? readFileSync(join(out, file), 'utf8') : ''
    ids.set(file, new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(([, id]) => id)))
  }
  return ids.get(file)
}

const broken = []
function check(from, href) {
  if (href.startsWith(site)) href = href.slice(site.length) || '/'
  if (!href.startsWith('/') && !href.startsWith('#')) return
  if (href.startsWith('//')) return
  const [rest, fragment] = href.split('#', 2)
  const path = rest.split('?')[0]
  const file = path ? fileOf(path) : from
  if (!file) return broken.push({ from, href, why: 'no such page' })
  if (fragment && file.endsWith('.html') && !idsOf(file).has(decodeURIComponent(fragment))) {
    broken.push({ from, href, why: `no #${fragment} on the page` })
  }
}

for (const file of pages) {
  const html = readFileSync(join(out, file), 'utf8')
  // Links people follow: anchors and link cards. Assets (<link>, <script>) are the build's own.
  for (const [, href] of html.matchAll(/<a\b[^>]*?\shref="([^"]*)"/g)) check(file, href.replaceAll('&amp;', '&'))
}
for (const file of texts) {
  const text = readFileSync(join(out, file), 'utf8')
  for (const [, href] of text.matchAll(/\]\((\/[^)\s]*|https:\/\/webui\.dev[^)\s]*|#[^)\s]+)\)/g)) {
    // A fragment in a Markdown twin names a heading on the twin's HTML page.
    check(file.endsWith('.md') && href.startsWith('#') ? `${file.slice(0, -3)}/index.html` : file, href)
  }
}

const unique = [...new Map(broken.map((entry) => [`${entry.from} ${entry.href}`, entry])).values()]
if (unique.length) {
  for (const { from, href, why } of unique) console.error(`${relative(out, join(out, from))}: ${href} (${why})`)
  console.error(`\n${unique.length} broken link${unique.length === 1 ? '' : 's'} in ${pages.length} pages.`)
  process.exit(1)
}
console.log(`All internal links resolve: ${pages.length} pages and ${texts.length} Markdown files.`)
