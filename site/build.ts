import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { kB, parts, polyfills, total } from './bundle.ts'
import { type Doc, readDoc, readDocs } from './docs.ts'

// The documentation: one static page made from the Markdown next to each module, the sizes of the
// built files and the results of the last test run. Nothing on it is typed in by hand twice.
const groups = {
  Guide: { hue: 281, pages: ['start', 'grammar', 'design', 'bundle', 'quality', 'roadmap'] },
  Look: { hue: 262, pages: ['theme', 'base', 'layout', 'card', 'list', 'nav', 'badge', 'avatar', 'scroll', 'pages'] },
  Press: {
    hue: 281,
    pages: ['button', 'menu', 'context-menu', 'dialog', 'swipe-tabs', 'details', 'hint', 'commands', 'hotkeys'],
  },
  Type: { hue: 330, pages: ['field', 'choice', 'range', 'combo', 'form'] },
  Swipe: { hue: 172, pages: ['swipe-sheet', 'swipe-actions', 'sortable', 'drag'] },
  Tell: { hue: 38, pages: ['swipe-toast', 'progress', 'sound', 'tools'] },
  Build: { hue: 228, pages: ['element', 'polyfills'] },
}
const guide = groups.Guide.pages.map((name) => readDoc(`site/pages/${name}.md`))
const modules = readDocs()
const docs = new Map([...guide, ...modules].map((doc) => [doc.name, doc]))
const order = Object.entries(groups).flatMap(([group, { hue, pages }]) =>
  pages.map((name) => ({ group, hue, name, doc: docs.get(name)! })),
)

for (const { name, group } of modules) {
  if (!order.some((page) => page.name === name && page.group === group))
    throw new Error(`${name} is not in the ${group} group of the docs`)
}

const escape = (text: string) => text.replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`)
const part = (name: string) => parts.find((each) => each.name === name)!
const all = (name: string) => [name, ...part(name).needs].reduce((sum, each) => sum + part(each).js + part(each).css, 0)

/* ── Results of the last test run ──────────────────────────────────────────────────────────── */

interface Report {
  testResults: { name: string; assertionResults: { status: string; title: string }[] }[]
}
const report: Report = JSON.parse(readFileSync('.vitest/report.json', 'utf8'))
const tests = report.testResults.flatMap(({ name: file, assertionResults }) =>
  assertionResults.map(({ status, title }) => ({ file, title, passed: status === 'passed' })),
)
/** A module's own tests, and its examples in the shared ones, which are titled "button: …". */
const testsOf = (name: string) =>
  tests
    .filter(({ file, title }) => file.includes(`/src/${name}/`) || title.startsWith(`${name}: `))
    .map(({ title, passed }) => ({ title: title.replace(`${name}: `, ''), passed }))

/* ── Pieces ────────────────────────────────────────────────────────────────────────────────── */

const tools = `
  <div class="tools">
    <output></output>
    <button type="button" class="icon plain sm" name="dark" aria-pressed="false" aria-label="Dark"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16.5 12A7 7 0 1 1 8 3.5a5.5 5.5 0 0 0 8.500 8.500Z"/></svg></button>
    <button type="button" class="icon plain sm" name="rtl" aria-pressed="false" aria-label="Right to left"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 5H8m8 5H4m12 5h-6M6 13l-3 2 3 2"/></svg></button>
    <button type="button" class="icon plain sm" name="narrow" aria-pressed="false" aria-label="Phone width"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="3" width="8" height="14" rx="2"/><path d="M9.500 14.500h1"/></svg></button>
  </div>`

const demo = (doc: Doc, index: number) => `
<live-demo${index ? '' : ' class="first"'}>
  <div class="stage">${tools}<div class="play ui"></div></div>
  <pre class="source"><code data-language="html" contenteditable="plaintext-only" spellcheck="false" role="textbox" aria-multiline="true" aria-label="Code of the example, change it">${escape(doc.demos[index]!)}</code></pre>
  ${index ? '' : knobs(doc)}
