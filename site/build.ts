import { cpSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { basename, dirname, join } from 'node:path'
import { budget, kB, later, parts, polyfills, total } from './bundle.ts'
import { type Doc, escape, readDocs } from './docs.ts'
import { scene } from './scenes.ts'

// The site: a page for every address, made from the Markdown next to each module, the sizes of the
// built files and the results of the last test run. Nothing on it is typed in by hand twice.
const docs = readDocs()
const at = (address: string) => docs.find((doc) => doc.address === address)!
const home = at('')
const lastOf = (address: string) => address.slice(address.lastIndexOf('/') + 1)
const isGuide = ({ address }: Doc) => address.startsWith('docs')
/** A group with a way to do it by touch, cursor and keyboard is a move. The others say what they are about. */
const isMove = (group: string) => at(group).ways.length > 0
const moves = home.pages.filter(isMove)
/** The page for an address that isn't there. */
const isLost = (doc: Doc) => !docs.includes(doc)
const part = (address: string) => parts.find((each) => each.address === address)!
/** The files a browser downloads for one import. */
const filesOf = (address: string) => {
  const { js, css, needs } = part(address)
  return [
    { file: `${address}.ts`, size: js, own: true },
    { file: `${address}.css`, size: css, own: true },
    ...needs.map((other) => ({ file: `${other}.ts`, size: part(other).js, own: false })),
  ].filter(({ size }) => size)
}
const weight = (address: string) => filesOf(address).reduce((sum, { size }) => sum + size, 0)

/* ── Results of the last test run ──────────────────────────────────────────────────────────── */

interface Report {
  testResults: { name: string; assertionResults: { status: string; title: string }[] }[]
}
const report: Report = JSON.parse(readFileSync('.vitest/report.json', 'utf8'))
const results = report.testResults.flatMap(({ name: file, assertionResults }) =>
  assertionResults.map((result) => ({ file, ...result })),
)
const tests = results.filter(({ status }) => status === 'passed')
const violations = results.filter(
  ({ title, status }) => title.includes('no accessibility violations') && status !== 'passed',
)
/** A module's own tests, and its examples in the shared ones, which are titled "press/button: …". */
const testsOf = (address: string) =>
  tests
    .filter(({ file, title }) => file.endsWith(`/src/${address}.test.ts`) || title.startsWith(`${address}: `))
    .map(({ title }) => title.replace(`${address}: `, ''))

/* ── Pieces ────────────────────────────────────────────────────────────────────────────────── */

// Drawings from Lucide, ISC license.
const icons: Record<string, string> = {
  touch:
    '<path d="M22 14a8 8 0 0 1-8 8M18 11v-1a2 2 0 0 0-4 0M14 10V9a2 2 0 0 0-4 0v1M10 9.500V4a2 2 0 0 0-4 0v10"/><path d="M18 11a2 2 0 1 1 4 0v3a8 8 0 0 1-8 8h-2c-2.800 0-4.500-.860-5.990-2.340l-3.600-3.600a2 2 0 0 1 2.830-2.820L7 15"/>',
  cursor:
    '<path d="M4.037 4.688a.495.495 0 0 1 .651-.651l16 6.500a.5.5 0 0 1-.063.947l-6.124 1.580a2 2 0 0 0-1.438 1.435l-1.579 6.126a.5.5 0 0 1-.947.063z"/>',
  keyboard:
    '<path d="M10 8h.01M12 12h.01M14 8h.01M16 12h.01M18 8h.01M6 8h.01M7 16h10M8 12h.01"/><rect width="20" height="16" x="2" y="4" rx="2"/>',
  agent: '<path d="M12 8V4H8M2 14h2M20 14h2M15 13v2M9 13v2"/><rect width="16" height="12" x="4" y="8" rx="2"/>',
  copy: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2"/>',
  done: '<path d="M20 6 9 17l-5-5"/>',
  dark: '<path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.460.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"/>',
  rtl: '<path d="M21 5H3M21 12H9M21 19H7M5 9l-3 3 3 3"/>',
  phone: '<rect width="12" height="20" x="6" y="2" rx="3"/><path d="M11 18h2"/>',
}
const icon = (name: string) =>
  `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`

const current = (on: boolean) => (on ? ' aria-current="page"' : '')

/** The heading is the address. Each word of it opens a menu with its neighbors, the last one what is under it. */
const address = (doc: Doc) => {
  const words = doc.address && !isLost(doc) ? doc.address.split('/') : []
  const menus: string[] = []
  const menu = (parent: Doc, label: string) => {
    menus.push(
      `<div id="at-${menus.length}" popover focusgroup="menu" aria-label="${label}">${parent.pages
        .map((page) => `<a href="/${page}"${current(page === doc.address)}>${lastOf(page)}</a>`)
        .join('')}</div>`,
    )
    return `commandfor="at-${menus.length - 1}" command="toggle-popover"`
  }
  const buttons = words.map((word, i) => {
    const parent = at(words.slice(0, i).join('/'))
    return `<span>/</span><button ${menu(parent, `Instead of ${word}`)}>${word}</button>`
  })
  const next = doc.pages.length
    ? `<button class="next" ${menu(doc, 'Go deeper')} aria-label="Go deeper"><span>/</span><i></i><i></i><i></i></button>`
    : ''
  return `<header class="address" id="at">
  <div class="line">
    <h1>${doc === home ? '<b>webui.dev</b>' : '<a href="/">webui.dev</a>'}${buttons.join('')}</h1>${next}
    ${
      isGuide(doc)
        ? ''
        : `<button class="icon plain copy" command="--copy" commandfor="at" value="${join('webui.dev', doc.address)}" aria-label="Copy the address">${icon('copy')}<span part="done">${icon('done')}</span></button>`
    }
  </div>
  <p>${fill(escape(doc.summary))}</p>
  ${menus.join('')}
</header>`
}

const tools = [
  ['dark', 'Dark'],
  ['rtl', 'Right to left'],
  ['phone', 'Phone width'],
]
  .map(
    ([name, label]) =>
      `<button type="button" class="icon plain sm" name="${name}" aria-pressed="false" aria-label="${label}">${icon(name!)}</button>`,
  )
  .join('')

const demo = (doc: Doc, index: number) => `
<live-demo${index ? '' : ' class="first"'}>
  <div class="stage"><div class="play ui">
${doc.demos[index]!}
</div><output></output><div class="tools">${tools}</div></div>
  ${index ? '' : ways(doc)}
  ${index ? '' : card(doc)}
  ${index ? '' : knobs(doc)}
  <pre class="source"><code data-language="html" contenteditable="plaintext-only" tabindex="0" spellcheck="false" role="textbox" aria-multiline="true" aria-label="Code of the example, change it">${escape(doc.demos[index]!)}</code></pre>
</live-demo>`

/** The same thing by touch, cursor and keyboard. The one in use lights up. */
const ways = ({ ways }: Doc) =>
  ways.length
    ? `<dl class="ways">${ways
        .map(
          ([way, move]) =>
            `<div class="${way}"><dt>${icon(way)}<span>${way[0]!.toUpperCase()}${way.slice(1)}</span></dt><dd>${escape(move)}</dd></div>`,
        )
        .join('')}</dl>`
    : ''

/** What a word of ours means, and what it doesn't go with, in the same place on every page. */
const card = ({ card }: Doc) =>
  card.length
    ? `<dl class="word">${card
        .map(
          ([question, answers]) =>
            `<div><dt>${question}</dt>${answers.map((text) => `<dd>${text}</dd>`).join('')}</div>`,
        )
        .join('')}</dl>`
    : ''

const knobs = ({ knobs }: Doc) =>
  knobs.length
    ? `<div class="knobs">${knobs
        .map(
          ({ property, min, max, step, unit, value }) =>
            `<label><code>${property}</code><output>${value}${unit}</output><input type="range" min="${min}" max="${max}" step="${step}" value="${value}" name="${property}" data-unit="${unit}"></label>`,
        )
        .join('')}</div>`
    : ''

const made = (doc: Doc) => {
  const files = filesOf(doc.address)
  const sum = weight(doc.address)
  const checks = testsOf(doc.address)
  return `
<aside class="made">
  <h2>${kB(sum)}</h2>
  <ul>${files
    .map(
      ({ file, size, own }) =>
        `<li${own ? '' : ' class="shared"'} style="--share: ${(size / sum).toFixed(3)}"><code>${file}</code><span>${kB(size)}</span></li>`,
    )
    .join('')}</ul>
  ${doc.platform ? `<p class="muted">On top of ${escape(doc.platform)}</p>` : ''}
  <details>
    <summary>${checks.length} ${checks.length === 1 ? 'check' : 'checks'} passed</summary>
    <ul>${checks.map((title) => `<li>${escape(title)}</li>`).join('')}</ul>
  </details>
</aside>`
}

/** A group: what is under this address, what each is for, and its move in a small picture. */
const members = (doc: Doc) => `<ul class="${scene(doc.pages[0]!) ? 'tiles' : 'members'}">${doc.pages
  .map((page) => {
    const { purpose, markup, summary } = at(page)
    return `<li>${scene(page)}<a href="/${page}"><b>${lastOf(page)}</b><span>${purpose ? escape(purpose) : fill(escape(summary))}</span>${markup ? `<code>${escape(markup)}</code>` : ''}</a></li>`
  })
  .join('')}</ul>
${
  isGuide(doc)
    ? ''
    : `<pre><code data-language="js">${escape(`import 'webui.dev/${doc.address}'${doc.pages.length > 1 ? ` // all ${doc.pages.length}` : ''}\nimport 'webui.dev/${doc.pages[0]}' // or one`)}</code></pre>`
}`

/** Everything there is: the moves first, then the rest, and what each thing is for. */
const map = (pictures = false) => {
  const entry = (group: string) => {
    const { pages, purpose, ways } = at(group)
    const how = ways.map(([way, move]) => `<span class="${way}">${escape(move)}</span>`).join('')
    return `<section>${pictures && isMove(group) ? scene(faces[group] ?? pages[0]!) : ''}
      <h3><a href="/${group}">${group}</a></h3><p>${escape(purpose)}</p>${pictures && how ? `<p class="how">${how}</p>` : ''}
      <ul>${pages
        .map(
          (page) =>
            `<li><a href="/${page}" title="${at(page).also}"><b>${lastOf(page)}</b> <span>${escape(at(page).purpose || at(page).title)}</span></a></li>`,
        )
        .join('')}</ul></section>`
  }
  const rest = home.pages.filter((group) => !isMove(group))
  return `<div class="map${pictures ? ' pictures' : ''}">
    <header><h2>Moves</h2><p>What a hand does with things on the screen.</p>${pictures ? hands : ''}</header>
    <div>${moves.map(entry).join('')}</div>
    <header><h2>Everything else</h2><p>What the hand gives, what the eye sees, and how it is made.</p></header>
    <div>${rest.map(entry).join('')}</div>
  </div>`
}
/** The part that shows a move best. */
const faces: Record<string, string> = { press: 'press/button', swipe: 'swipe/actions' }
/** "I have a phone. What can I do?" */
const hands = `<fieldset class="segmented" selectable><legend class="visually-hidden">What is in your hand</legend>${[
  ['touch', 'Finger'],
  ['cursor', 'Cursor'],
  ['keyboard', 'Keyboard'],
]
  .map(
    ([way, label], i) => `<label><input type="radio" name="hand" value="${way}"${i ? '' : ' checked'}>${label}</label>`,
  )
  .join('')}</fieldset>`

/** The whole bundle as two bars. Every piece is a link to its page. */
const strip = () => {
  const row = (kind: 'js' | 'css', label: string) =>
    `<div class="strip" role="group" aria-label="${label}">${parts
      .filter((each) => each[kind] && each.address !== 'look/pages')
      .toSorted((a, b) => b[kind] - a[kind])
      .map((each, i, all) => {
        const id = `${kind}-of-${each.address.replace('/', '-')}`
        return `<a href="/${each.address}" interestfor="${id}" style="--share: ${(each[kind] / all[0]![kind]).toFixed(2)}"><span>${each.address}</span></a><span id="${id}" popover="hint">${each.address}, ${kB(each[kind])}</span>`
      })
      .join('')}</div>`
  return `<h2>Script, ${kB(total.js)}</h2>${row('js', 'Script by module')}<h2>Styles, ${kB(total.css)}</h2>${row('css', 'Styles by module')}`
}

const facts = [
  [String(tests.length), 'checks passed'],
  [
    String(docs.reduce((sum, { demos }) => sum + demos.length, 0)),
    `live examples, ${violations.length} accessibility violations`,
  ],
  [kB(total.js + total.css), 'for everything'],
  ['0', 'dependencies'],
]

const apis: Record<string, string> = {
  command: '<code>command</code>, <code>commandfor</code>',
  closedby: '<code>closedby</code>',
  focusgroup: '<code>focusgroup</code>',
  interestfor: '<code>interestfor</code>',
}
const interactive = docs.filter(({ address, ways }) => address.includes('/') && ways.length)
const controls = () =>
  `<div class="scroll" tabindex="0" role="region" aria-label="Controls"><table class="controls"><thead><tr><th>Move</th><th>Touch</th><th>Cursor</th><th>Keyboard</th></tr></thead><tbody>${interactive
    .map(({ address, ways }) => {
      const by = Object.fromEntries(ways)
      return `<tr><td><a href="/${address}">${address}</a></td>${['touch', 'cursor', 'keyboard'].map((way) => `<td>${escape(by[way] ?? '')}</td>`).join('')}</tr>`
    })
    .join('')}</tbody></table></div>`

const values: Record<string, () => string> = {
  js: () => kB(total.js),
  css: () => kB(total.css),
  'budget.js': () => `${budget.js / 1000} kB`,
  'budget.css': () => `${budget.css / 1000} kB`,
  map: () => map(true),
  strip,
  controls,
  score: () =>
    `<dl class="score">${facts.map(([number, words]) => `<div><dt>${words}</dt><dd>${number}</dd></div>`).join('')}</dl>`,
  browsers: () =>
    `The numbers above are from ${process.env.BROWSERS ?? 'Chromium'}. CI repeats every check in Chromium, Firefox and WebKit.`,
  polyfills: () =>
    `<table><tbody>${polyfills.map(({ name, js }) => `<tr><td>${apis[name]}</td><td>${kB(js)}</td></tr>`).join('')}</tbody></table>`,
}
for (const { name, js } of polyfills) values[`${name}.js`] = () => kB(js)
for (const { address, js } of later) values[`${address}.js`] = () => kB(js)
for (const { address, js, css } of parts) {
  values[`${address}.js`] = () => kB(js)
  values[`${address}.css`] = () => kB(css)
  values[`${address}.all`] = () => kB(weight(address))
}

/** The same values where nobody sees pictures: in the Markdown that agents read. */
const table = (head: string[], rows: string[][]) =>
  [head, head.map(() => '---'), ...rows].map((row) => `| ${row.join(' | ')} |`).join('\n')
const controlsText = () =>
  table(
    ['Move', 'Touch', 'Cursor', 'Keyboard'],
    interactive.map(({ address, ways }) => {
      const by = Object.fromEntries(ways)
      return [`[${address}](/${address})`, by.touch ?? '', by.cursor ?? '', by.keyboard ?? '']
    }),
  )
const plain: typeof values = {
  ...values,
  score: () => facts.map(([number, words]) => `- ${number} ${words}`).join('\n'),
  map: () =>
    home.pages
      .map((group) =>
        [
          `- [${group}](/${group}): ${at(group).purpose}`,
          ...at(group).pages.map((page) => `  - [${lastOf(page)}](/${page}): ${at(page).purpose || at(page).title}`),
        ].join('\n'),
      )
      .join('\n'),
  controls: controlsText,
  polyfills: () => polyfills.map(({ name, js }) => `- \`${name}\`, ${kB(js)}`).join('\n'),
  strip: () =>
    table(
      ['Module', 'Script', 'Styles'],
      parts.map(({ address, js, css }) => [address, js ? kB(js) : '', css ? kB(css) : '']),
    ),
}
const fill = (text: string, from = values) =>
  text.replace(/(?:<p>)?\{\{([\w./-]+)\}\}(?:<\/p>)?/g, (_, key) => {
    if (!from[key]) throw new Error(`No value for {{${key}}}`)
    return from[key]()
  })

