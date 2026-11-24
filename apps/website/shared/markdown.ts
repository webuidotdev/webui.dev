// A page as Markdown, for people who paste it into an assistant and for agents (`/<page>.md`).
// Nuxt Content stores each body as a parsed tree (minimark); this writes it back out as plain
// GitHub Markdown, and the site's components as what they show: API, keyboard, platform and token
// tables, demos as their code, cards as links, callouts as alerts. Links become absolute, so a
// pasted page still points at the site.
// The tree and the data are passed in (server/utils/markdown.ts), so this stays pure and tested.
import { tiers, type Tier } from './tiers'
import { describeCondition, guidanceFor, hrefOf, labelOf, type EntityRef } from './utils/method'

export type MarkdownNode = string | Element
type Node = MarkdownNode
type Element = [string, Record<string, unknown>, ...Node[]]

/** The manifest fields the API tables read (server/utils/manifest.ts has the full shape). */
export interface ManifestEntry {
  name: string
  description?: string
  summary?: string
  type?: { text?: string }
  default?: string
  attribute?: string
  fieldName?: string
  reflects?: boolean
  readonly?: boolean
  kind?: string
  static?: boolean
  parameters?: { name: string; type?: { text?: string } }[]
  return?: { type?: { text?: string } }
}

export interface ElementDeclaration {
  name: string
  tagName?: string
  attributes?: ManifestEntry[]
  members?: ManifestEntry[]
  events?: ManifestEntry[]
  slots?: ManifestEntry[]
  cssParts?: ManifestEntry[]
  cssStates?: ManifestEntry[]
  cssProperties?: ManifestEntry[]
  commands?: ManifestEntry[]
  timelines?: ManifestEntry[]
  platform?: string[]
  anatomy?: { part: string; selector?: string; required?: boolean; description?: string }[]
  activate?: string
  role?: string
  formAssociated?: boolean
}

/** A platform feature as ::tiers lists it (server/utils/features.ts). */
export interface PlatformFeature {
  found: boolean
  name: string
  baseline: string
  tier: string
  since: { newly: string | null; widely: string | null }
  support: Record<string, string>
  polyfill: string | null
  note?: string
  mdn?: string
  webstatus: string
  detail?: string
  related?: PlatformFeature[]
}

export interface Token {
  name: string
  css: string
  description?: string
}

export interface PatternEntry {
  path: string
  title: string
  description: string
  pattern: string
  categories: string[]
  platform: string[]
}

/** Where the components' data comes from. */
export interface MarkdownSources {
  /** The site's origin, for absolute links. */
  site: string
  declarations: ElementDeclaration[]
  patterns: () => Promise<PatternEntry[]>
  tokens: () => Promise<Token[]>
  /** Features by web-features id, with the notes of the element or pattern given as `context`. */
  features: (ids: string[], context?: string) => Promise<PlatformFeature[]>
}

interface Context extends MarkdownSources {
  /** The element tag or pattern id the page is about: its own notes apply in ::tiers. */
  subject?: string
}

export interface MarkdownPage {
  path: string
  title: string
  description?: string
  body?: { value?: Node[] }
  tag?: string
  status?: string
  apg?: string
  pattern?: string
  categories?: string[]
}

const isElement = (node: Node | undefined): node is Element => Array.isArray(node)
const children = (node: Element) => node.slice(2) as Node[]
const attributes = (node: Element) => node[1]

/** A component prop: `rows="…"` as written, or `:rows` as MDC stores YAML and JSON values. */
function prop<T>(node: Element, name: string): T | undefined {
  const attrs = attributes(node)
  if (attrs[name] !== undefined) return attrs[name] as T
  const bound = attrs[`:${name}`]
  if (typeof bound !== 'string') return bound as T | undefined
  try {
    return JSON.parse(bound) as T
  } catch {
    return undefined
  }
}

const text = (value: unknown) => (typeof value === 'string' ? value : value == null ? '' : String(value))

