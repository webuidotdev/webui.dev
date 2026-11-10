import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { inlineScriptHashes } from '../src/lib/csp'
import { parseHead } from '../src/lib/html'
import { cli, exists, fixtureRegistry as registry, read, temp, write } from './helpers'

describe('ui (no command)', () => {
  it('prints help and the version', async () => {
    expect((await cli([], temp())).stdout).toContain('Usage: npx webui.dev <command>')
    expect((await cli(['--version'], temp())).stdout).toMatch(/^\d+\.\d+\.\d+/)
  })

  it('fails on unknown commands and options', async () => {
    const unknown = await cli(['launch'], temp())
    expect(unknown.code).toBe(1)
    expect(unknown.stderr).toContain('Unknown command "launch"')
    const option = await cli(['add', '--colour'], temp())
    expect(option.code).toBe(1)
    expect(option.stderr).toContain('--colour')
  })
})

describe('ui add', () => {
  it('writes an item and its registry dependencies into ui/', async () => {
    const dir = temp()
    const { code, stdout } = await cli(['add', 'card', '--registry', registry], dir)
    expect(code).toBe(0)
    expect(read(dir, 'ui/card/card.html')).toContain('<pop-over id="card-more">')
    expect(read(dir, 'ui/card/card.css')).toContain('.card')
    expect(read(dir, 'ui/badge/badge.css')).toContain('.badge')
    expect(stdout).toContain('Uses <pop-over>')
    expect(stdout).toContain('3 written, 0 unchanged')
  })

  it('adds each item once, dependencies first', async () => {
    const dir = temp()
    const { stdout } = await cli(['add', 'card', 'badge', '--registry', registry], dir)
    expect(stdout.indexOf('Badge')).toBeLessThan(stdout.indexOf('Card'))
    expect(stdout.match(/Added ui\/badge\/badge.css/g)).toHaveLength(1)
  })

  it('writes to paths.ui from ui.json, resolving tsconfig aliases', async () => {
    const dir = temp()
    write(dir, 'ui.json', JSON.stringify({ registry, paths: { ui: '@/components/ui' } }))
    write(dir, 'tsconfig.json', '{ "compilerOptions": { "paths": { "@/*": ["./src/*"] } } } // with a comment')
    const { code } = await cli(['add', 'badge'], dir)
    expect(code).toBe(0)
    expect(exists(dir, 'src/components/ui/badge/badge.css')).toBe(true)
  })

  it('resolves a relative registry in ui.json from the project, also with --cwd', async () => {
    const dir = temp()
    write(dir, 'project/ui.json', JSON.stringify({ registry: './registry' }))
    for (const file of ['badge.json']) write(dir, `project/registry/${file}`, readFileSync(join(registry, file)))
    const { code } = await cli(['add', 'badge', '--cwd', 'project'], dir)
    expect(code).toBe(0)
    expect(exists(dir, 'project/ui/badge/badge.css')).toBe(true)
  })

  it('reports an alias that no tsconfig path resolves', async () => {
    const dir = temp()
    write(dir, 'ui.json', JSON.stringify({ registry, paths: { ui: '~/ui' } }))
    const { code, stderr } = await cli(['add', 'badge'], dir)
    expect(code).toBe(1)
    expect(stderr).toContain('looks like an import alias')
  })

  it('keeps changed files unless --force, and skips identical ones', async () => {
    const dir = temp()
    await cli(['add', 'badge', '--registry', registry], dir)
    write(dir, 'ui/badge/badge.css', '/* mine */\n')

    const kept = await cli(['add', 'badge', '--registry', registry], dir)
    expect(kept.code).toBe(0)
    expect(kept.stderr).toContain('differs from the registry, kept yours')
    expect(read(dir, 'ui/badge/badge.css')).toBe('/* mine */\n')

    const forced = await cli(['add', 'badge', '--registry', registry, '--force'], dir)
    expect(forced.stdout).toContain('Updated ui/badge/badge.css')
    expect(read(dir, 'ui/badge/badge.css')).toContain('.badge')

    const again = await cli(['add', 'badge', '--registry', registry], dir)
    expect(again.stdout).toContain('is up to date')
  })

  it('writes nothing in a dry run', async () => {
    const dir = temp()
    const { stdout } = await cli(['add', 'badge', '--registry', registry, '--dry-run'], dir)
    expect(stdout).toContain('Would write ui/badge/badge.css')
    expect(exists(dir, 'ui')).toBe(false)
  })

  it('refuses starters, unknown and unsafe names', async () => {
    const starter = await cli(['add', 'blank-html', '--registry', registry], temp())
    expect(starter.code).toBe(1)
    expect(starter.stderr).toContain('is a starter')

    const unknown = await cli(['add', 'carousel', '--registry', registry], temp())
    expect(unknown.code).toBe(1)
    expect(unknown.stderr).toContain('carousel.json was not found')

    const unsafe = await cli(['add', '../secrets', '--registry', registry], temp())
    expect(unsafe.code).toBe(1)
    expect(unsafe.stderr).toContain('is not a valid item name')
  })

  it('fetches from a registry URL', async () => {
    const requested: string[] = []
    const fetch = (async (url: string) => {
      requested.push(url)
      const file = join(registry, url.split('/').pop()!)
      return new Response(readFileSync(file), { headers: { 'content-type': 'application/json' } })
    }) as typeof globalThis.fetch
    const dir = temp()
    const { code } = await cli(['add', 'card', '--registry', 'https://registry.example/r/'], dir, { fetch })
    expect(code).toBe(0)
    expect(requested).toEqual(['https://registry.example/r/card.json', 'https://registry.example/r/badge.json'])
    expect(exists(dir, 'ui/badge/badge.css')).toBe(true)
  })

  it('explains an unreachable registry', async () => {
    const { code, stderr } = await cli(['add', 'card', '--registry', 'https://registry.example/r'], temp())
    expect(code).toBe(1)
    expect(stderr).toContain('Could not reach https://registry.example/r/card.json')
  })
})

