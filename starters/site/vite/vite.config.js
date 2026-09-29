import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { defineConfig } from 'vite'

const pages = ['index.html', 'about.html', 'search.html', '404.html']

export default defineConfig({
  build: {
    rolldownOptions: {
      input: Object.fromEntries(pages.map(page => [page.replace(/\.html$/, ''), resolve(import.meta.dirname, page)])),
    },
  },
  plugins: [headOrder(), cspHashes()],
})

/**
 * Vite moves the entry script, its preloads and the bundled stylesheet to the end of <head>.
 * This puts every element back in capo.js order: charset and viewport (with the color-scheme
 * and text-scale metas, which decide the first paint), title, the inline script, stylesheets,
 * preloads, module scripts, speculation rules, then the rest.
 */
function headOrder() {
  const tag = /<!--[\s\S]*?-->|<(script|style|title|noscript|template)\b(?:[^>"']|"[^"]*"|'[^']*')*>[\s\S]*?<\/\1\s*>|<[a-z](?:[^>"']|"[^"]*"|'[^']*')*>/gi
  return {
    name: 'head-order',
    transformIndexHtml: {
      order: 'post',
      handler: html => html.replace(/(<head[^>]*>)([\s\S]*?)(\n?[ \t]*<\/head>)/i, (_, open, content, close) => {
        const elements = []
        let comments = ''
        for (const [raw] of content.matchAll(tag)) {
          if (raw.startsWith('<!--')) comments += `${raw}\n  `
          else {
            elements.push({ raw: comments + raw, weight: weight(raw) })
            comments = ''
          }
        }
        const sorted = elements.map((element, index) => ({ ...element, index })).toSorted((a, b) => b.weight - a.weight || a.index - b.index)
        return `${open}\n${sorted.map(element => `  ${element.raw}`).join('\n')}${close}`
      }),
    },
  }
}

function weight(element) {
  const start = /^<(?:[^>"']|"[^"]*"|'[^']*')*>/.exec(element)[0]
  const name = /^<([a-z]+)/i.exec(start)[1].toLowerCase()
  const attr = (key) => {
    const match = new RegExp(`\\s${key}(?:\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+)))?`, 'i').exec(start)
    return match ? (match[1] ?? match[2] ?? match[3] ?? '').toLowerCase() : undefined
  }
  if (name === 'base') return 10
  if (name === 'meta') return attr('charset') !== undefined || ['viewport', 'color-scheme', 'text-scale'].includes(attr('name')) ? 10 : 0
  if (name === 'title') return 9
  if (name === 'link') {
    const rel = attr('rel')
    if (rel === 'preconnect') return 8
    if (rel === 'stylesheet') return attr('media') === 'print' ? 0 : 4
    if (rel === 'preload' || rel === 'modulepreload') return 3
    if (rel === 'prefetch' || rel === 'dns-prefetch') return 1
    return 0
  }
  if (name === 'script') {
    const type = attr('type') ?? ''
    if (attr('src') !== undefined && attr('async') !== undefined) return 7
    if (type === 'speculationrules') return 1
    if (attr('src') !== undefined) return 2
    return type.includes('json') ? 0 : 5
  }
  if (name === 'style') return 4
  return 0
}

/**
 * Keeps the script hashes of the Content-Security-Policy in dist/_headers in sync with the inline
 * scripts of the built pages (the color-scheme script and the speculation rules), so editing them
 * never breaks the policy.
 */
function cspHashes() {
  let outDir
  return {
    name: 'csp-hashes',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir)
    },
    async closeBundle() {
      const file = join(outDir, '_headers')
      if (!existsSync(file)) return
      const hashes = new Set()
      for (const name of await readdir(outDir, { recursive: true })) {
        if (!name.endsWith('.html')) continue
        const html = await readFile(join(outDir, name), 'utf8')
        for (const [, attributes, code] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
          const type = /\btype=["']?([^"'\s>]+)/i.exec(attributes)?.[1]?.toLowerCase() ?? ''
          if (/\bsrc=/i.test(attributes) || !['', 'module', 'importmap', 'speculationrules'].includes(type)) continue
          hashes.add(`'sha256-${createHash('sha256').update(code).digest('base64')}'`)
        }
      }
      const headers = await readFile(file, 'utf8')
      await writeFile(file, headers.replace(/(script-src 'self')((?: 'sha256-[^']+')*)/g, `$1${[...hashes].map(hash => ` ${hash}`).join('')}`))
    },
  }
}
