import { describe, expect, it } from 'vitest'
import { llmsFull, llmsIndex, outlineOf } from '#shared/llms'
import { buildNavigation } from '#shared/navigation'

const intro = { name: 'webui.dev', description: 'Elements and CSS.', notes: ['Install it.'] }

const docs = [
  { path: '/getting-started', title: 'Introduction', order: 1, description: 'Start here.' },
  { path: '/frameworks', title: 'Frameworks', description: 'Rendered like a <button>.' },
  { path: '/changelog', title: 'Changelog', description: 'What changed.' },
]
const elements = [{ path: '/elements/sheet-view', title: 'Sheet view', tag: 'sheet-view', category: 'Overlays', description: 'A sheet.' }]
const patterns = [{ path: '/patterns/alert-dialog', title: 'Alert dialog', description: 'Confirms.' }]

const outline = outlineOf(buildNavigation(docs, elements, patterns), [
  ...docs,
  ...elements.map((element) => ({ ...element, title: `<${element.tag}>` })),
  ...patterns,
])

describe('llms.txt', () => {
  it('keeps the sidebar order and leaves out pages without Markdown', () => {
    expect(outline.map((group) => group.title)).toEqual(['Getting started', 'Frameworks', 'Elements', 'Patterns', 'Project'])
    // The overview pages are Vue pages: no Markdown twin, so no link.
    expect(outline.flatMap((group) => group.pages.map((page) => page.path))).not.toContain('/elements')
  })

  it('links each page to its Markdown, tags as code and project pages as optional', () => {
    const text = llmsIndex('https://webui.dev', intro, outline)
    expect(text.startsWith('# webui.dev\n\n> Elements and CSS.\n\nInstall it.\n\n## Getting started\n')).toBe(true)
    expect(text).toContain('- [Frameworks](https://webui.dev/frameworks.md): Rendered like a \\<button>.')
    expect(text).toContain('- [`<sheet-view>`](https://webui.dev/elements/sheet-view.md): A sheet.')
    expect(text).toContain('## Optional\n\n- [Changelog](https://webui.dev/changelog.md): What changed.\n')
    expect(text).not.toContain('## Project')
  })

  it('puts every page in one file, each under its address', () => {
    const text = llmsFull('https://webui.dev', intro, [
      { path: '/a', markdown: '# A\n' },
      { path: '/b', markdown: '# B\n' },
    ])
    expect(text).toBe(
      '# webui.dev\n\n> Elements and CSS.\n\nInstall it.\n\n---\n\n<!-- Source: https://webui.dev/a -->\n\n# A\n\n---\n\n<!-- Source: https://webui.dev/b -->\n\n# B\n',
    )
  })
})