/** Inline code that survives backticks inside it. */
function code(value: string) {
  const longest = Math.max(0, ...[...value.matchAll(/`+/g)].map(([run]) => run.length))
  const marks = '`'.repeat(longest + 1)
  return longest ? `${marks} ${value} ${marks}` : `${marks}${value}${marks}`
}

/** A fenced block, with a fence longer than any backtick run in the code. */
function fenced(source: string, language = '', filename?: string) {
  const longest = Math.max(2, ...[...source.matchAll(/`+/g)].map(([run]) => run.length))
  const marks = '`'.repeat(longest + 1)
  return `${marks}${language}${filename ? ` [${filename}]` : ''}\n${source.replace(/\n+$/, '')}\n${marks}`
}

const cell = (value: string) => value.replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' ').trim() || ' '

function table(head: string[], rows: string[][]) {
  if (!rows.length) return ''
  return [`| ${head.map(cell).join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...rows.map((row) => `| ${row.map(cell).join(' | ')} |`)].join('\n')
}

/** Text that Markdown would read as an HTML tag: `<button>` in a description stays text. */
const plain = (value: string) => value.replace(/<(?=[a-z/!])/gi, '\\<')

function absolute(href: string, context: Context) {
  return href.startsWith('/') && !href.startsWith('//') ? `${context.site}${href}` : href
}

/** A link; a label that is a lone tag, such as `<dialog>`, reads as code. */
function link(label: string, href: string | undefined, context: Context) {
  const shown = /^<[a-z][\w-]*>$/.test(label) ? code(label) : label
  return href ? `[${shown}](${absolute(href, context)})` : shown
}

const listOf = (items: string[]) => items.map((item) => `- ${item}`).join('\n')

// ------------------------------------------------------------------ inline

function inline(nodes: Node[], context: Context): string {
  return nodes.map((node) => inlineNode(node, context)).join('')
}

function inlineNode(node: Node, context: Context): string {
  if (!isElement(node)) return plain(node)
  const [tag] = node
  const content = () => inline(children(node), context)
  switch (tag) {
    case 'code':
      return code(textContent(node))
    case 'strong':
      return `**${content()}**`
    case 'em':
      return `*${content()}*`
    case 'del':
      return `~~${content()}~~`
    case 'a':
      return link(content(), text(attributes(node).href), context)
    case 'kbd':
      return `<kbd>${textContent(node)}</kbd>`
    case 'br':
      return '<br>'
    case 'img':
      return `![${text(attributes(node).alt)}](${absolute(text(attributes(node).src), context)})`
    case 'link-card':
      return linkCard(node, context)
    default:
      return content()
  }
}

function textContent(node: Node): string {
  return isElement(node) ? children(node).map(textContent).join('') : node
}

// ------------------------------------------------------------------ blocks

const blockTags = new Set(['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'pre', 'blockquote', 'table', 'hr', 'div', 'section', 'template', 'figure', 'style', 'script'])
/** Inline components; every other dash-named tag is a block component. */
const inlineComponents = new Set(['link-card'])
const isBlock = (node: Node) => isElement(node) && (blockTags.has(node[0]) || (node[0].includes('-') && !inlineComponents.has(node[0])) || components[node[0]] !== undefined)

async function blocks(nodes: Node[], context: Context): Promise<string> {
  const parts: string[] = []
  let run: Node[] = []
  const flush = () => {
    const value = inline(run, context).trim()
    if (value) parts.push(value)
    run = []
  }
  for (const node of nodes) {
    if (!isBlock(node)) {
      run.push(node)
      continue
    }
    flush()
    const value = await block(node as Element, context)
    if (value.trim()) parts.push(value.trimEnd())
  }
  flush()
  return parts.join('\n\n')
}

async function block(node: Element, context: Context): Promise<string> {
  const [tag] = node
  const component = components[tag]
  if (component) return component(node, context)
  switch (tag) {
    case 'p':
      return inline(children(node), context).trim()
    case 'h1':
    case 'h2':
    case 'h3':
    case 'h4':
    case 'h5':
    case 'h6':
      return `${'#'.repeat(Number(tag.slice(1)))} ${inline(children(node), context).trim()}`
    case 'ul':
    case 'ol':
      return list(node, context)
    case 'pre':
      return fenced(text(attributes(node).code) || textContent(node), text(attributes(node).language), text(attributes(node).filename) || undefined)
    case 'blockquote':
      return quote(await blocks(children(node), context))
    case 'table':
      return htmlTable(node, context)
    case 'hr':
      return '---'
    case 'style':
    case 'script':
      return ''
    default:
      return blocks(children(node), context)
  }
}

const quote = (value: string) =>
  value
    .split('\n')
    .map((line) => (line ? `> ${line}` : '>'))
    .join('\n')

async function list(node: Element, context: Context) {
  const ordered = node[0] === 'ol'
  const start = Number(attributes(node).start ?? 1)
  const items = children(node).filter((child): child is Element => isElement(child) && child[0] === 'li')
  const rendered = await Promise.all(
    items.map(async (item, index) => {
      const marker = ordered ? `${start + index}. ` : '- '
      const body = await listItem(item, context)
      const indent = ' '.repeat(marker.length)
      return marker + body.replace(/\n(?=.)/g, `\n${indent}`)
    }),
  )
  return rendered.join('\n')
}

/** A list item's text, then its nested lists and blocks: tight under text, loose after a block. */
async function listItem(item: Element, context: Context) {
  const parts: { value: string; list: boolean }[] = []
  let run: Node[] = []
  const flush = () => {
    const value = inline(run, context).trim()
    if (value) parts.push({ value, list: false })
    run = []
  }
  for (const node of children(item)) {
    if (isElement(node) && node[0] === 'input') continue
    if (!isBlock(node)) {
      run.push(node)
      continue
    }
    flush()
    parts.push({ value: await block(node as Element, context), list: node[0] === 'ul' || node[0] === 'ol' })
  }
  flush()
  return parts.map((part, index) => (index === 0 ? part.value : `${part.list ? '\n' : '\n\n'}${part.value}`)).join('')
}

function htmlTable(node: Element, context: Context) {
  const rows = (section: string) =>
    children(node)
      .filter((child): child is Element => isElement(child) && child[0] === section)
      .flatMap((part) => children(part).filter((row): row is Element => isElement(row) && row[0] === 'tr'))
      .map((row) => children(row).filter(isElement).map((cellNode) => inline(children(cellNode), context)))
  const [head = [], ...rest] = [...rows('thead'), ...rows('tbody')]
  return table(head, rest)
}

// ------------------------------------------------------------------ components

type Component = (node: Element, context: Context) => Promise<string> | string

const sentence = (name: string) => name.charAt(0).toUpperCase() + name.slice(1).replaceAll('-', ' ')

function linkCard(node: Element, context: Context) {
  const title = text(attributes(node).title)
  const description = text(attributes(node).description)
  return `${link(title, text(attributes(node).to), context)}${description ? `: ${description}` : ''}`
}

async function patternLine(name: string, context: Context) {
  const entry = (await context.patterns()).find((pattern) => pattern.pattern === name)
  if (!entry) return `\`${name}\``
  return `${link(entry.title, entry.path, context)}${entry.description ? `: ${entry.description}` : ''}`
}

const declarationOf = (tag: string | undefined, context: Context) => context.declarations.find((declaration) => declaration.tagName === tag)

const alerts: Record<string, string> = { info: 'NOTE', tip: 'TIP', success: 'TIP', warning: 'WARNING', danger: 'CAUTION' }

const month = new Intl.DateTimeFormat('en', { month: 'short', year: 'numeric', timeZone: 'UTC' })
/** web-features writes approximate dates as "≤2020-03-24". */
function since(date: string | null) {
  const match = date?.match(/(\d{4}-\d{2}-\d{2})/)
  if (!match) return 'an earlier release'
  const formatted = month.format(new Date(`${match[1]}T00:00:00Z`))
  return date?.startsWith('≤') ? `${formatted} or earlier` : formatted
}

function baseline(feature: PlatformFeature) {
  if (!feature.found) return 'Not in web-features yet'
  if (feature.baseline === 'widely') return `Widely available since ${since(feature.since.widely)}`
  if (feature.baseline === 'newly') return `Newly available since ${since(feature.since.newly)}`
  return 'Limited availability'
}

const browserNames: Record<string, string> = { chrome: 'Chrome', edge: 'Edge', firefox: 'Firefox', safari: 'Safari', safari_ios: 'Safari on iOS' }
function browsersOf(feature: PlatformFeature) {
  return Object.entries(browserNames)
    .filter(([id]) => id !== 'safari_ios' || feature.support.safari_ios !== feature.support.safari)
    .map(([id, name]) => `${name} ${feature.support[id] ? `${feature.support[id]}+` : 'no'}`)
    .join(', ')
}

/** The tokens each ::tokens kind draws (app/components/tokens). */
const tokenKinds: Record<string, RegExp> = {
  ramps: /^--(gray|accent|red|amber|green|blue)-\d+$|^--gray-a\d+$/,
  roles: /^--color-(accent|danger|warning|success|info)-/,
  type: /^--(text|leading|font|tracking)-/,
  space: /^--space-\d$/,
  radius: /^--radius-(xs|sm|md|lg|xl|2xl|3xl|4xl|full)$/,
  shadow: /^--shadow-(\d|border|border-hover)$/,
  easing: /^--(ease|spring)-/,
  duration: /^--(duration|stagger)-/,
}

/** "Opens the list" for `ArrowDown`, "Shift+Tab" as two keys. */
const keysOf = (keys: string | string[]) =>
  [keys]
    .flat()
    .map((combo) => combo.split('+').map((key) => `<kbd>${key}</kbd>`).join('+'))
    .join(' or ')

const components: Record<string, Component> = {
  async demo(node, context) {
    const title = text(attributes(node).title) || (attributes(node).pattern ? sentence(text(attributes(node).pattern)) : '')
    const body = await blocks(children(node), context)
    return [title ? `**Example: ${title}**` : '', body].filter(Boolean).join('\n\n')
  },

  async anatomy(node, context) {
    const own = prop<{ name?: string; part?: string; selector?: string; required?: boolean; description?: string }[]>(node, 'parts') ?? []
    const parts = own.length ? own : (declarationOf(text(attributes(node).tag) || undefined, context)?.anatomy ?? [])
    const rows = parts.map((part) => [
      code(('name' in part ? part.name : undefined) ?? part.part ?? ''),
      part.selector ? code(part.selector) : '',
      part.required ? 'Yes' : 'No',
      part.description ?? '',
    ])
    return [await blocks(children(node), context), table(['Part', 'Selector', 'Required', 'Description'], rows)].filter(Boolean).join('\n\n')
  },

  api(node, context) {
    const tag = text(attributes(node).tag)
    const element = declarationOf(tag, context)
    if (!element) return `See the API of \`<${tag}>\` on ${link('its page', `/elements/${tag}`, context)}.`
    const describe = (entry: ManifestEntry) => (entry.description ?? entry.summary ?? '').trim()
    const fields = (element.members ?? []).filter((member) => member.kind === 'field' && !member.static)
    const named = new Set(fields.map((field) => field.name))
    const attributeOnly = (element.attributes ?? []).filter((attribute) => !named.has(attribute.fieldName ?? attribute.name))
    const properties = [
      ...fields.map((field) => ({ ...field, property: true })),
      ...attributeOnly.map((attribute) => ({ ...attribute, attribute: attribute.name, property: false })),
    ]
    const methods = (element.members ?? []).filter((member) => member.kind === 'method' && !member.static)
    const signature = (method: ManifestEntry) =>
      `${method.name}(${(method.parameters ?? []).map((parameter) => `${parameter.name}${parameter.type?.text ? `: ${parameter.type.text}` : ''}`).join(', ')})${method.return?.type?.text ? `: ${method.return.type.text}` : ''}`

    const summary = [
      `\`<${element.tagName}>\` is the class \`${element.name}\`.`,
      element.role ? `Its default role is \`${element.role}\`.` : '',
      element.formAssociated ? 'It takes part in forms.' : '',
      element.activate && element.activate !== 'connect' ? `Its behavior loads on \`${element.activate}\`.` : '',
    ]
      .filter(Boolean)
      .join(' ')

    const sections = [
      summary,
      properties.length
        ? `### Attributes and properties\n\n${table(
            ['Property', 'Attribute', 'Type', 'Default', 'Description'],
            properties.map((entry) => [
              entry.property ? code(entry.name) : '—',
              [entry.attribute ? code(entry.attribute) : '—', entry.reflects ? '(reflects)' : '', entry.readonly ? '(read-only)' : ''].filter(Boolean).join(' '),
              code(entry.type?.text ?? 'string'),
              entry.default ? code(entry.default) : '—',
              describe(entry),
            ]),
          )}`
        : '',
      methods.length ? `### Methods\n\n${table(['Method', 'Description'], methods.map((method) => [code(signature(method)), describe(method)]))}` : '',
      ...[
        { title: 'Events', entries: element.events, format: (entry: ManifestEntry) => entry.name, type: true },
        { title: 'Commands', entries: element.commands, format: (entry: ManifestEntry) => entry.name },
        { title: 'States', entries: element.cssStates, format: (entry: ManifestEntry) => `:state(${entry.name})` },
        { title: 'Parts', entries: element.cssParts, format: (entry: ManifestEntry) => `::part(${entry.name})` },
        { title: 'CSS variables', entries: element.cssProperties, format: (entry: ManifestEntry) => entry.name },
        { title: 'Timelines', entries: element.timelines, format: (entry: ManifestEntry) => entry.name },
        { title: 'Slots', entries: element.slots, format: (entry: ManifestEntry) => (entry.name ? `slot="${entry.name}"` : 'default') },
      ]
        .filter((section) => section.entries?.length)
        .map(
          ({ title, entries = [], format, type }) =>
            `### ${title}\n\n${table(
              type ? ['Name', 'Type', 'Description'] : ['Name', 'Description'],
              entries.map((entry) => (type ? [code(format(entry)), code(entry.type?.text ?? 'Event'), describe(entry)] : [code(format(entry)), describe(entry)])),
            )}`,
        ),
    ]
    return sections.filter(Boolean).join('\n\n')
  },

  async tiers(node, context) {
    const features = text(attributes(node).features)
    const tag = text(attributes(node).tag) || undefined
    const pattern = text(attributes(node).pattern) || undefined
    const ids = features
      ? features.split(',').map((id) => id.trim()).filter(Boolean)
      : tag
        ? (declarationOf(tag, context)?.platform ?? [])
        : pattern
          ? ((await context.patterns()).find((entry) => entry.pattern === pattern)?.platform ?? [])
          : []
    if (!ids.length) return ''
    const found = await context.features(ids, text(attributes(node).context) || tag || pattern || context.subject)
    const rows = found.flatMap((feature) =>
      [feature, ...(feature.related ?? [])].map((entry, index) => [
        `${index ? '↳ ' : ''}${link(entry.name, entry.mdn ?? entry.webstatus, context)}`,
        `${baseline(entry)}${entry.polyfill ? `, polyfilled with ${entry.polyfill}` : ''}. ${browsersOf(entry)}`,
        tiers[entry.tier as Tier]?.label ?? entry.tier,
        [entry.note, entry.detail].filter(Boolean).join(' '),
      ]),
    )
    return table(['Feature', 'Support', 'Tier', 'Where it is missing'], rows)
  },

  'tier-legend'() {
    return table(
      ['Tier', 'Meaning'],
      Object.values(tiers).map((tier) => [`${tier.emoji} ${tier.label}`, tier.description]),
    )
  },

  'keyboard-map'(node) {
    const keys = prop<{ keys: string | string[]; action: string }[]>(node, 'keys') ?? []
    return table(['Keys', 'Action'], keys.map((entry) => [keysOf(entry.keys), entry.action]))
  },

  'props-table'(node) {
    const rows = prop<{ name: string; type?: string; default?: unknown; description?: string }[]>(node, 'rows') ?? []
    return table(
      [text(attributes(node).name) || 'Name', 'Type', 'Default', 'Description'],
      rows.map((row) => [code(row.name), row.type ? code(row.type) : '', row.default !== undefined ? code(String(row.default)) : '—', row.description ?? '']),
    )
  },

  async tokens(node, context) {
    const kind = text(attributes(node).kind) || 'list'
    const prefix = text(attributes(node).prefix)
    const filter = tokenKinds[kind]
    const shown = (await context.tokens()).filter((token) => (prefix ? token.name.startsWith(prefix) : filter ? filter.test(token.name) : true))
    return table(['Token', 'Value', 'Description'], shown.map((token) => [code(token.name), code(token.css), token.description ?? '']))
  },

  /** A diagram drawn from Mermaid: its source, which agents read as well as people read the SVG. */
  async diagram(node) {
    const title = text(attributes(node).title)
    return [title ? `**${title}**` : '', fenced(text(attributes(node).source), 'mermaid')].filter(Boolean).join('\n\n')
  },

  async 'card-grid'(node, context) {
    const cards = children(node).flatMap((child) => (isElement(child) && child[0] === 'p' ? children(child) : [child])).filter(isElement)
    const lines = await Promise.all(
      cards.map((card) => (card[0] === 'pattern-card' ? patternLine(text(attributes(card).name), context) : card[0] === 'link-card' ? linkCard(card, context) : inline(children(card), context))),
    )
    return listOf(lines.filter(Boolean))
  },

  'link-card': (node, context) => linkCard(node, context),

  'pattern-card': (node, context) => patternLine(text(attributes(node).name), context),

  async 'pattern-grid'(node, context) {
    const category = text(attributes(node).category)
    const limit = Number(attributes(node).limit) || undefined
    const matching = (await context.patterns()).filter((entry) => !category || entry.categories.includes(category)).slice(0, limit)
    return listOf(matching.map((entry) => `${link(entry.title, entry.path, context)}${entry.description ? `: ${entry.description}` : ''}`))
  },

  async callout(node, context) {
    const alert = alerts[text(attributes(node).tone)] ?? 'NOTE'
    const title = text(attributes(node).title)
    const body = await blocks(children(node), context)
    return quote(`${[`[!${alert}]`, title ? `**${title}**` : ''].filter(Boolean).join('\n')}\n\n${body}`)
  },

  async annotated(node, context) {
    const slots = children(node).filter(isElement)
    const slot = (name: string) => slots.filter((child) => child[0] === 'template' && Object.keys(attributes(child)).some((key) => key === `v-slot:${name}` || key === `#${name}`))
    const snippet = await blocks(slot('code').flatMap(children), context)
    const rest = children(node).filter((child) => !(isElement(child) && child[0] === 'template' && slot('code').includes(child)))
    const tier = text(attributes(node).tier) as Tier
    const source = text(attributes(node).source)
    const meta = [tiers[tier] ? `${tiers[tier].emoji} ${tiers[tier].label}.` : '', source ? `From ${link(source, text(attributes(node).href) || undefined, context)}.` : '']
      .filter(Boolean)
      .join(' ')
    return [snippet, await blocks(rest, context), meta ? `*${meta}*` : ''].filter(Boolean).join('\n\n')
  },

  async tabs(node, context) {
    const items = children(node).filter(isElement)
    // One package manager stands for all of them, as the site's picker shows one at a time.
    const shown = attributes(node).sync === 'package-manager' ? items.slice(0, 1) : items
    const parts = await Promise.all(
      shown.map(async (item) => (item[0] === 'tab' ? [text(attributes(item).label) ? `**${text(attributes(item).label)}**` : '', await blocks(children(item), context)].filter(Boolean).join('\n\n') : block(item, context))),
    )
    return parts.filter(Boolean).join('\n\n')
  },
}

// ------------------------------------------------------------------ "When to use"

function whenToUse(entity: { kind: 'element' | 'pattern'; id: string }, context: Context) {
  const guidance = guidanceFor(entity)
  if (!guidance.use.length && !guidance.avoid.length) return ''
  const refs = (entries: readonly EntityRef[]) => entries.map((ref) => link(labelOf(ref), hrefOf(ref), context)).join(', ')
  return [
    '## When to use',
    listOf(
      guidance.use.map(({ job, rule }) => {
        const situation = describeCondition(job, rule.when)
          .map(({ answer }) => answer)
          .join(', ')
        return `${link(job.question, `/method/jobs#${job.id}`, context)}${situation ? ` (${situation})` : ''}: ${rule.because}`
      }),
    ),
    guidance.avoid.length ? `### Not when\n\n${listOf(guidance.avoid.map(({ rule, because }) => `${because} Instead: ${refs(rule.choose)}.`))}` : '',
    guidance.alternatives.length ? `### Alternatives\n\n${refs(guidance.alternatives)}` : '',
    guidance.planned.length ? `### Planned\n\n${refs(guidance.planned)}` : '',
  ]
    .filter(Boolean)
    .join('\n\n')
}

// ------------------------------------------------------------------ the page

export async function pageToMarkdown(page: MarkdownPage, kind: 'docs' | 'elements' | 'patterns', sources: MarkdownSources) {
  const context: Context = { ...sources, subject: page.tag ?? page.pattern }

  const meta =
    kind === 'elements' && page.tag
      ? [code(`<${page.tag}>`), page.status === 'stable' ? 'Stable' : 'Experimental', page.apg ? link('ARIA pattern', page.apg, context) : ''].filter(Boolean).join(' · ')
      : kind === 'patterns' && page.pattern
        ? [...(page.categories ?? []).map(sentence), page.status === 'stable' ? 'Stable' : 'Experimental', `Add it: ${code(`npx webui.dev add ${page.pattern}`)}`].join(' · ')
        : ''

  const body = await blocks(page.body?.value ?? [], context)
  const guidance = kind === 'elements' && page.tag ? whenToUse({ kind: 'element', id: page.tag }, context) : kind === 'patterns' && page.pattern ? whenToUse({ kind: 'pattern', id: page.pattern }, context) : ''

  return `${[`# ${plain(page.title)}`, page.description ? quote(plain(page.description)) : '', meta, body, guidance].filter(Boolean).join('\n\n')}\n`
}
