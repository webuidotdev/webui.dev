import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { cdnFiles, cdnUrl, findCdnFiles, pinCdnVersion } from '../src/lib/cdn'
import { inlineScriptHashes, updateCspHashes } from '../src/lib/csp'
import { renameTag } from '../src/lib/css'
import { diffLines, unifiedDiff } from '../src/lib/diff'
import { safeJoin } from '../src/lib/files'
import { capoWeight, insertIntoHead, parseHead } from '../src/lib/html'
import { addCommand, detectPackageManager, fromUserAgent, runScriptCommand } from '../src/lib/package-manager'
import { addToArray } from '../src/commands/init'

const temp = () => mkdtempSync(join(tmpdir(), 'ui-unit-'))

describe('package manager detection', () => {
  it.each([
    ['package-lock.json', 'npm'],
    ['pnpm-lock.yaml', 'pnpm'],
    ['yarn.lock', 'yarn'],
    ['bun.lock', 'bun'],
    ['bun.lockb', 'bun'],
  ])('%s means %s', async (lockfile, manager) => {
    const dir = temp()
    writeFileSync(join(dir, lockfile), '')
    expect(await detectPackageManager(dir, {})).toBe(manager)
  })

  it('prefers the packageManager field', async () => {
    const dir = temp()
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ packageManager: 'pnpm@12.4.1' }))
    writeFileSync(join(dir, 'package-lock.json'), '')
    expect(await detectPackageManager(dir, {})).toBe('pnpm')
  })

  it('finds the lockfile of a workspace root', async () => {
    const root = temp()
    writeFileSync(join(root, 'yarn.lock'), '')
    const app = join(root, 'apps', 'site')
    mkdirSync(app, { recursive: true })
    expect(await detectPackageManager(app, {})).toBe('yarn')
  })

  it('falls back to the manager that started the CLI, then npm', async () => {
    const dir = temp()
    expect(await detectPackageManager(dir, { npm_config_user_agent: 'bun/1.3.0 npm/? node/v24.0.0' })).toBe('bun')
    expect(await detectPackageManager(dir, {})).toBe('npm')
    expect(fromUserAgent('pnpm/12.4.1 npm/? node/v24.19.0 darwin arm64')).toBe('pnpm')
  })

  it('builds the add commands, including `bun add`', () => {
    expect(addCommand('npm', ['webui.dev'])).toEqual(['npm', ['install', 'webui.dev']])
    expect(addCommand('pnpm', ['webui.dev'], { dev: true })).toEqual(['pnpm', ['add', '--save-dev', 'webui.dev']])
    expect(addCommand('yarn', ['webui.dev'])).toEqual(['yarn', ['add', 'webui.dev']])
    expect(addCommand('bun', ['webui.dev'])).toEqual(['bun', ['add', 'webui.dev']])
    expect(runScriptCommand('pnpm', 'dev')).toBe('pnpm run dev')
    expect(runScriptCommand('bun', 'dev')).toBe('bun run dev')
  })
})

describe('renaming a tag in a skin', () => {
  const skin = `@layer ui.skins {
  sheet-view { --sheet-view-radius: 1rem; }
  sheet-view:state(open)::part(backdrop), dialog > sheet-view { opacity: 1; }
  :is(sheet-view, pop-over):not(:defined) { display: block; }
  .sheet-view, #sheet-view, [data-for="sheet-view"], sheet-view-panel { color: currentColor; }
  sheet-view::part(sheet-view) { content: "sheet-view"; }
  @media (width < 40rem) { body:has(sheet-view:state(open)) { overflow: hidden; } }
  @scope (sheet-view) to (.content) { :scope { display: grid; } }
  @keyframes sheet-view { from { opacity: 0; } }
  sheet-view {
    & sheet-view { color: inherit; }
    animation-name: sheet-view;
  }
}`

  const renamed = renameTag(skin, 'sheet-view', 'drawer-panel')

  it('rewrites type selectors, nested rules and @scope', () => {
    expect(renamed).toContain('drawer-panel { --sheet-view-radius: 1rem; }')
    expect(renamed).toContain('drawer-panel:state(open)::part(backdrop), dialog > drawer-panel')
    expect(renamed).toContain(':is(drawer-panel, pop-over):not(:defined)')
    expect(renamed).toContain('body:has(drawer-panel:state(open))')
    expect(renamed).toContain('@scope (drawer-panel) to (.content)')
    expect(renamed).toContain('& drawer-panel { color: inherit; }')
  })

  it('leaves classes, ids, attributes, parts, strings, custom properties and keyframes alone', () => {
    expect(renamed).toContain('.sheet-view, #sheet-view, [data-for="sheet-view"], sheet-view-panel')
    expect(renamed).toContain('drawer-panel::part(sheet-view) { content: "sheet-view"; }')
    expect(renamed).toContain('@keyframes sheet-view { from { opacity: 0; } }')
    expect(renamed).toContain('animation-name: sheet-view;')
    expect(renamed).not.toContain('--drawer-panel-radius')
  })
})

