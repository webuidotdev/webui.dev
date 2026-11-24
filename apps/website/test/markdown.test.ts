import { describe, expect, it } from 'vitest'
import { pageToMarkdown, type MarkdownNode, type MarkdownSources } from '#shared/markdown'

const sources = (overrides: Partial<MarkdownSources> = {}): MarkdownSources => ({
  site: 'https://webui.dev',
  declarations: [],
  patterns: async () => [],
  tokens: async () => [],
  features: async () => [],
  ...overrides,
})

const render = (body: MarkdownNode[], overrides?: Partial<MarkdownSources>) =>
  pageToMarkdown({ path: '/guides/test', title: 'Test', description: 'Every framework renders it like a <button>.', body: { value: body } }, 'docs', sources(overrides))

describe('pageToMarkdown', () => {
  it('starts with the title and the description, with tags kept as text', async () => {
    const markdown = await render([])
    expect(markdown).toBe('# Test\n\n> Every framework renders it like a \\<button>.\n')
  })

  it('writes inline formatting and makes site links absolute', async () => {
    const markdown = await render([
      ['p', {}, 'Use ', ['code', {}, '<dialog>'], ', see ', ['a', { href: '/elements/sheet-view' }, 'the ', ['strong', {}, 'sheet']], ' or ', ['a', { href: '#api' }, 'the API'], '.'],
    ])
    expect(markdown).toContain('Use `<dialog>`, see [the **sheet**](https://webui.dev/elements/sheet-view) or [the API](#api).')
  })

  it('fences code longer than the backticks inside it, with its file name', async () => {
    const markdown = await render([['pre', { language: 'md', filename: 'notes.md', code: 'Run ```npm i```\n' }]])
    expect(markdown).toContain('````md [notes.md]\nRun ```npm i```\n````')
  })

  it('nests lists under their item, tight after text', async () => {
    const markdown = await render([['ul', {}, ['li', {}, 'One', ['ol', {}, ['li', {}, 'First'], ['li', {}, 'Second']]], ['li', {}, 'Two']]])
    expect(markdown).toContain('- One\n  1. First\n  2. Second\n- Two')
  })

  it('writes tables with pipes escaped', async () => {
    const markdown = await render([
      ['table', {}, ['thead', {}, ['tr', {}, ['th', {}, 'Name'], ['th', {}, 'Type']]], ['tbody', {}, ['tr', {}, ['td', {}, ['code', {}, 'side']], ['td', {}, "'top' | 'bottom'"]]]],
    ])
    expect(markdown).toContain("| Name | Type |\n| --- | --- |\n| `side` | 'top' \\| 'bottom' |")
  })

  it('drops highlighter styles', async () => {
    const markdown = await render([['p', {}, 'Text'], ['style', {}, 'html .shiki span { color: red }']])
    expect(markdown).not.toContain('shiki')
  })

  it('writes a demo as its title and code', async () => {
    const markdown = await render([['demo', { title: 'Tones' }, ['pre', { language: 'html', code: '<button>Save</button>' }], ['pre', { language: 'css', code: 'button { color: red }' }]]])
    expect(markdown).toContain('**Example: Tones**\n\n```html\n<button>Save</button>\n```\n\n```css\nbutton { color: red }\n```')
  })

  it('writes a callout as an alert', async () => {
    const markdown = await render([['callout', { tone: 'warning', title: 'Careful' }, ['p', {}, 'It masks everything.']]])
    expect(markdown).toContain('> [!WARNING]\n> **Careful**\n>\n> It masks everything.')
  })

  it('writes cards as a list of links', async () => {
    const markdown = await render(
      [['card-grid', {}, ['link-card', { title: 'Vue', to: '/frameworks/vue', description: 'One module.' }], ['pattern-card', { name: 'alert-dialog' }]]],
      { patterns: async () => [{ path: '/patterns/alert-dialog', title: 'Alert dialog', description: 'Confirms.', pattern: 'alert-dialog', categories: [], platform: [] }] },
    )
    expect(markdown).toContain('- [Vue](https://webui.dev/frameworks/vue): One module.\n- [Alert dialog](https://webui.dev/patterns/alert-dialog): Confirms.')
  })

  it('writes keys and hand-written props from their YAML', async () => {
    const markdown = await render([
      ['keyboard-map', { ':keys': JSON.stringify([{ keys: ['Shift+Tab', 'Tab'], action: 'Moves focus.' }]) }],
      ['props-table', { ':rows': JSON.stringify([{ name: '--gap', type: 'length', default: '1rem', description: 'Space.' }]), name: 'Property' }],
    ])
    expect(markdown).toContain('| <kbd>Shift</kbd>+<kbd>Tab</kbd> or <kbd>Tab</kbd> | Moves focus. |')
    expect(markdown).toContain('| Property | Type | Default | Description |\n| --- | --- | --- | --- |\n| `--gap` | `length` | `1rem` | Space. |')
  })

  it("writes an element's API from the manifest", async () => {
    const markdown = await render([['api', { tag: 'sheet-view' }]], {
      declarations: [
        {
          name: 'SheetView',
          tagName: 'sheet-view',
          members: [{ name: 'detent', kind: 'field', attribute: 'detent', type: { text: 'string' }, default: "'medium'", description: 'Where it rests.' }],
          events: [{ name: 'detentchange', type: { text: 'CustomEvent' } }],
          cssParts: [{ name: 'backdrop', description: 'The scrim.' }],
        },
      ],
    })
    expect(markdown).toContain('`<sheet-view>` is the class `SheetView`.')
    expect(markdown).toContain("| `detent` | `detent` | `string` | `'medium'` | Where it rests. |")
    expect(markdown).toContain('### Events\n\n| Name | Type | Description |\n| --- | --- | --- |\n| `detentchange` | `CustomEvent` |   |')
    expect(markdown).toContain('| `::part(backdrop)` | The scrim. |')
  })

  it('writes platform features with their support and notes, the page as context', async () => {
    let asked: { ids: string[]; context?: string } | undefined
    const markdown = await pageToMarkdown(
      { path: '/elements/sheet-view', title: 'Sheet view', tag: 'sheet-view', body: { value: [['tiers', { features: 'popover' }]] } },
      'elements',
      sources({
        features: async (ids, context) => {
          asked = { ids, context }
          return [
            {
              found: true,
              name: '<dialog>',
              baseline: 'widely',
              tier: 'widely',
              since: { newly: '2022-03-14', widely: '2024-09-14' },
              support: { chrome: '37', edge: '79', firefox: '98', safari: '15.4', safari_ios: '15.4' },
              polyfill: null,
              note: 'Works everywhere.',
              mdn: 'https://developer.mozilla.org/docs/Web/HTML/Element/dialog',
              webstatus: 'https://webstatus.dev/features/dialog',
            },
          ]
        },
      }),
    )
    expect(asked).toEqual({ ids: ['popover'], context: 'sheet-view' })
    expect(markdown).toContain('`<sheet-view>` · Experimental')
    expect(markdown).toContain(
      '| [`<dialog>`](https://developer.mozilla.org/docs/Web/HTML/Element/dialog) | Widely available since Sep 2024. Chrome 37+, Edge 79+, Firefox 98+, Safari 15.4+ | Widely available | Works everywhere. |',
    )
  })

  it('shows one package manager of a synced set, every panel of another', async () => {
    const markdown = await render([
      ['tabs', { sync: 'package-manager' }, ['pre', { language: 'sh', filename: 'npm', code: 'npm i webui.dev' }], ['pre', { language: 'sh', filename: 'pnpm', code: 'pnpm add webui.dev' }]],
      ['tabs', {}, ['tab', { label: 'CDN' }, ['p', {}, 'A script tag.']], ['tab', { label: 'npm' }, ['p', {}, 'An import.']]],
    ])
    expect(markdown).toContain('```sh [npm]\nnpm i webui.dev\n```')
    expect(markdown).not.toContain('pnpm add')
    expect(markdown).toContain('**CDN**\n\nA script tag.\n\n**npm**\n\nAn import.')
  })
})

describe('diagrams', () => {
  it('writes a diagram as its Mermaid source', async () => {
    const markdown = await render([['diagram', { source: 'flowchart LR\n  A --> B', title: 'Flow' }, ['svg', {}]]])
    expect(markdown).toContain('**Flow**\n\n```mermaid\nflowchart LR\n  A --> B\n```')
  })
})