/* ── The page ──────────────────────────────────────────────────────────────────────────────── */

/** The tree at the side of a wide screen. Only the group you are in is open. */
const rail = (doc: Doc) =>
  `<nav class="rail" aria-label="WebUI"><p id="moves">Moves</p>${[moves, home.pages.filter((group) => !isMove(group))]
    .map(
      (groups, i) =>
        `<ul${i ? '' : ' aria-labelledby="moves"'}>${groups
          .map((group) => {
            const open = doc.address === group || doc.address.startsWith(`${group}/`)
            const under = open
              ? `<ul>${at(group)
                  .pages.map(
                    (page) => `<li><a href="/${page}"${current(page === doc.address)}>${lastOf(page)}</a></li>`,
                  )
                  .join('')}</ul>`
              : ''
            return `<li${open ? ' class="open"' : ''}><a href="/${group}"${current(group === doc.address)}>${group}</a>${under}</li>`
          })
          .join('')}</ul>`,
    )
    .join('')}</nav>`

const article = (doc: Doc) => {
  const pieces = fill(doc.html)
    .split(/(?=<x-demo)|(?<=<\/x-demo>)/)
    .map((piece) => piece.replace(/<x-demo index="(\d+)"><\/x-demo>/, (_, index) => demo(doc, Number(index))))
  const first = doc.html.startsWith('<x-demo') ? pieces.shift()! : ''
  const next = isLost(doc) ? undefined : docs[docs.indexOf(doc) + 1]
  return `<article>
  ${address(doc)}
  ${first}
  <div class="about">
    <div class="prose">${!first && doc !== home ? ways(doc) : ''}${pieces.join('')}${doc !== home && doc.pages.length ? members(doc) : ''}</div>
    ${part(doc.address) ? made(doc) : ''}
  </div>
  ${next ? `<a class="onward" href="/${next.address}"><small>Next</small> ${next.address.replace('/', ' / ')}</a>` : ''}
</article>`
}

