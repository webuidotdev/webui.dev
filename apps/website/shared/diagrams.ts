// ```mermaid code blocks become diagrams at content build time (nuxt.config.ts,
// content:file:afterParse): beautiful-mermaid lays them out as SVG without a browser, and the SVG
// joins the page as elements, not markup. Its <style> element (a web font import and derived
// colors) and the root style attribute are dropped, so a strict CSP needs nothing for them:
// app/assets/css/components.css colors diagrams from design tokens instead. Ids get a prefix,
// so two diagrams on a page don't share arrowheads.
import { renderMermaidSVG } from 'beautiful-mermaid'

type Element = [string, Record<string, unknown>, ...Node[]]
type Node = Element | string

const entities: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
const decode = (text: string) =>
  text.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
    if (entity[0] === '#') return String.fromCodePoint(entity[1]?.toLowerCase() === 'x' ? Number.parseInt(entity.slice(2), 16) : Number(entity.slice(1)))
    return entities[entity] ?? match
  })

/** Parses the renderer's SVG (well-formed, double-quoted attributes) into a minimark tree. */
export function svgToNodes(svg: string): Element | undefined {
  const root: Element = ['root', {}]
  const stack: Element[] = [root]
  const tokens = /<!--[\s\S]*?-->|<\/([\w:-]+)\s*>|<([\w:-]+)((?:\s+[\w:-]+="[^"]*")*)\s*(\/?)>|([^<]+)/g
  for (const [, close, open, attributes = '', selfClosing, text] of svg.matchAll(tokens)) {
    const parent = stack.at(-1)
    if (!parent) break
    if (close) {
      stack.pop()
    } else if (open) {
      const props = Object.fromEntries([...attributes.matchAll(/([\w:-]+)="([^"]*)"/g)].map(([, name, value]) => [name, decode(value ?? '')]))
      const element: Element = [open, props]
      parent.push(element)
      if (!selfClosing) stack.push(element)
    } else if (text && text.trim()) {
      parent.push(decode(text))
    }
  }
  const svgNode = root.slice(2).find((node): node is Element => Array.isArray(node) && node[0] === 'svg')
  return svgNode
}

/** Drops <style>, the root style attribute and the size; prefixes ids and their references. */
function clean(svg: Element, prefix: string): Element {
  const [, props, ...children] = svg
  const { style: _style, width, height, ...rest } = props
  const rename = (value: unknown) => (typeof value === 'string' ? value.replace(/url\(#([\w-]+)\)/g, `url(#${prefix}$1)`).replace(/^#([\w-]+)$/, `#${prefix}$1`) : value)
  const walk = (node: Node): Node[] => {
    if (typeof node === 'string') return [node]
    const [tag, attributes, ...kids] = node
    if (tag === 'style') return []
    const renamed = Object.fromEntries(Object.entries(attributes).map(([name, value]) => [name, name === 'id' ? `${prefix}${value}` : rename(value)]))
    return [[tag, renamed, ...kids.flatMap(walk)]]
  }
  // The intrinsic size stays as the aspect ratio; CSS scales the diagram to the column.
  return ['svg', { ...rest, 'data-width': width, 'data-height': height }, ...children.flatMap(walk)]
}

let count = 0

/** Replaces every ```mermaid block of a parsed page with a ::diagram holding its SVG. */
export function renderDiagrams(nodes: Node[], file = '') {
  for (const [index, node] of nodes.entries()) {
    if (!Array.isArray(node)) continue
    const [tag, attributes, ...children] = node
    if (tag === 'pre' && attributes.language === 'mermaid' && typeof attributes.code === 'string') {
      const source = attributes.code.trim()
      try {
        const svg = svgToNodes(renderMermaidSVG(source, { transparent: true, font: 'inherit' }))
        if (!svg) throw new Error('no <svg> in the output')
        const title = typeof attributes.filename === 'string' ? attributes.filename : undefined
        nodes[index] = ['diagram', { source, ...(title ? { title } : {}) }, clean(svg, `d${++count}-`)]
      } catch (error) {
        console.warn(`[website] A mermaid diagram in ${file || 'a page'} stays code: ${(error as Error).message}`)
      }
      continue
    }
    renderDiagrams(children, file)
  }
}
