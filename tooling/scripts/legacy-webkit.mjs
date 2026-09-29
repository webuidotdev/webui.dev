#!/usr/bin/env node
// Smoke test of the built package in an older WebKit (≈ Safari 18), the engine that leans on
// webui.dev/polyfills the most. Playwright ships one WebKit build per release, so the older
// engine comes from an older Playwright, installed outside the workspace (its lockfile stays
// untouched). Playwright 1.53.2 bundles WebKit 18.5, the last Safari 18:
//
//   npm install --prefix /tmp/legacy-webkit --no-save playwright@1.53.2
//   npx --prefix /tmp/legacy-webkit playwright install --with-deps webkit
//   node tooling/scripts/legacy-webkit.mjs --playwright /tmp/legacy-webkit
//
// Without --playwright it runs the workspace's Playwright (the current WebKit), which checks the
// smoke test itself. Build first (`pnpm build`): it serves packages/ui/dist over a local server.
//
// It checks: no page errors; every polyfill loads; the CSS applies; invoker commands open and
// close a modal dialog; `closedby="any"` light-dismisses it; `toggle-popover` works; an interest
// invoker opens its target on hover; and every element in dist/tags.json gets defined by the
// autoloader.
import { readFileSync, existsSync } from 'node:fs'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { extname, join, normalize, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { root } from './lib/elements.mjs'

const { values: options } = parseArgs({
  options: {
    playwright: { type: 'string' },
    browser: { type: 'string', default: 'webkit' },
    headed: { type: 'boolean', default: false },
  },
})

const packageDir = join(root, 'packages/ui')
if (!existsSync(join(packageDir, 'dist/cdn/polyfills.js'))) {
  console.error('legacy-webkit: packages/ui/dist is missing; run `pnpm build` first.')
  process.exit(2)
}

// The Playwright to drive: an older one from --playwright, else the workspace's.
const from = options.playwright ? join(resolve(options.playwright), 'package.json') : join(root, 'package.json')
const playwright = await import(pathToFileURL(createRequire(from).resolve('playwright')).href)
const engine = playwright[options.browser] ?? playwright.default?.[options.browser]
if (!engine) throw new Error(`Unknown browser "${options.browser}"`)

const tags = JSON.parse(readFileSync(join(packageDir, 'dist/tags.json'), 'utf8'))
const page = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Legacy engine smoke test</title>
  <link rel="stylesheet" href="/dist/css/index.css">
  <script type="module">
    const { ready } = await import('/dist/cdn/polyfills.js')
    window.polyfillReport = await ready
    await import('/dist/cdn/autoloader.js')
    window.smokeReady = true
  </script>
</head>
<body>
  <main>
    <button type="button" id="open" commandfor="dialog" command="show-modal">Open dialog</button>
    <dialog id="dialog" closedby="any" aria-label="Dialog">
      <p>A dialog</p>
      <button type="button" id="close" commandfor="dialog" command="close">Close</button>
    </dialog>
    <button type="button" id="menu-invoker" commandfor="menu" command="toggle-popover">Menu</button>
    <div id="menu" popover>Menu</div>
    <button type="button" id="hint-invoker" interestfor="hint">More</button>
    <div id="hint" popover="auto">Details</div>
    ${tags.map((tag) => `<${tag}></${tag}>`).join('\n    ')}
  </main>
</body>
</html>`

const types = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }
const server = createServer((request, response) => {
  const path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname)
  if (path === '/') return response.writeHead(200, { 'content-type': 'text/html' }).end(page)
  const file = normalize(join(packageDir, path))
  if (!file.startsWith(join(packageDir, 'dist')) || !existsSync(file)) return response.writeHead(404).end()
  response.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file))
})
await new Promise((done) => server.listen(0, '127.0.0.1', done))
const url = `http://127.0.0.1:${server.address().port}/`

const browser = await engine.launch({ headless: !options.headed })
const results = []
/** Runs one check; a thrown error (a timed-out click, say) fails it without stopping the others. */
async function check(name, run) {
  try {
    const outcome = await run()
    const [pass, detail = ''] = Array.isArray(outcome) ? outcome : [outcome]
    results.push({ name, pass: Boolean(pass), detail })
  } catch (error) {
    results.push({ name, pass: false, detail: String(error.message ?? error).split('\n')[0] })
  }
}
const quick = { timeout: 3000 }
try {
  const context = await browser.newContext()
  const tab = await context.newPage()
  const errors = []
  tab.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
  tab.on('console', (message) => message.type() === 'error' && errors.push(`console: ${message.text()}`))
  tab.on('requestfailed', (request) => errors.push(`request failed: ${request.url()}`))

  await tab.goto(url, { waitUntil: 'load' })
  await tab.waitForFunction(() => window.smokeReady === true, null, { timeout: 15_000 })
  await check('polyfills load', async () => {
    const report = await tab.evaluate(() => window.polyfillReport)
    return [report && Object.values(report).every((status) => status !== 'error'), JSON.stringify(report)]
  })
  await check('the CSS applies', () => tab.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--color-bg-page').trim() !== ''))

  const dialog = tab.locator('#dialog')
  const isOpen = () => dialog.evaluate((element) => element.open)
  await check('command="show-modal" opens a modal dialog', async () => {
    await tab.click('#open', quick)
    return dialog.evaluate((element) => element.open && element.matches(':modal'))
  })
  await check('command="close" closes it', async () => {
    await tab.click('#close', quick)
    return !(await isOpen())
  })
  await check('closedby="any" light-dismisses it', async () => {
    if (!(await isOpen())) await tab.click('#open', quick)
    await tab.mouse.click(4, 4)
    await tab.waitForTimeout(100)
    return !(await isOpen())
  })
  await dialog.evaluate((element) => element.close())

  await check('command="toggle-popover" opens a popover', async () => {
    await tab.click('#menu-invoker', quick)
    return tab.locator('#menu').evaluate((element) => element.matches(':popover-open'))
  })
  await tab.locator('#menu').evaluate((element) => element.matches(':popover-open') && element.hidePopover())

  await check('interestfor opens its target on hover', async () => {
    await tab.hover('#hint-invoker', quick)
    await tab.waitForFunction(() => document.getElementById('hint').matches(':popover-open'), null, quick)
    return true
  })

  for (const tag of tags) {
    await check(`<${tag}> is defined by the autoloader`, async () => {
      await tab.waitForFunction((name) => customElements.get(name) !== undefined, tag, { timeout: 5000 })
      return true
    })
  }
  await check('no page errors', () => [errors.length === 0, errors.join('\n')])
} finally {
  const version = browser.version()
  await browser.close()
  server.close()
  console.log(`legacy engine smoke test: ${options.browser} ${version}`)
  for (const { name, pass, detail } of results) console.log(`  ${pass ? 'ok  ' : 'FAIL'}  ${name}${detail && !pass ? `\n        ${detail.split('\n').join('\n        ')}` : ''}`)
}
const failed = results.filter((result) => !result.pass).length
console.log(failed ? `${failed} check${failed === 1 ? '' : 's'} failed.` : 'All checks passed.')
process.exitCode = failed ? 1 : 0
