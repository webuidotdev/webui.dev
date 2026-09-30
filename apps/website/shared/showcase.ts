// The element showcase on the home page and the element index: the first live demo of each
// flagship element, taken from its own page, so the showcase always runs the documented code.
import type { DemoFiles } from './demo'

/** The flagship elements, in showcase order (plan §5.1, ★). */
export const flagshipElements = [
  'sheet-view',
  'pop-over',
  'select-picker',
  'toast-region',
  'combo-box',
  'tab-group',
  'scroll-carousel',
  'sortable-list',
] as const

/** A demo's code and the ::demo attributes the showcase honors. */
export interface ShowcaseDemo {
  title?: string
  /** A demo written for a phone keeps a phone's width. */
  device?: 'phone'
  files: DemoFiles
  center: boolean
  padding?: string
}

/** Nuxt Content's compact body: `[tag, props, ...children]` nodes, text as strings. */
type Node = string | [string, Record<string, unknown>, ...Node[]]

const isElement = (node: unknown): node is [string, Record<string, unknown>, ...Node[]] =>
  Array.isArray(node) && typeof node[0] === 'string' && typeof node[1] === 'object' && node[1] !== null

const runnable: Record<string, keyof DemoFiles> = { html: 'html', css: 'css', js: 'js', javascript: 'js', mjs: 'js' }

const length = (value: unknown) => {
  if (value === undefined || value === null || value === '') return undefined
  return /^\d+(\.\d+)?$/.test(String(value)) ? `${value}px` : String(value)
}

/** The first `::demo` in a page body (a minimark tree), as runnable files; undefined without one. */
export function firstDemo(body: unknown): ShowcaseDemo | undefined {
  const value = (body as { value?: unknown } | null)?.value
  if (!Array.isArray(value)) return undefined
  const stack: unknown[] = [...value]
  while (stack.length) {
    const node = stack.shift()
    if (!isElement(node)) continue
    const [tag, props, ...children] = node
    if (tag !== 'demo') {
      stack.unshift(...children)
      continue
    }
    const code: Record<keyof DemoFiles, string[]> = { html: [], css: [], js: [] }
    for (const child of children) {
      if (!isElement(child) || child[0] !== 'pre') continue
      const language = runnable[String(child[1].language ?? '').toLowerCase()]
      if (language && typeof child[1].code === 'string') code[language].push(child[1].code)
    }
    if (!code.html.length) return undefined
    return {
      ...(typeof props.title === 'string' ? { title: props.title } : {}),
      ...(props.device === 'phone' ? { device: 'phone' as const } : {}),
      files: {
        html: code.html.join('\n\n'),
        ...(code.css.length ? { css: code.css.join('\n\n') } : {}),
        ...(code.js.length ? { js: code.js.join('\n\n') } : {}),
      },
      center: props.align !== 'start',
      ...(length(props.padding) ? { padding: length(props.padding) } : {}),
    }
  }
  return undefined
}
