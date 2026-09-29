import { Comment, Fragment, isVNode, Text, type VNode } from 'vue'
import type { DemoFiles } from '#shared/demo'

/** A fenced code block handed to a component through its slot. */
export interface CodeFile {
  /** Tab label: the file name from the fence (```html [card.html]), else the language. */
  name: string
  /** Normalized language: html, css, js, or another language that is shown but not run. */
  language: string
  code: string
  /** The highlighted block, rendered again with `bare` by the component. */
  vnode?: VNode
}

const runnable: Record<string, string> = { html: 'html', css: 'css', js: 'js', javascript: 'js', mjs: 'js' }
const labels: Record<string, string> = { html: 'HTML', css: 'CSS', js: 'JavaScript', ts: 'TypeScript', vue: 'Vue', jsx: 'JSX', tsx: 'TSX', svelte: 'Svelte', json: 'JSON' }

function flatten(nodes: unknown[]): VNode[] {
  return nodes.flatMap((node) => {
    if (!isVNode(node) || node.type === Comment || node.type === Text) return []
    if (node.type === Fragment && Array.isArray(node.children)) return flatten(node.children)
    return [node]
  })
}

/** The fenced code blocks among slot content (MDC renders them as ProsePre with a `code` prop). */
export function codeFiles(nodes: unknown[] | undefined): CodeFile[] {
  return flatten(nodes ?? [])
    .filter((node) => typeof node.props?.code === 'string')
    .map((node) => {
      const props = node.props as { code: string; language?: string | null; filename?: string | null }
      const raw = (props.language ?? 'text').toLowerCase()
      const language = runnable[raw] ?? raw
      return { name: props.filename || labels[language] || language.toUpperCase(), language, code: props.code, vnode: node }
    })
}

/** HTML, CSS and JavaScript to run: every block of a language, in order. */
export function runnableFiles(files: CodeFile[]): DemoFiles {
  const join = (language: string) =>
    files
      .filter((file) => file.language === language)
      .map((file) => file.code)
      .join('\n\n')
  return { html: join('html'), css: join('css') || undefined, js: join('js') || undefined }
}