describe('ui update', () => {
  /** A registry with a `note` item at 1.0.0 (base) and 1.1.0 (latest), both files changed. */
  function versions() {
    const dir = temp('ui-registry-')
    const item = (version: string, css: string, html: string) => JSON.stringify({
      name: 'note',
      type: 'registry:block',
      title: 'Note',
      description: 'A note.',
      files: [
        { path: 'items/note/note.css', type: 'registry:file', target: 'note/note.css', content: css },
        { path: 'items/note/note.html', type: 'registry:file', target: 'note/note.html', content: html },
      ],
      meta: { type: 'registry:pattern', elements: [], version },
    })
    write(dir, 'note@1.0.0.json', item('1.0.0', '.note { color: red; }\n', '<p class="note">One</p>\n'))
    const latest = item('1.1.0', '.note { color: blue; }\n', '<p class="note">Two</p>\n')
    write(dir, 'note@1.1.0.json', latest)
    return { dir, publish: (version = '1.0.0') => write(dir, 'note.json', version === '1.0.0' ? read(dir, 'note@1.0.0.json') : latest) }
  }

  it('records what add installed, then updates untouched files and keeps edited ones beside the new version', async () => {
    const { dir: source, publish } = versions()
    publish('1.0.0')
    const project = temp()
    expect((await cli(['add', 'note', '--registry', source], project)).code).toBe(0)
    const config = JSON.parse(read(project, 'ui.json'))
    expect(config.items.note.version).toBe('1.0.0')
    expect(Object.keys(config.items.note.files)).toEqual(['ui/note/note.css', 'ui/note/note.html'])

    write(project, 'ui/note/note.html', '<p class="note">Mine</p>\n')
    publish('1.1.0')
    const { code, stdout } = await cli(['update', '--registry', source, '--yes'], project)
    expect(code).toBe(0)
    expect(read(project, 'ui/note/note.css')).toBe('.note { color: blue; }\n')
    expect(read(project, 'ui/note/note.html')).toBe('<p class="note">Mine</p>\n')
    expect(read(project, 'ui/note/note.html.new')).toBe('<p class="note">Two</p>\n')
    expect(stdout).toContain('1.0.0 → 1.1.0')
    expect(JSON.parse(read(project, 'ui.json')).items.note.version).toBe('1.1.0')

    const again = await cli(['update', '--registry', source], project)
    expect(again.stdout).toContain('note 1.1.0 is the latest')
  })

  it('--force takes the new version of edited files; unknown names and empty records fail', async () => {
    const { dir: source, publish } = versions()
    publish('1.0.0')
    const project = temp()
    await cli(['add', 'note', '--registry', source], project)
    write(project, 'ui/note/note.css', '.note { color: green; }\n')
    publish('1.1.0')
    expect((await cli(['update', 'note', '--registry', source, '--force'], project)).code).toBe(0)
    expect(read(project, 'ui/note/note.css')).toBe('.note { color: blue; }\n')
    expect(exists(project, 'ui/note/note.css.new')).toBe(false)

    expect((await cli(['update', 'other', '--registry', source], project)).stderr).toContain('other was not added')
    expect((await cli(['update', '--registry', source], temp())).stderr).toContain('records no added recipes')
  })
})