/** No file at the root is called index: Vercel would answer / with it before it looks at who is asking. */
const file = (doc: Doc) => doc.address || 'webui'

/** Ours to send, so no other server slows down the first look or learns who is reading. OFL license. */
const fonts = ['hanken-grotesk', 'geist-mono'].map(
  (name) => `node_modules/@fontsource-variable/${name}/files/${name}-latin-wght-normal.woff2`,
)

const page = (doc: Doc) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${doc === home ? 'WebUI: web apps that feel native, in plain HTML' : `${doc.title}, WebUI`}</title>
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="text-scale" content="scale">
<meta name="description" content="${fill(escape(doc.summary))}">
<meta property="og:title" content="${doc === home || isLost(doc) ? 'WebUI' : `webui.dev/${doc.address}`}">
<meta property="og:image" content="https://webui.dev/social-preview.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/logo.svg">
${
  isLost(doc)
    ? '<meta name="robots" content="noindex">'
    : `<link rel="canonical" href="https://webui.dev/${doc.address}">
<link rel="alternate" type="text/markdown" href="/${file(doc)}.md">`
}
${fonts.map((path) => `<link rel="preload" href="/fonts/${basename(path)}" as="font" type="font/woff2" crossorigin>`).join('')}
<link rel="stylesheet" href="/webui.css">
<link rel="stylesheet" href="/look/pages.css">
<link rel="stylesheet" href="/site.css">
<script type="importmap">{ "imports": { "webui.dev": "/webui.min.js", "webui.dev/build/gesture": "/build/gesture.js" } }</script>
<script type="speculationrules">{ "prefetch": [{ "where": { "href_matches": "/*" }, "eagerness": "moderate" }] }</script>
<script type="module" src="/look/pages.js"></script>
<script type="module" src="/webui.min.js"></script>
<script type="module" src="/site.js"></script>
</head>
<body class="ui">
<a class="skip" href="#content">To the content</a>
<header class="top">
  <a href="/" class="logo"><img src="/logo.svg" alt="" width="32" height="32"> <span>WebUI</span></a>
  <button commandfor="all-pages" command="show-popover" aria-keyshortcuts="/">All components <kbd aria-hidden="true">/</kbd></button>
  <a href="https://github.com/webuidotdev/webui.dev">GitHub</a>
