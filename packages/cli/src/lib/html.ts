export interface HeadNode {
  tag: string
  attrs: Record<string, string>
  text: string
  raw: string
  start: number
  end: number
}

export interface Head {
  /** Offset right after the `<head>` start tag. */
  start: number
  /** Offset of `</head>` (or of the first body content when the end tag is omitted). */
  end: number
  nodes: HeadNode[]
}

const rawText = new Set(['script', 'style', 'title', 'noscript', 'template', 'textarea'])
const attributePattern = /([^\s"'>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g

/** A small tokenizer for the children of `<head>`: enough for well-formed documents, no dependencies. */
export function parseHead(html: string): Head | undefined {
  const open = /<head(?:\s[^>]*)?>/i.exec(html)
  if (!open) return undefined
  const nodes: HeadNode[] = []
  let i = open.index + open[0].length
  const start = i

  while (i < html.length) {
    while (i < html.length && /\s/.test(html[i]!)) i++
    if (html.startsWith('<!--', i)) {
      const close = html.indexOf('-->', i + 4)
      i = close === -1 ? html.length : close + 3
      continue
    }
    if (/^<\/head\s*>/i.test(html.slice(i, i + 8)) || /^<body[\s>]/i.test(html.slice(i, i + 6))) break
    if (html[i] !== '<') {
      const next = html.indexOf('<', i)
      i = next === -1 ? html.length : next
      continue
    }
    const nameMatch = /^<([a-zA-Z][\w:-]*)/.exec(html.slice(i))
    if (!nameMatch) {
      i++
      continue
    }
    const tag = nameMatch[1]!.toLowerCase()
    const tagEnd = findTagEnd(html, i)
    const attrs = parseAttributes(html.slice(i + nameMatch[0].length, html[tagEnd - 2] === '/' ? tagEnd - 2 : tagEnd - 1))
    let end = tagEnd
    let text = ''
    if (rawText.has(tag)) {
      const closePattern = new RegExp(`</${tag}\\s*>`, 'ig')
      closePattern.lastIndex = tagEnd
      const close = closePattern.exec(html)
      text = html.slice(tagEnd, close ? close.index : html.length)
      end = close ? close.index + close[0].length : html.length
    }
    nodes.push({ tag, attrs, text, raw: html.slice(i, end), start: i, end })
    i = end
  }
  return { start, end: i, nodes }
}

function findTagEnd(html: string, from: number) {
  let quote: string | undefined
  for (let i = from; i < html.length; i++) {
    const char = html[i]
    if (quote) {
      if (char === quote) quote = undefined
    } else if (char === '"' || char === '\'') {
      quote = char
    } else if (char === '>') {
      return i + 1
    }
  }
  return html.length
}

export function parseAttributes(source: string) {
  const attrs: Record<string, string> = {}
  for (const match of source.matchAll(attributePattern)) {
    const name = match[1]!.toLowerCase()
    attrs[name] = match[2] ?? match[3] ?? match[4] ?? ''
  }
  return attrs
}

/**
 * capo.js weights (higher comes first): 10 meta charset/viewport/base, 9 title,
 * 8 preconnect, 7 async script, 6 @import styles, 5 sync script, 4 sync styles,
 * 3 preload, 2 deferred script, 1 prefetch/prerender/speculation rules, 0 the rest.
 *
 * One documented deviation: the `color-scheme` and `text-scale` metas sit with the
 * first metas because they affect first paint.
 */
export function capoWeight(node: Pick<HeadNode, 'tag' | 'attrs' | 'text'>): number {
  const { tag, attrs } = node
  const has = (name: string) => name in attrs
  const lower = (name: string) => attrs[name]?.toLowerCase().trim()
  const printOnly = lower('media') === 'print'

  if (tag === 'base') return 10
  if (tag === 'meta') {
    if (has('charset')) return 10
    const name = lower('name')
    if (name === 'viewport' || name === 'color-scheme' || name === 'text-scale') return 10
    const equiv = lower('http-equiv')
    if (equiv && ['accept-ch', 'content-security-policy', 'content-type', 'default-style', 'delegate-ch', 'origin-trial', 'x-dns-prefetch-control'].includes(equiv)) return 10
    return 0
  }
  if (tag === 'title') return 9
  if (tag === 'link') {
    const rel = lower('rel')
    if (rel === 'preconnect') return 8
    if ((rel === 'preload' || rel === 'modulepreload') && lower('fetchpriority') === 'high') return 8
    if (rel === 'stylesheet' && !printOnly) return 4
    if (rel === 'preload' || rel === 'modulepreload') return 3
    if (rel === 'prefetch' || rel === 'dns-prefetch' || rel === 'prerender') return 1
    return 0
  }
  if (tag === 'script') {
    const type = lower('type') ?? ''
    if (has('src') && has('async')) return 7
    if (type === 'speculationrules') return 1
    if (has('src') && (has('defer') || type === 'module')) return 2
    if (type.includes('json')) return 0
    return 5
  }
  if (tag === 'style') {
    if (printOnly) return 0
    return /@import/.test(node.text) ? 6 : 4
  }
  return 0
}

/**
 * Inserts markup into `<head>` before the first child with a lower capo weight,
 * so new tags land where capo.js expects them. Returns undefined without a `<head>`.
 */
export function insertIntoHead(html: string, markup: string) {
  const head = parseHead(html)
  if (!head) return undefined
  const parsed = parseHead(`<head>${markup}</head>`)
  const node = parsed?.nodes[0]
  if (!node) return html
  const weight = capoWeight(node)
  const before = head.nodes.find(child => capoWeight(child) < weight)
  if (before) {
    const indent = lineIndent(html, before.start)
    return `${html.slice(0, before.start)}${markup}\n${indent}${html.slice(before.start)}`
  }
  const last = head.nodes.at(-1)
  const indent = last ? lineIndent(html, last.start) : '  '
  const at = last ? last.end : head.start
  return `${html.slice(0, at)}\n${indent}${markup}${html.slice(at)}`
}

function lineIndent(html: string, offset: number) {
  const lineStart = html.lastIndexOf('\n', offset - 1) + 1
  return /^[ \t]*/.exec(html.slice(lineStart, offset))![0]
}

/**
 * True when the head already has the same kind of tag (same element, same `rel`) for the same URL,
 * ignoring the version in the path, so running `init` twice or after an upgrade adds nothing.
 */
export function headHasTag(html: string, markup: string) {
  const wanted = parseHead(`<head>${markup}</head>`)?.nodes[0]
  if (!wanted) return false
  const unversioned = (value: string | undefined) => value?.replace(/@[^/]+\//, '@/')
  const url = unversioned(wanted.attrs.href ?? wanted.attrs.src)
  return parseHead(html)?.nodes.some(node =>
    node.tag === wanted.tag
    && node.attrs.rel === wanted.attrs.rel
    && unversioned(node.attrs.href ?? node.attrs.src) === url,
  ) ?? false
}