describe('ui eject', () => {
  it('copies a skin and renames its selectors for another tag', async () => {
    const dir = temp()
    const { code, stdout } = await cli(['eject', 'sheet-view', '--as', 'drawer-panel', '--registry', registry], dir)
    expect(code).toBe(0)
    const css = read(dir, 'ui/skins/drawer-panel.css')
    expect(css).toContain('drawer-panel { --sheet-radius: var(--radius-2xl); }')
    expect(css).toContain('drawer-panel:state(open)::part(backdrop)')
    expect(css).toContain('dialog:has(> drawer-panel)')
    expect(css).toContain('drawer-panel:not(:defined)')
    expect(css).not.toMatch(/(^|[\s,(>])sheet-view\b(?!-)[^,]*\{/m)
    expect(stdout).toContain('SheetView.define(\'drawer-panel\')')
  })

  it('keeps the tag without --as and protects an edited copy', async () => {
    const dir = temp()
    await cli(['eject', 'sheet-view', '--registry', registry], dir)
    expect(read(dir, 'ui/skins/sheet-view.css')).toContain('sheet-view:state(open)')
    write(dir, 'ui/skins/sheet-view.css', '/* edited */')
    const again = await cli(['eject', 'sheet-view', '--registry', registry], dir)
    expect(again.code).toBe(1)
    expect(again.stderr).toContain('--force')
  })

  it('rejects invalid tags and missing skins', async () => {
    expect((await cli(['eject', 'Sheet', '--registry', registry], temp())).stderr).toContain('is not a custom element name')
    expect((await cli(['eject', 'sheet-view', '--as', 'drawer', '--registry', registry], temp())).stderr).toContain('not a valid custom element name')
    expect((await cli(['eject', 'pop-over', '--registry', registry], temp())).stderr).toContain('There is no skin for <pop-over>')
  })
})

describe('ui diff', () => {
  it('shows how local copies differ from the registry', async () => {
    const dir = temp()
    await cli(['add', 'card', '--registry', registry], dir)
    write(dir, 'ui/card/card.css', '@layer ui.components {\n  .card { padding: var(--space-2); }\n}\n')
    const { code, stdout } = await cli(['diff', 'card', 'badge', '--registry', registry], dir)
    expect(code).toBe(0)
    expect(stdout).toContain('--- ui/card/card.css (yours)')
    expect(stdout).toContain('-  .card { padding: var(--space-2); }')
    expect(stdout).toContain('+  .card { padding: var(--space-4); }')
    expect(stdout).toContain('1 changed, 0 missing')
  })

  it('confirms matching copies and reports missing ones', async () => {
    const dir = temp()
    await cli(['add', 'badge', '--registry', registry], dir)
    expect((await cli(['diff', 'badge', '--registry', registry], dir)).stdout).toContain('badge matches the registry')
    const missing = await cli(['diff', 'card', '--registry', registry], dir)
    expect(missing.stderr).toContain('ui/card/card.html is missing')
  })
})

describe('ui init', () => {
  const page = '<!doctype html>\n<html lang="en">\n<head>\n  <meta charset="utf-8">\n  <title>Home</title>\n  <link rel="stylesheet" href="/site.css">\n  <meta name="description" content="Home">\n</head>\n<body></body>\n</html>\n'

  it('adds the stylesheet, theme and autoloader to plain HTML pages in capo order', async () => {
    const dir = temp()
    write(dir, 'index.html', page)
    write(dir, 'blog/post.html', page)
    const { code } = await cli(['init', '--theme', 'depth', '--yes'], dir)
    expect(code).toBe(0)
    for (const file of ['index.html', 'blog/post.html']) {
      const nodes = parseHead(read(dir, file))!.nodes
      expect(nodes.map(node => node.attrs.href ?? node.attrs.src ?? node.tag)).toEqual([
        'meta',
        'title',
        '/site.css',
        'https://cdn.jsdelivr.net/npm/webui.dev@0/dist/css/index.css',
        'https://cdn.jsdelivr.net/npm/webui.dev@0/dist/css/themes/depth.css',
        'https://cdn.jsdelivr.net/npm/webui.dev@0/dist/cdn/autoloader.js',
        'https://cdn.jsdelivr.net/npm/webui.dev@0/dist/cdn/autoloader.js',
        'meta',
      ])
      expect(nodes[5]!.attrs.rel).toBe('modulepreload')
      expect(nodes[6]!.attrs.type).toBe('module')
    }
    expect(JSON.parse(read(dir, 'ui.json'))).toMatchObject({ framework: 'html', theme: 'depth', paths: { ui: 'ui/' }, registry: 'https://webui.dev/r' })

    const before = read(dir, 'index.html')
    const again = await cli(['init', '--yes'], dir)
    expect(again.stdout).toContain('already loads the package')
    expect(read(dir, 'index.html')).toBe(before)
  })

  it('imports the package in the entry of a Vite project', async () => {
    const dir = temp()
    write(dir, 'package.json', JSON.stringify({ name: 'app', devDependencies: { vite: '^8.3.1' } }))
    write(dir, 'pnpm-lock.yaml', '')
    write(dir, 'index.html', '<!doctype html><html><head><title>App</title></head><body><script type="module" src="/src/main.ts"></script></body></html>')
    write(dir, 'src/main.ts', 'import \'./style.css\'\n')
    const { code, stdout } = await cli(['init', '--no-install', '--yes'], dir)
    expect(code).toBe(0)
    expect(read(dir, 'src/main.ts')).toBe('import \'webui.dev/css\'\nimport \'webui.dev/autoloader\'\nimport \'./style.css\'\n')
    expect(stdout).toContain('pnpm add webui.dev')
    expect(JSON.parse(read(dir, 'ui.json')).framework).toBe('vite')
  })

  it('adds the module (and a theme) to nuxt.config', async () => {
    const dir = temp()
    write(dir, 'package.json', JSON.stringify({ name: 'site', dependencies: { 'nuxt': '^4.5.2', 'webui.dev': '^0.1.0' } }))
    write(dir, 'nuxt.config.ts', 'export default defineNuxtConfig({\n  devtools: { enabled: true },\n})\n')
    const { code } = await cli(['init', '--theme', 'mono', '--path', '~/ui', '--yes'], dir)
    expect(code).toBe(0)
    expect(read(dir, 'nuxt.config.ts')).toBe('export default defineNuxtConfig({\n  css: [\'webui.dev/css/themes/mono.css\'],\n  modules: [\'webui.dev/nuxt\'],\n  devtools: { enabled: true },\n})\n')
    expect(JSON.parse(read(dir, 'ui.json'))).toMatchObject({ framework: 'nuxt', theme: 'mono', paths: { ui: '~/ui' } })
  })

  it('stores a local registry relative to the project', async () => {
    const dir = temp()
    write(dir, 'site/index.html', page)
    await cli(['init', '--cwd', 'site', '--registry', 'shared/registry', '--yes'], dir)
    expect(JSON.parse(read(dir, 'site/ui.json')).registry).toBe('../shared/registry')
  })

  it('changes nothing in a dry run', async () => {
    const dir = temp()
    write(dir, 'index.html', page)
    const { stdout } = await cli(['init', '--dry-run', '--yes'], dir)
    expect(stdout).toContain('Would update index.html')
    expect(read(dir, 'index.html')).toBe(page)
    expect(exists(dir, 'ui.json')).toBe(false)
  })
})

describe('ui new', () => {
  it('creates a project from a registry starter', async () => {
    const dir = temp()
    const { code, stdout } = await cli(['new', 'my-site', '--template', 'blank', '--flavor', 'html', '--registry', registry], dir)
    expect(code).toBe(0)
    const root = join(dir, 'my-site')
    expect(stdout).toContain('Created my-site (6 files)')
    expect(exists(root, '.gitignore')).toBe(true)
    expect(exists(root, '_gitignore')).toBe(false)
    expect(readFileSync(join(root, 'icon-192.png')).subarray(1, 4).toString()).toBe('PNG')

    const hashes = inlineScriptHashes(read(root, 'index.html'))
    expect(hashes).toHaveLength(2)
    const headers = read(root, '_headers')
    expect(headers).toContain(`script-src 'self' ${hashes.join(' ')} https://cdn.jsdelivr.net/npm/webui.dev@0/;`)
    expect(headers).not.toContain('sha256-stale=')
    expect(headers).not.toContain('inline-speculation-rules')

    const expires = new Date(/^Expires: (.+)$/m.exec(read(root, '.well-known/security.txt'))![1]!)
    expect(expires.getTime()).toBeGreaterThan(Date.now())
    expect(expires.getTime()).toBeLessThan(Date.now() + 366 * 24 * 60 * 60 * 1000)
  })

  it('uses the starters next to the CLI when no registry is given (offline)', async () => {
    const dir = temp()
    const { code, stdout } = await cli(['new', 'docs', '--template', 'site', '--flavor', 'html'], dir)
    expect(code).toBe(0)
    expect(stdout).toMatch(/Reading the site starter \(html\) from .*starters\/site\/html/)
    const root = join(dir, 'docs')
    for (const file of ['index.html', 'about.html', 'search.html', '404.html', 'shell.js', 'styles.css', '_headers', 'manifest.webmanifest', '.well-known/security.txt', 'icon-mask.png']) {
      expect(exists(root, file), file).toBe(true)
    }
    const headers = read(root, '_headers')
    for (const hash of inlineScriptHashes(read(root, 'index.html'))) expect(headers).toContain(hash)
  })

  it('names the package after the folder', async () => {
    const dir = temp()
    await cli(['new', 'My App', '--template', 'blank', '--flavor', 'vite', '--registry', registry], dir)
    expect(JSON.parse(read(join(dir, 'My App'), 'package.json')).name).toBe('my-app')
  })

  it('refuses a folder that is not empty, unless --force', async () => {
    const dir = temp()
    write(dir, 'taken/notes.txt', 'mine')
    const refused = await cli(['new', 'taken', '--registry', registry], dir)
    expect(refused.code).toBe(1)
    expect(refused.stderr).toContain('is not empty')
    const forced = await cli(['new', 'taken', '--registry', registry, '--force'], dir)
    expect(forced.code).toBe(0)
    expect(read(dir, 'taken/notes.txt')).toBe('mine')
  })

  it('rejects unknown templates and flavors', async () => {
    expect((await cli(['new', 'x', '--template', 'shop', '--registry', registry], temp())).stderr).toContain('Unknown template "shop"')
    expect((await cli(['new', 'x', '--flavor', 'astro', '--registry', registry], temp())).stderr).toContain('Unknown flavor "astro"')
  })

  it('vendors the package files from node_modules', async () => {
    const dir = temp()
    write(dir, 'node_modules/webui.dev/package.json', JSON.stringify({ name: 'webui.dev', version: '9.9.9' }))
    write(dir, 'node_modules/webui.dev/dist/css/index.css', '@layer ui.reset;')
    write(dir, 'node_modules/webui.dev/dist/cdn/autoloader.js', 'import("./chunks/vue.js")')
    write(dir, 'node_modules/webui.dev/dist/cdn/chunks/vue.js', 'export {}')
    const { code, stdout } = await cli(['new', 'offline', '--vendor', '--registry', registry], dir)
    expect(code).toBe(0)
    expect(stdout).toContain('Vendored 3 package files into vendor/webui.dev@9.9.9/')
    const root = join(dir, 'offline')
    expect(exists(root, 'vendor/webui.dev@9.9.9/dist/cdn/chunks/vue.js')).toBe(true)
    const html = read(root, 'index.html')
    expect(html).toContain('href="/vendor/webui.dev@9.9.9/dist/css/index.css"')
    expect(html).toContain('src="/vendor/webui.dev@9.9.9/dist/cdn/autoloader.js"')
    expect(html).not.toContain('cdn.jsdelivr.net')
    const headers = read(root, '_headers')
    expect(headers).not.toContain('cdn.jsdelivr.net')
    expect(headers).toContain('/vendor/*\n  Cache-Control: public, max-age=31536000, immutable')
  })
})