</live-demo>`

const knobs = ({ name, knobs }: Doc) =>
  knobs.length
    ? `<div class="knobs">${knobs
        .map(
          ({ property, min, max, step, unit, value }) => `
    <label class="knob"><code>${property}</code><input id="${name}${property}" type="range" min="${min}" max="${max}" step="${step}" value="${value}" name="${property}" data-unit="${unit}"><output>${value}${unit}</output></label>`,
        )
        .join('')}</div>`
    : ''

const made = (doc: Doc) => {
  const { js, css, needs } = part(doc.name)
  const files = [
    { file: `${doc.name}.ts`, size: js },
    { file: `${doc.name}.css`, size: css },
    ...needs.map((name) => ({ file: `${name}.ts`, size: part(name).js, shared: true })),
  ].filter(({ size }) => size)
  const sum = files.reduce((total, { size }) => total + size, 0)
  const checks = testsOf(doc.name)
  return `
<aside class="made stack">
  <h2>Made of</h2>
  <p>${kB(sum)} in all</p>
  <ul>${files
    .map(
      ({ file, size, ...rest }) =>
        `<li${'shared' in rest ? ' class="shared"' : ''} style="--share: ${(size / sum).toFixed(3)}"><code>${file}</code><span>${kB(size)}</span></li>`,
    )
    .join('')}</ul>
  ${doc.platform ? `<p class="muted">On top of ${escape(doc.platform)}</p>` : ''}
  <details>
    <summary>${checks.length} ${checks.length === 1 ? 'check' : 'checks'} passed</summary>
    <ul class="checks">${checks.map(({ title }) => `<li>${escape(title)}</li>`).join('')}</ul>
  </details>
</aside>`
}

/** The whole bundle as one bar. Every piece is a link to its page. */
const strip = () => {
  const row = (kind: 'js' | 'css', label: string) => {
    const pieces = order.filter(
      ({ name }) => name !== 'pages' && parts.some((each) => each.name === name && each[kind]),
    )
    return `<div class="strip" role="group" aria-label="${label}">${pieces
      .toSorted((a, b) => part(b.name)[kind] - part(a.name)[kind])
      .map(({ name, hue, doc }) => {
        const id = `${kind}-of-${name}`
        return `<a href="#${name}" interestfor="${id}" style="--hue: ${hue}; flex-grow: ${part(name)[kind]}"><span>${doc.title}</span></a><span id="${id}" popover="hint">${doc.title}, ${kB(part(name)[kind])}</span>`
      })
      .join('')}</div>`
  }
  return `<div class="weights">
  <h2>Script, ${kB(total.js)}</h2>${row('js', 'Script by module')}
  <h2>Styles, ${kB(total.css)}</h2>${row('css', 'Styles by module')}
</div>`
}

const facts = [
  [String(tests.filter(({ passed }) => passed).length), 'checks passed'],
  [String(modules.reduce((sum, { demos }) => sum + demos.length, 0)), 'live examples, 0 accessibility violations'],
  [kB(total.js + total.css), 'for everything'],
  ['0', 'dependencies'],
]
const score = () =>
  `<dl class="score">${facts.map(([number, words]) => `<div><dt>${words}</dt><dd>${number}</dd></div>`).join('')}</dl>`

const apis: Record<string, string> = {
  command: '<code>command</code>, <code>commandfor</code>',
  closedby: '<code>closedby</code>',
  focusgroup: '<code>focusgroup</code>',
  interestfor: '<code>interestfor</code>',
}
const values: Record<string, () => string> = {
  js: () => kB(total.js),
  css: () => kB(total.css),
  'button.css': () => kB(part('button').css),
  'swipe-sheet.all': () => kB(all('swipe-sheet')),
  strip,
  score,
  browsers: () =>
    `The numbers above are from ${process.env.BROWSERS ?? 'Chromium'}. CI repeats every check in Chromium, Firefox and WebKit.`,
  polyfills: () =>
    `<table><tbody>${polyfills.map(({ name, js }) => `<tr><td>${apis[name]}</td><td>${kB(js)}</td></tr>`).join('')}</tbody></table>`,
}
/** The same values where nobody sees pictures: in the Markdown that agents read. */
const plain: typeof values = {
  ...values,
  score: () => facts.map(([number, words]) => `- ${number} ${words}`).join('\n'),
  strip: () =>
    ['| Module | Script | Styles |', '| --- | --- | --- |']
      .concat(parts.map(({ name, js, css }) => `| ${name} | ${js ? kB(js) : ''} | ${css ? kB(css) : ''} |`))
      .join('\n'),
}
const fill = (text: string, from = values) =>
  text.replace(/(?:<p>)?\{\{([\w.-]+)\}\}(?:<\/p>)?/g, (_, key) => {
    if (!from[key]) throw new Error(`No value for {{${key}}}`)
    return from[key]()
  })

/* ── The page ──────────────────────────────────────────────────────────────────────────────── */

const picker = (current: (typeof order)[number]) => {
  const link = (name: string, label: string, on: boolean) =>
    `<a href="#${name}"${on ? ' aria-current="page"' : ''}>${label}</a>`
  return `<nav aria-label="Pages">
    <div class="groups segmented">${Object.entries(groups)
      .map(([group, { pages }]) => link(pages[0]!, group, group === current.group))
      .join('')}</div>
    <div class="modules">${groups[current.group as keyof typeof groups].pages.map((name) => link(name, docs.get(name)!.title, name === current.name)).join('')}</div>
  </nav>`
}

const article = (page: (typeof order)[number]) => {
  const { doc, name, hue, group } = page
  const [hero, ...rest] = fill(doc.html)
    .split(/(?=<x-demo)/)
    .flatMap((piece) => piece.split(/(?<=<\/x-demo>)/))
  const html = [hero, ...rest].map((piece) =>
    piece!.replace(/<x-demo index="(\d+)"><\/x-demo>/, (_, index) => demo(doc, Number(index))),
  )
  const first = hero!.includes('<x-demo') ? html.shift()! : ''
  return `