</header>
<div class="shell">
${rail(doc)}
<main id="content" tabindex="-1">${article(doc)}</main>
</div>
<div id="all-pages" popover class="drawer" aria-label="All components">
  <input type="search" placeholder="Drawer, dropdown, upload…" aria-label="Find a component">
  ${map()}
  <p class="muted" role="status"></p>
</div>
</body>
</html>
`

const out = 'site/out'
const write = (path: string, text: string) => {
  mkdirSync(dirname(`${out}/${path}`), { recursive: true })
  writeFileSync(`${out}/${path}`, text)
}
rmSync(out, { recursive: true, force: true })
cpSync('dist', out, { recursive: true, filter: (path) => !path.endsWith('.d.ts') })
for (const type of ['js', 'css']) renameSync(`${out}/index.${type}`, `${out}/${file(home)}.${type}`)
write('site.js', stripTypeScriptTypes(readFileSync('site/site.ts', 'utf8')))
for (const path of fonts) cpSync(path, `${out}/fonts/${basename(path)}`)
for (const path of [
  'site/site.css',
  'site/vercel.json',
  '.github/assets/logo.svg',
  '.github/assets/social-preview.png',
])
  cpSync(path, `${out}/${basename(path)}`)

for (const doc of docs) {
  // An address alone has no file. vercel.json looks at who is asking: a person gets the page, a script
  // tag this one line, so that a module loaded by two addresses still runs once.
  write(`pages/${file(doc)}.html`, page(doc))
  if (!isGuide(doc)) write(`pages/${file(doc)}.js`, `export * from '/${file(doc)}.js'\n`)
  // The same text for agents and editors: /press/button.md, and a list of all of them.
  write(`${file(doc)}.md`, fill(doc.text, plain))
}
write(
  '404.html',
  page({
    ...home,
    address: 'docs',
    title: 'Not here',
    summary: 'There is nothing at this address. This is everything there is:',
    demos: [],
    html: '{{map}}',
    pages: [],
    knobs: [],
    ways: [],
    card: [],
  }),
)
write(
  'llms.txt',
  `# WebUI\n\n${docs.map((doc) => `- [${doc.title}](https://webui.dev/${file(doc)}.md): ${fill(doc.summary, plain)}`).join('\n')}\n`,
)
write('robots.txt', 'User-agent: *\nAllow: /\nSitemap: https://webui.dev/sitemap.txt\n')
write('sitemap.txt', docs.map(({ address }) => `https://webui.dev/${address}\n`).join(''))
console.log(`${docs.length} pages, ${tests.length} checks, ${kB(total.js + total.css)}`)