describe('head helpers', () => {
  const page = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Page</title>
  <link rel="stylesheet" href="/styles.css">
  <script type="module" src="/app.js"></script>
  <meta name="description" content="A page">
</head>
<body></body>
</html>`

  it('weighs head elements like capo.js', () => {
    const weights = parseHead(page)!.nodes.map(capoWeight)
    expect(weights).toEqual([10, 10, 9, 4, 2, 0])
    expect(capoWeight({ tag: 'meta', attrs: { name: 'color-scheme' }, text: '' })).toBe(10)
    expect(capoWeight({ tag: 'script', attrs: {}, text: 'x()' })).toBe(5)
    expect(capoWeight({ tag: 'script', attrs: { type: 'speculationrules' }, text: '{}' })).toBe(1)
    expect(capoWeight({ tag: 'link', attrs: { rel: 'stylesheet', media: 'print' }, text: '' })).toBe(0)
    expect(capoWeight({ tag: 'link', attrs: { rel: 'modulepreload', href: '/a.js' }, text: '' })).toBe(3)
  })

  it('inserts tags where capo expects them', () => {
    let html = insertIntoHead(page, '<link rel="stylesheet" href="https://cdn.example/ui.css">')!
    html = insertIntoHead(html, '<link rel="modulepreload" href="https://cdn.example/autoloader.js">')!
    html = insertIntoHead(html, '<script type="module" src="https://cdn.example/autoloader.js"></script>')!
    const order = parseHead(html)!.nodes.map(node => node.attrs.href ?? node.attrs.src ?? node.tag)
    expect(order).toEqual([
      'meta', 'meta', 'title',
      '/styles.css', 'https://cdn.example/ui.css',
      'https://cdn.example/autoloader.js',
      '/app.js', 'https://cdn.example/autoloader.js',
      'meta',
    ])
    expect(html).toContain('\n  <link rel="stylesheet" href="https://cdn.example/ui.css">\n  <link rel="modulepreload"')
  })
})

describe('CSP hashes', () => {
  const html = '<head><script>document.documentElement.className = "js"</script><script type="speculationrules">{}</script><script type="module" src="/a.js"></script><script type="application/ld+json">{}</script></head>'

  it('hashes the inline scripts a policy must allow, speculation rules included', () => {
    // printf %s '<script text>' | openssl dgst -sha256 -binary | base64
    expect(inlineScriptHashes(html)).toEqual([
      '\'sha256-9ClOcGpyhOimDLczblPY+AvLwSOFF5K4j99oNVN6MXk=\'',
      '\'sha256-RBNvo1WzZ4oRRq0W9+hknpT7T8If536DEMBg9hyq/4o=\'',
    ])
  })

  it('replaces the hashes of script-src and keeps the other sources', () => {
    const headers = '/*\n  Content-Security-Policy: default-src \'self\'; script-src \'self\' \'sha256-old=\' https://cdn.example; object-src \'none\'\n'
    expect(updateCspHashes(headers, ['\'sha256-new=\''])).toBe(
      '/*\n  Content-Security-Policy: default-src \'self\'; script-src \'self\' \'sha256-new=\' https://cdn.example; object-src \'none\'\n',
    )
  })

  it('drops a stale \'inline-speculation-rules\', which the hashes replace', () => {
    const headers = '/*\n  Content-Security-Policy: script-src \'self\' \'sha256-old=\' \'inline-speculation-rules\'\n'
    expect(updateCspHashes(headers, ['\'sha256-new=\''])).toBe('/*\n  Content-Security-Policy: script-src \'self\' \'sha256-new=\'\n')
  })
})

describe('CDN URLs', () => {
  const html = '<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/webui.dev@0/dist/css/index.css"><script type="module" src="https://cdn.jsdelivr.net/npm/webui.dev@0/dist/cdn/autoloader.js"></script>'

  it('pins the version and lists the files', () => {
    expect(pinCdnVersion(html, '0.4.2')).toContain('webui.dev@0.4.2/dist/cdn/autoloader.js')
    expect(findCdnFiles(html)).toEqual(['dist/css/index.css', 'dist/cdn/autoloader.js'])
    expect(findCdnFiles('script-src https://cdn.jsdelivr.net/npm/webui.dev@0/; style-src')).toEqual([])
  })
})

describe('the starters and the CLI agree on the CDN files', () => {
  const starters = fileURLToPath(new URL('../../../starters', import.meta.url))

  it.each(['blank', 'site', 'app'])('%s/html loads the package files the CLI knows', (template) => {
    const dir = join(starters, template, 'html')
    for (const page of readdirSync(dir).filter(file => file.endsWith('.html'))) {
      const html = readFileSync(join(dir, page), 'utf8')
      expect(html).toContain(`href="${cdnUrl(cdnFiles.css)}"`)
      expect(html).toContain(`src="${cdnUrl(cdnFiles.autoloader)}"`)
      if (template === 'app') expect(html).toContain(`src="${cdnUrl(cdnFiles.polyfills)}"`)
      expect(findCdnFiles(html).every(file => Object.values(cdnFiles).includes(file))).toBe(true)
    }
  })
})

describe('line diff', () => {
  it('finds the shortest edit', () => {
    const edits = diffLines('a\nb\nc\n', 'a\nx\nc\nd\n').map(edit => `${edit.kind[0]}${edit.line}`)
    expect(edits).toEqual(['ea', 'db', 'ix', 'ec', 'id'])
  })

  it('prints unified hunks and nothing for equal text', () => {
    expect(unifiedDiff('same\n', 'same\n')).toBe('')
    const patch = unifiedDiff('one\ntwo\nthree\n', 'one\n2\nthree\n', { from: 'a.css', to: 'b.css' })
    expect(patch).toBe('--- a.css\n+++ b.css\n@@ -1,3 +1,3 @@\n one\n-two\n+2\n three\n')
  })
})

describe('config editing and paths', () => {
  it('adds the module to nuxt.config', () => {
    expect(addToArray('export default defineNuxtConfig({\n  modules: [\n    \'@nuxt/content\',\n  ],\n})\n', 'modules', '\'webui.dev/nuxt\''))
      .toBe('export default defineNuxtConfig({\n  modules: [\n    \'webui.dev/nuxt\',\n    \'@nuxt/content\',\n  ],\n})\n')
    expect(addToArray('export default defineNuxtConfig({ modules: [] })', 'modules', '\'webui.dev/nuxt\''))
      .toBe('export default defineNuxtConfig({ modules: [\'webui.dev/nuxt\'] })')
    expect(addToArray('export default defineNuxtConfig({\n  devtools: { enabled: true },\n})\n', 'modules', '\'webui.dev/nuxt\''))
      .toBe('export default defineNuxtConfig({\n  modules: [\'webui.dev/nuxt\'],\n  devtools: { enabled: true },\n})\n')
    expect(addToArray('export default defineNuxtConfig({})\n', 'modules', '\'webui.dev/nuxt\''))
      .toBe('export default defineNuxtConfig({\n  modules: [\'webui.dev/nuxt\'],\n})\n')
    expect(addToArray('module.exports = config', 'modules', '\'webui.dev/nuxt\'')).toBeUndefined()
  })

  it('refuses targets outside the project', () => {
    expect(() => safeJoin('/project/ui', '../../etc/passwd')).toThrow(/outside/)
    expect(() => safeJoin('/project/ui', '/etc/passwd')).toThrow(/outside/)
    expect(safeJoin('/project/ui', 'card/card.css')).toBe(join('/project/ui', 'card', 'card.css'))
  })
})
