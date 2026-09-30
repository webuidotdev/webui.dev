#!/usr/bin/env node
/**
 * Checks a starter project against the boilerplate rules of the plan (§7.1, §11):
 * head order (the plan's steps, which follow capo.js), required and forbidden tags,
 * companion files, manifest, security headers with a matching CSP hash, and plain names.
 *
 * Usage: node starters/scripts/check.mjs <project> [--template blank|site|app] [--flavor html|vite|nuxt] [--built]
 *   --built also checks the build output (dist/ for Vite, .output/public/ for Nuxt).
 */
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

/** The steps of the boilerplate head, in order. */
const steps = ['charset', 'viewport', 'color-scheme', 'text-scale', 'title', 'inline script', 'stylesheet', 'preload', 'module script', 'speculation rules', 'rest']

function step(node) {
  const { tag, attrs } = node
  const lower = key => attrs[key]?.toLowerCase().trim()
  if (tag === 'meta' && 'charset' in attrs) return 0
  if (tag === 'meta' && lower('name') === 'viewport') return 1
  if (tag === 'meta' && lower('name') === 'color-scheme') return 2
  if (tag === 'meta' && lower('name') === 'text-scale') return 3
  if (tag === 'title') return 4
  if (tag === 'script' && !('src' in attrs) && ['', 'module', 'importmap', 'text/javascript'].includes(lower('type') ?? '')) return 5
  if (tag === 'link' && lower('rel') === 'stylesheet' && lower('media') !== 'print') return 6
  if (tag === 'link' && ['preload', 'modulepreload'].includes(lower('rel'))) return 7
  if (tag === 'script' && 'src' in attrs && (lower('type') === 'module' || 'defer' in attrs)) return 8
  if (tag === 'script' && lower('type') === 'speculationrules') return 9
  if (tag === 'link' && ['prefetch', 'dns-prefetch', 'prerender'].includes(lower('rel'))) return 9
  return 10
}

/** capo.js weights, with the plan's one deviation: color-scheme and text-scale count as early metas. */
function capo(node) {
  const { tag, attrs } = node
  const lower = key => attrs[key]?.toLowerCase().trim()
  if (tag === 'base') return 10
  if (tag === 'meta') return 'charset' in attrs || ['viewport', 'color-scheme', 'text-scale'].includes(lower('name')) ? 10 : 0
  if (tag === 'title') return 9
  if (tag === 'link') {
    const rel = lower('rel')
    if (rel === 'preconnect') return 8
    if (rel === 'stylesheet') return lower('media') === 'print' ? 0 : 4
    if (rel === 'preload' || rel === 'modulepreload') return lower('fetchpriority') === 'high' ? 8 : 3
    if (rel === 'prefetch' || rel === 'dns-prefetch' || rel === 'prerender') return 1
    return 0
  }
  if (tag === 'script') {
    const type = lower('type') ?? ''
    if ('src' in attrs && 'async' in attrs) return 7
    if (type === 'speculationrules') return 1
    if ('src' in attrs && (type === 'module' || 'defer' in attrs)) return 2
    return type.includes('json') ? 0 : 5
  }
  if (tag === 'style') return /@import/.test(node.text) ? 6 : 4
  return 0
}

