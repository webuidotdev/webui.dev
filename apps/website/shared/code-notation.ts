// Shiki notation comments (app/mdc.config.ts) are marks for the highlighter, not code: they are
// removed from the code a block copies and from its Markdown, at content build time.

/** `// [!code ++]`, `# [!code focus]`, `<!-- [!code hl] -->`, `/* [!code word:x] *\/` and the like. */
const notation = /[ \t]*(?:\/\/|#|<!--|\/\*|--)[ \t]*\[!code [^\]]+\][ \t]*(?:-->|\*\/)?/g

export const stripNotation = (code: string) => code.replace(notation, '')

type Node = [string, Record<string, unknown>, ...unknown[]] | string

/** Removes notation comments from the `code` of every code block in a parsed page (minimark tree). */
export function stripCodeNotation(nodes: unknown[]) {
  for (const node of nodes as Node[]) {
    if (!Array.isArray(node)) continue
    const [tag, attributes, ...children] = node
    if (tag === 'pre' && typeof attributes.code === 'string' && attributes.code.includes('[!code ')) attributes.code = stripNotation(attributes.code)
    stripCodeNotation(children)
  }
}
