import { globSync, readFileSync } from 'node:fs'
import { join } from 'node:path/posix'
import { Marked } from 'marked'
import { addresses } from '../vite.config.ts'

export type Knob = { property: string; min: string; max: string; step: string; unit: string; value: string }
export type Doc = {
  /** `swipe/drawer`: the path on the site, the import, the file in src. The home page has an empty one. */
  address: string
  title: string
  summary: string
  /** What a person wants when they need it, in a few words. */
  purpose: string
  /** What it is in the page: a tag, an attribute, a class. Not everything needs to be an element. */
  markup: string
  /** What others call it. People look for a sheet and find the drawer. */
  also: string
  /** The browser features it stands on. */
  platform: string
  /** What a person does, by what they do it with: `['touch', 'Pull it']`. */
  ways: [way: string, move: string][]
  /** What the word means alone, what else it can be, what is yours to set, and what it doesn't go with. */
  card: [question: string, answers: string[]][]
  /** Addresses of the pages under this one, in reading order. */
  pages: string[]
  knobs: Knob[]
  /** The markup of every ```html demo block: shown live, shown as code, and used as the fixture in tests. */
  demos: string[]
  html: string
  /** The page as Markdown. */
  text: string
}

export const escape = (text: string) => text.replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`)

/** One page, read from the Markdown that lies next to the code. */
function readDoc(file: string): Doc {
  const text = readFileSync(file, 'utf8')
  const address = file.replace(/^src\/|\.md$/g, '').replace(/(^|\/)index$/, '')
  const [, head = '', body = ''] = /^---\n([^]*?)\n---\n([^]*)$/.exec(text) ?? []
  const meta = Object.fromEntries(
    head.split('\n').map((line) => [line.slice(0, line.indexOf(':')), line.slice(line.indexOf(':') + 1).trim()]),
  )
  const list = (value: string | undefined, separator: string) => (value ? value.split(separator) : [])
  const demos: string[] = []
  /** The heading above what is being written. It names a table that has no name of its own. */
  let section = ''

  const marked = new Marked({
    renderer: {
      code({ text, lang }) {
        if (lang === 'html demo') return `<x-demo index="${demos.push(text) - 1}"></x-demo>`
        return `<pre><code data-language="${lang}">${escape(text)}</code></pre>`
      },
      heading({ text, depth, tokens }) {
        section = text
        return `<h${depth}>${this.parser.parseInline(tokens)}</h${depth}>`
      },
      table(token) {
        const named = token.header.some((cell) => cell.text)
        // Without a row of names the first cell of each row is the name.
        const cells = (row: typeof token.header, tag: string) =>
          `<tr>${row
            .map(({ tokens }, i) => {
              const text = this.parser.parseInline(tokens)
              if (!text) return '<td></td>'
              return named || i ? `<${tag}>${text}</${tag}>` : `<th scope="row">${text}</th>`
            })
            .join('')}</tr>`
        return `<div class="scroll" tabindex="0" role="region" aria-label="${escape(token.header[0]?.text || section || meta.title!)}"><table>${
          named ? `<thead>${cells(token.header, 'th')}</thead>` : ''
        }<tbody>${token.rows.map((row) => cells(row, 'td')).join('')}</tbody></table></div>`
      },
    },
  })

  return {
    address,
    title: meta.title!,
    summary: meta.summary!,
    purpose: meta.for ?? '',
    markup: meta.is ?? '',
    also: meta.also ?? '',
    platform: meta.platform ?? '',
    ways: ['touch', 'cursor', 'keyboard', 'agent'].flatMap((way) => (meta[way] ? [[way, meta[way]]] : [])),
    card: Object.entries({ default: 'By default', values: 'Or', yours: 'Yours to set', clash: 'Not together' }).flatMap(
      ([key, question]) =>
        meta[key]
          ? [[question, meta[key].split('; ').map((answer) => marked.parseInline(answer, { async: false }))]]
          : [],
    ),
    pages: list(meta.pages, ', ').map((page) => join(address, page)),
    knobs: list(meta.knobs, '; ').map((knob) => {
      const [property, min, max, step, unit, value] = knob.split(' ') as [
        string,
        string,
        string,
        string,
        string,
        string,
      ]
      return { property, min, max, step, unit: unit.replaceAll('"', ''), value }
    }),
    html: marked.parse(body, { async: false }),
    demos,
    text,
  }
}

/** Every page in reading order, from the home page down. A page names the ones under it. */
export function readDocs(): Doc[] {
  const left = new Map(
    globSync('{src,docs}/**/*.md')
      .map((file) => [file, readDoc(file)] as const)
      .map(([, doc]) => [doc.address, doc]),
  )
  const walk = (address: string): Doc[] => {
    const doc = left.get(address)
    if (!doc) throw new Error(`webui.dev/${address} has no page`)
    left.delete(address)
    return [doc, ...doc.pages.flatMap(walk)]
  }
  const docs = walk('')
  if (left.size) throw new Error(`No page leads to ${[...left.keys()].join(', ')}`)

  const known = new Set(docs.map(({ address }) => address))
  for (const address of [...addresses('ts'), ...addresses('css')]) {
    // What lies deeper is a part of a module.
    if (address !== 'index' && address.split('/').length < 3 && !known.has(address))
      throw new Error(`webui.dev/${address} can be imported, but has no page`)
  }
  return docs
}