export function parseHead(html) {
  const open = /<head(?:\s[^>]*)?>/i.exec(html)
  const close = /<\/head\s*>/i.exec(html)
  if (!open || !close) return undefined
  const content = html.slice(open.index + open[0].length, close.index)
  const tokens = content.match(/<!--[\s\S]*?-->|<(script|style|title|noscript|template)\b(?:[^>"']|"[^"]*"|'[^']*')*>[\s\S]*?<\/\1\s*>|<[a-z](?:[^>"']|"[^"]*"|'[^']*')*>/gi) ?? []
  return tokens.filter(token => !token.startsWith('<!--')).map((raw) => {
    const tag = /^<([a-z][\w-]*)/i.exec(raw)[1].toLowerCase()
    const startTag = /^<(?:[^>"']|"[^"]*"|'[^']*')*>/.exec(raw)[0]
    const attrs = {}
    for (const match of startTag.slice(tag.length + 1, -1).matchAll(/([^\s"'>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) {
      attrs[match[1].toLowerCase()] = match[2] ?? match[3] ?? match[4] ?? ''
    }
    const text = raw.slice(startTag.length).replace(new RegExp(`</${tag}\\s*>$`, 'i'), '')
    return { tag, attrs, text, raw }
  })
}

const forbidden = [
  [n => n.tag === 'meta' && /x-ua-compatible/i.test(n.attrs['http-equiv'] ?? ''), 'X-UA-Compatible'],
  [n => n.tag === 'meta' && /shrink-to-fit/i.test(n.attrs.content ?? ''), 'shrink-to-fit'],
  [n => n.tag === 'meta' && /^msapplication-/i.test(n.attrs.name ?? ''), 'msapplication-*'],
  [n => n.tag === 'link' && /mask-icon/i.test(n.attrs.rel ?? ''), 'mask-icon'],
  [n => n.tag === 'meta' && /^apple-mobile-web-app-capable$/i.test(n.attrs.name ?? ''), 'apple-mobile-web-app-capable'],
  [n => n.tag === 'meta' && /^content-type$/i.test(n.attrs['http-equiv'] ?? ''), 'http-equiv content type'],
  [n => n.tag === 'meta' && /content-security-policy/i.test(n.attrs['http-equiv'] ?? ''), 'CSP in a meta tag (use headers)'],
  [n => n.tag === 'meta' && /^(referrer|keywords)$/i.test(n.attrs.name ?? ''), 'referrer or keywords meta'],
  [n => n.tag === 'script' && /^text\/javascript$/i.test(n.attrs.type ?? ''), 'type="text/javascript"'],
  [n => n.tag === 'script' && 'nomodule' in n.attrs, 'nomodule'],
  [n => n.tag === 'link' && /^prerender$/i.test(n.attrs.rel ?? ''), 'rel="prerender"'],
]

/** Checks one HTML page. `built` pages come from a bundler, so their asset URLs are hashed. */
export function checkPage(html, { template, flavor, notFound = false, where = 'page' }) {
  const problems = []
  const fail = message => problems.push(`${where}: ${message}`)

  if (!/^<!doctype html>/i.test(html.trimStart())) fail('does not start with <!doctype html>')
  const htmlTag = /<html\b([^>]*)>/i.exec(html)?.[1] ?? ''
  if (!/\blang="[^"]+"/.test(htmlTag)) fail('<html> has no lang')
  if (flavor !== 'nuxt' && !/\bdir="(ltr|rtl)"/.test(htmlTag)) fail('<html> has no dir')
  if (!/\bclass="[^"]*\b(no-js|js)\b/.test(htmlTag)) fail('<html> has no no-js class')

  const nodes = parseHead(html)
  if (!nodes) return [...problems, `${where}: no <head>`]

  // order: the plan's steps and capo.js
  let last = 0
  for (const node of nodes) {
    const current = step(node)
    if (current < last) fail(`<${node.tag}> (${steps[current]}) comes after ${steps[last]}: ${node.raw.slice(0, 90)}`)
    last = Math.max(last, current)
  }
  let weight = Infinity
  for (const node of nodes) {
    const current = capo(node)
    if (current > weight) fail(`capo order broken at ${node.raw.slice(0, 90)}`)
    weight = Math.min(weight, current)
  }

  const find = test => nodes.filter(test)
  const one = (test, label) => {
    const found = find(test)
    if (found.length !== 1) fail(`needs exactly one ${label} (found ${found.length})`)
    return found[0]
  }

  one(n => n.tag === 'meta' && n.attrs.charset?.toLowerCase() === 'utf-8', '<meta charset="utf-8">')
  const viewport = one(n => n.tag === 'meta' && n.attrs.name === 'viewport', 'viewport meta')?.attrs.content ?? ''
  for (const part of ['width=device-width', 'initial-scale=1', 'viewport-fit=cover']) {
    if (!viewport.includes(part)) fail(`viewport lacks ${part}`)
  }
  if (/user-scalable|maximum-scale/.test(viewport)) fail('viewport disables zoom')
  if (template === 'app' && !viewport.includes('interactive-widget=resizes-content')) fail('the app viewport needs interactive-widget=resizes-content')
  if (template !== 'app' && viewport.includes('interactive-widget')) fail('interactive-widget belongs to the app template only')

  if (one(n => n.tag === 'meta' && n.attrs.name === 'color-scheme', 'color-scheme meta')?.attrs.content !== 'light dark') fail('color-scheme meta must be "light dark"')
  if (one(n => n.tag === 'meta' && n.attrs.name === 'text-scale', 'text-scale meta')?.attrs.content !== 'scale') fail('text-scale meta must be "scale"')
  if (!one(n => n.tag === 'title', '<title>')?.text.trim()) fail('empty <title>')

  const theme = find(n => n.tag === 'script' && !('src' in n.attrs) && !n.attrs.type)
  if (!theme.some(n => n.text.includes('no-js') && n.text.includes('color-scheme') && n.text.includes('theme-color'))) {
    fail('the inline classic script must swap no-js and apply the stored color-scheme and theme-color')
  }
  if (!find(n => n.tag === 'link' && n.attrs.rel === 'stylesheet' && n.attrs.media !== 'print').length) fail('no stylesheet')
  if (!find(n => n.tag === 'script' && n.attrs.type === 'module' && 'src' in n.attrs).length) fail('no module script')

  if (flavor !== 'nuxt') {
    const rules = one(n => n.tag === 'script' && n.attrs.type === 'speculationrules', 'speculation rules script')
    if (rules) {
      const parsed = JSON.parse(rules.text)
      if (parsed.prerender?.[0]?.eagerness !== 'moderate') fail('speculation rules should prerender with moderate eagerness')
    }
  }

  if (!one(n => n.tag === 'meta' && n.attrs.name === 'description', 'description')?.attrs.content) fail('empty description')
  const icon = rel => find(n => n.tag === 'link' && n.attrs.rel === rel)
  if (!icon('icon').some(n => n.attrs.href === '/favicon.ico' && n.attrs.sizes === '32x32')) fail('needs <link rel="icon" href="/favicon.ico" sizes="32x32">')
  if (!icon('icon').some(n => n.attrs.href === '/icon.svg' && n.attrs.type === 'image/svg+xml')) fail('needs <link rel="icon" href="/icon.svg" type="image/svg+xml">')
  if (!icon('apple-touch-icon').some(n => n.attrs.href === '/apple-touch-icon.png')) fail('needs the apple-touch-icon link')
  if (!icon('manifest').some(n => n.attrs.href === '/manifest.webmanifest')) fail('needs the manifest link')
  const themeColors = find(n => n.tag === 'meta' && n.attrs.name === 'theme-color')
  for (const scheme of ['light', 'dark']) {
    if (!themeColors.some(n => n.attrs.media === `(prefers-color-scheme: ${scheme})` && /^#[0-9a-f]{6}$/i.test(n.attrs.content))) fail(`needs a theme-color for ${scheme}`)
  }
  if (!find(n => n.tag === 'link' && n.attrs.rel === 'stylesheet' && n.attrs.media === 'print').length) fail('needs a print stylesheet')

  if (notFound) {
    if (!find(n => n.tag === 'meta' && n.attrs.name === 'robots' && n.attrs.content.includes('noindex')).length) fail('a 404 page should be noindex')
  } else {
    if (!one(n => n.tag === 'link' && n.attrs.rel === 'canonical', 'canonical link')?.attrs.href?.startsWith('https://')) fail('canonical must be absolute')
    for (const property of ['og:type', 'og:url', 'og:title', 'og:description', 'og:image']) {
      if (!find(n => n.tag === 'meta' && n.attrs.property === property && n.attrs.content).length) fail(`needs ${property}`)
    }
    if (!find(n => n.tag === 'meta' && n.attrs.name === 'twitter:card').length) fail('needs twitter:card')
  }

  for (const node of nodes) {
    for (const [test, label] of forbidden) if (test(node)) fail(`left out on purpose, but present: ${label}`)
  }

  const body = html.slice(html.search(/<body\b/i))
  if (/\sstyle\s*=/i.test(body)) fail('inline style attribute (blocked by the CSP)')
  if (/\son[a-z]+\s*=\s*["']/i.test(body)) fail('inline event handler (blocked by the CSP)')
  if (!/<main\b[^>]*\bid="main"/.test(body)) fail('needs <main id="main">')
  if (template !== 'blank') {
    const firstFocusable = /<(a|button|input|select|textarea)\b[^>]*>/i.exec(body.replace(/<template[\s\S]*?<\/template>/gi, ''))?.[0] ?? ''
    if (!/class="skip-link"/.test(firstFocusable)) fail('the skip link must be the first focusable element')
    if (!/<header\b/.test(body) || !/<nav\b/.test(body) || !/<search\b/.test(body)) fail('needs header, nav and search landmarks')
  }
  if (template === 'site' && !/<footer\b/.test(body)) fail('needs a footer')
  if (template === 'app') {
    // The sidebar becomes a drawer below 64rem: a modal dialog whose sheet slides in from the start edge.
    if (!/<dialog id="drawer"[^>]*>\s*<sheet-view side="start"/.test(body)) fail('needs the drawer: <dialog id="drawer"> around <sheet-view side="start">')
    const required = [
      [/<scroll-area\b[^>]*>[\s\S]*<main\b/, '<main> inside a <scroll-area> (the tab bar minimizes from its scroll direction)'],
      [/<nav class="tab-bar"/, 'a phone tab bar (nav.tab-bar)'],
      [/<dialog id="command-palette"[^>]*>\s*<combo-box inline/, 'the command palette: <dialog id="command-palette"> around <combo-box inline>'],
      [/<toast-region\b/, 'a <toast-region>'],
      [/<hint-popover\b/, 'hints (<hint-popover>) for the icon buttons'],
    ]
    for (const [pattern, label] of required) if (!pattern.test(body)) fail(`needs ${label}`)
    for (const match of body.matchAll(/\binterestfor="([^"]+)"/g)) {
      if (!body.includes(`id="${match[1]}"`)) fail(`interestfor="${match[1]}" points at no element`)
    }
    for (const match of body.matchAll(/\bcommandfor="([^"]+)"/g)) {
      if (!body.includes(`id="${match[1]}"`)) fail(`commandfor="${match[1]}" points at no element`)
    }
  }
  if (template === 'app' && !/<main\b[^>]*tabindex="-1"/.test(body)) fail('main needs tabindex="-1"')
  for (const match of body.matchAll(/\b(?:class|id)="([^"]*)"/g)) {
    if (/webui/i.test(match[1])) fail(`brand name in a class or id: ${match[1]}`)
  }
  return problems
}

function pngSize(file) {
  const data = readFileSync(file)
  if (data.readUInt32BE(0) !== 0x89504E47) return undefined
  return [data.readUInt32BE(16), data.readUInt32BE(20)]
}

function detect(dir) {
  const flavor = existsSync(join(dir, 'nuxt.config.ts')) ? 'nuxt' : existsSync(join(dir, 'vite.config.js')) ? 'vite' : 'html'
  const has = name => existsSync(join(dir, name)) || existsSync(join(dir, 'app', 'pages', name.replace('.html', '.vue')))
  const template = has('projects.html') ? 'app' : has('about.html') ? 'site' : 'blank'
  return { template, flavor }
}

/** Checks a whole project folder. Returns a list of problems (empty when it passes). */
export function checkProject(dir, { template, flavor, built = false } = {}) {
  const detected = detect(dir)
  template ??= detected.template
  flavor ??= detected.flavor
  const problems = []
  const fail = message => problems.push(message)
  const publicDir = flavor === 'html' ? dir : join(dir, 'public')
  const file = name => join(publicDir, name)

  // companion files
  const icons = { 'apple-touch-icon.png': 180, 'icon-192.png': 192, 'icon-512.png': 512, 'icon-mask.png': 512 }
  for (const [name, size] of Object.entries(icons)) {
    if (!existsSync(file(name))) fail(`missing ${name}`)
    else if (pngSize(file(name))?.join('x') !== `${size}x${size}`) fail(`${name} must be ${size}x${size}`)
  }
  if (!existsSync(file('favicon.ico'))) fail('missing favicon.ico')
  else {
    const ico = readFileSync(file('favicon.ico'))
    if (ico.readUInt16LE(2) !== 1 || ico[6] !== 32 || ico[7] !== 32) fail('favicon.ico must hold a 32x32 image')
  }
  if (!existsSync(file('icon.svg')) || !readFileSync(file('icon.svg'), 'utf8').includes('prefers-color-scheme: dark')) fail('icon.svg needs an internal dark style')
  if (!existsSync(file('print.css'))) fail('missing print.css')

  if (!existsSync(file('manifest.webmanifest'))) fail('missing manifest.webmanifest')
  else {
    const manifest = JSON.parse(readFileSync(file('manifest.webmanifest'), 'utf8'))
    for (const key of ['id', 'name', 'short_name', 'start_url', 'scope', 'background_color', 'theme_color']) if (!manifest[key]) fail(`manifest needs ${key}`)
    if (manifest.display !== 'standalone') fail('manifest display must be standalone')
    const sizes = (manifest.icons ?? []).map(icon => `${icon.sizes}${icon.purpose === 'maskable' ? ' maskable' : ''}`)
    for (const needed of ['192x192', '512x512', '512x512 maskable']) if (!sizes.includes(needed)) fail(`manifest needs a ${needed} icon`)
    if (!manifest.screenshots?.some(shot => shot.form_factor === 'wide') || !manifest.screenshots?.some(shot => shot.form_factor === 'narrow')) fail('manifest needs wide and narrow screenshots')
    for (const entry of [...manifest.icons ?? [], ...manifest.screenshots ?? []]) {
      const path = file(entry.src.replace(/^\//, ''))
      if (!existsSync(path)) fail(`manifest points to a missing ${entry.src}`)
      else if (pngSize(path)?.join('x') !== entry.sizes) fail(`${entry.src} is not ${entry.sizes}`)
    }
  }

  const robots = existsSync(file('robots.txt')) ? readFileSync(file('robots.txt'), 'utf8') : ''
  if (!/^User-agent: \*/m.test(robots) || !/^Sitemap: https:\/\//m.test(robots)) fail('robots.txt needs User-agent and an absolute Sitemap')
  if (!existsSync(file('sitemap.xml')) || !readFileSync(file('sitemap.xml'), 'utf8').includes('<urlset')) fail('missing sitemap.xml')
  const security = existsSync(file('.well-known/security.txt')) ? readFileSync(file('.well-known/security.txt'), 'utf8') : ''
  if (!/^Contact: /m.test(security) || !/^Expires: \d{4}-\d{2}-\d{2}T/m.test(security)) fail('.well-known/security.txt needs Contact and Expires')

  const headers = existsSync(file('_headers')) ? readFileSync(file('_headers'), 'utf8') : ''
  for (const header of ['Content-Security-Policy', 'Strict-Transport-Security', 'X-Content-Type-Options: nosniff', 'Referrer-Policy', 'Permissions-Policy', 'Cross-Origin-Opener-Policy']) {
    if (!headers.includes(header)) fail(`_headers lacks ${header}`)
  }
  if (flavor === 'vite' && !/^\/assets\/\*\n\s+Cache-Control: public, max-age=31536000, immutable/m.test(headers)) fail('_headers needs immutable caching for /assets/*')
  if (flavor === 'nuxt' && !/^\/_nuxt\/\*\n\s+Cache-Control: public, max-age=31536000, immutable/m.test(headers)) fail('_headers needs immutable caching for /_nuxt/*')

  // pages
  const pages = []
  if (flavor === 'nuxt') {
    const config = readFileSync(join(dir, 'nuxt.config.ts'), 'utf8')
    if (!config.includes('\'webui.dev/nuxt\'')) fail('nuxt.config.ts must use the webui.dev/nuxt module')
    if (!/tagPriority: 'critical'/.test(config)) fail('the theme script needs tagPriority: \'critical\'')
    if (!existsSync(join(dir, 'app', 'plugins', 'color-scheme.server.ts'))) fail('missing app/plugins/color-scheme.server.ts')
    if (!existsSync(join(dir, 'app', 'error.vue'))) fail('missing app/error.vue')
    if (built) {
      const output = join(dir, '.output', 'public')
      for (const name of readdirSync(output, { recursive: true }).filter(entry => String(entry).endsWith('.html'))) {
        // Nuxt writes 200.html and 404.html as client-rendered fallbacks without server plugins
        if (/(^|\/)(404|200)\.html$/.test(String(name))) continue
        pages.push([join(output, String(name)), false])
      }
    }
  } else {
    const root = built && flavor === 'vite' ? join(dir, 'dist') : dir
    for (const name of readdirSync(root).filter(entry => entry.endsWith('.html'))) pages.push([join(root, name), name === '404.html'])
    if (!pages.some(([path]) => path.endsWith('404.html'))) fail('missing 404.html')
  }

  const hashes = new Set()
  for (const [path, notFound] of pages) {
    const html = readFileSync(path, 'utf8')
    problems.push(...checkPage(html, { template, flavor, notFound, where: relative(dir, path) }))
    for (const [, attributes, code] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
      const type = /\btype=["']?([^"'\s>]+)/i.exec(attributes)?.[1]?.toLowerCase() ?? ''
      if (/\bsrc=/i.test(attributes) || !['', 'module', 'importmap', 'text/javascript', 'speculationrules'].includes(type)) continue
      hashes.add(`'sha256-${createHash('sha256').update(code).digest('base64')}'`)
    }
  }
  const builtHeaders = flavor === 'nuxt' && built ? join(dir, '.output', 'public', '_headers') : flavor === 'vite' && built ? join(dir, 'dist', '_headers') : file('_headers')
  if (pages.length > 0 && existsSync(builtHeaders)) {
    const policy = readFileSync(builtHeaders, 'utf8')
    for (const hash of hashes) if (!policy.includes(hash)) fail(`${relative(dir, builtHeaders)} lacks the CSP hash ${hash} of an inline script`)
  }
  return problems
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { template: { type: 'string' }, flavor: { type: 'string' }, built: { type: 'boolean' } },
  })
  let failed = false
  for (const target of positionals.length ? positionals : ['.']) {
    const dir = resolve(target)
    if (!statSync(dir, { throwIfNoEntry: false })?.isDirectory()) {
      failed = true
      console.error(`✗ ${target} is not a folder`)
      continue
    }
    const problems = checkProject(dir, { template: values.template, flavor: values.flavor, built: values.built })
    if (problems.length) {
      failed = true
      console.error(`✗ ${target}\n${problems.map(problem => `  - ${problem}`).join('\n')}`)
    } else {
      console.log(`✓ ${target}`)
    }
  }
  process.exitCode = failed ? 1 : 0
}