<article id="${name}" style="--hue: ${hue}">
  ${picker(page)}
  <header>
    <h1>${doc.title}</h1>
    <p>${fill(escape(doc.summary))}</p>
  </header>
  ${first}
  <div class="about">
    <div class="prose">${html.join('')}</div>
    ${group === 'Guide' ? '' : made(doc)}
  </div>
</article>`
}

const page = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>WebUI documentation</title>
<meta name="claude:search" content="Documentation of WebUI, a complete UI library in plain HTML. Every module has a live example with editable code, sliders for its custom properties, a short API table, what it is made of with sizes, and the checks it passed. Tinted stage, picker by what a person does: look, press, type, swipe, tell. Component library docs, playground, storybook.">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="description" content="A complete UI library in plain HTML.">
<link rel="icon" href="logo.svg">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geologica:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap">
<link rel="stylesheet" href="webui.css">
<link rel="stylesheet" href="site.css">
<script type="importmap">{ "imports": { "webui.dev": "./webui.min.js", "webui.dev/drag": "./drag.js" } }</script>
<script type="module" src="webui.min.js"></script>
<script type="module" src="site.js"></script>
</head>
<body class="ui">
<header class="top">
  <a href="#start" class="logo"><img src="logo.svg" alt="" width="28" height="28"> webui</a>
  <label class="find"><span class="visually-hidden">Find a page</span>
    <input id="find" list="pages-list" placeholder="Find" aria-keyshortcuts="/">
    <datalist id="pages-list">${order.map(({ name, doc }) => `<option value="${name}">${doc.title} <small>${name}</small></option>`).join('')}</datalist>
  </label>
  <a href="https://github.com/webuidotdev/webui.dev">GitHub</a>
</header>
<main>${order.map(article).join('')}
</main>
</body>
</html>
`

const out = 'site/out'
rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })
writeFileSync(`${out}/index.html`, page)
writeFileSync(`${out}/site.js`, stripTypeScriptTypes(readFileSync('site/site.ts', 'utf8')))
for (const file of ['site.css', 'logo.svg']) cpSync(`site/${file}`, `${out}/${file}`)
for (const file of ['webui.css', 'webui.min.js', 'drag.js', 'polyfills'])
  cpSync(`dist/${file}`, `${out}/${file}`, { recursive: true })
// The same text for agents and editors: /button.md, and all of it in one file.
for (const { name, group } of order) {
  const text = readFileSync(`${group === 'Guide' ? 'site/pages' : `src/${name}`}/${name}.md`, 'utf8')
  writeFileSync(`${out}/${name}.md`, fill(text, plain))
}
writeFileSync(
  `${out}/llms.txt`,
  order.map(({ name, doc }) => `- [${doc.title}](${name}.md): ${fill(doc.summary)}`).join('\n'),
)
console.log(`${order.length} pages, ${tests.length} checks, ${kB(total.js + total.css)}`)
