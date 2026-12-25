import { existsSync, globSync, readFileSync } from 'node:fs'
import { basename, dirname } from 'node:path'
import { Marked } from 'marked'

export type Knob = { property: string; min: string; max: string; step: string; unit: string; value: string }
export type Doc = {
  name: string
  group: string
  title: string
  summary: string
  /** The browser features it stands on. */
  platform: string
  knobs: Knob[]
  /** The markup of every ```html demo block: shown live, shown as code, and used as the fixture in tests. */
  demos: string[]
  html: string
}

const escape = (text: string) => text.replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`)

/** One module's page, read from the Markdown that lives next to its code. */
export function readDoc(file: string): Doc {
  const [, head = '', body = ''] = /^---\n([^]*?)\n---\n([^]*)$/.exec(readFileSync(file, 'utf8')) ?? []
  const meta = Object.fromEntries(
    head.split('\n').map((line) => [line.slice(0, line.indexOf(':')), line.slice(line.indexOf(':') + 1).trim()]),
  )
  const demos: string[] = []

  const marked = new Marked({
    renderer: {
      code({ text, lang }) {
        if (lang === 'html demo') return `<x-demo index="${demos.push(text) - 1}"></x-demo>`
        return `<pre><code data-language="${lang}">${escape(text)}</code></pre>`
      },
      table(token) {
        const cells = (row: typeof token.header, tag: string) =>
          `<tr>${row.map((cell) => `<${tag}>${this.parser.parseInline(cell.tokens)}</${tag}>`).join('')}</tr>`
        const named = token.header.some((cell) => cell.text)
        return `<div class="scroll" tabindex="0" role="region" aria-label="${escape(token.header[0]?.text || meta.title!)}"><table>${
          named ? `<thead>${cells(token.header, 'th')}</thead>` : ''
        }<tbody>${token.rows.map((row) => cells(row, 'td')).join('')}</tbody></table></div>`
      },
    },
  })

  return {
    name: basename(file, '.md'),
    group: meta.group!,
    title: meta.title!,
    summary: meta.summary!,
    platform: meta.platform ?? '',
    knobs: (meta.knobs ?? '')
      .split(';')
      .filter(Boolean)
      .map((knob) => {
        const [property, min, max, step, unit, value] = knob.trim().split(' ') as [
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
  }
}

/** Every module in src. The folder is the list. */
export const readDocs = () =>
  globSync('src/*/').map((folder) => {
    const file = `${folder}/${basename(folder)}.md`
    if (!existsSync(file)) throw new Error(`${dirname(file)} has no ${basename(file)}: every module is documented`)
    return readDoc(file)
  })
