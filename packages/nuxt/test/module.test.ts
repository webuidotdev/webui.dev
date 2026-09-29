import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { elementDeclarations, renderGlobalComponents } from '../src/manifest'
import { customElementTags, orderThemes } from '../src/module'

const manifest = {
  modules: [
    {
      kind: 'javascript-module',
      declarations: [
        {
          kind: 'class',
          name: 'SheetView',
          tagName: 'sheet-view',
          customElement: true,
          description: 'Turns a parent <dialog> into a draggable sheet. Ends */ here.',
          status: 'experimental',
          attributes: [
            { name: 'detents', fieldName: 'detents', type: { text: 'string' } },
            { name: 'keep-mounted', type: { text: 'boolean' } },
          ],
          members: [
            { kind: 'field', name: 'detents', type: { text: 'string' }, description: 'Snap points.' },
            { kind: 'field', name: 'items', type: { text: 'Record<string, unknown>' } },
            { kind: 'field', name: 'validity', type: { text: 'ValidityState' }, readonly: true },
            { kind: 'method', name: 'expand' },
          ],
          events: [
            { name: 'detentchange', type: { text: 'CustomEvent<{ detent: string, index: number }>' } },
            { name: 'toggle', type: { text: 'ToggleEvent' } },
            { name: 'broken', type: { text: 'CustomEvent<{ a: string' } },
          ],
        },
        { kind: 'class', name: 'Helper' },
      ],
    },
    {
      kind: 'javascript-module',
      declarations: [{ kind: 'class', name: 'HintPopover', tagName: 'hint-popover', customElement: true }],
    },
  ],
}

describe('GlobalComponents declarations', () => {
  const source = renderGlobalComponents(manifest)

  it('lists every custom element, sorted by tag', () => {
    expect(elementDeclarations(manifest).map((declaration) => declaration.tagName)).toEqual(['hint-popover', 'sheet-view'])
    expect(source.indexOf("'hint-popover'".replaceAll("'", '"'))).toBeLessThan(source.indexOf('"sheet-view"'))
  })

  it('types writable fields, attribute-only props and events', () => {
    expect(source).toContain('detents?: string')
    expect(source).toContain('items?: Record<string, unknown>')
    expect(source).toContain('keepMounted?: boolean')
    expect(source).toContain('onDetentchange?: (event: CustomEvent<{ detent: string, index: number }>) => void')
    expect(source).toContain('onToggle?: (event: ToggleEvent) => void')
    expect(source).not.toContain('validity?:')
    expect(source).not.toContain('expand?:')
  })

  it('never emits a type that would break the file', () => {
    expect(source).toContain('onBroken?: (event: Event) => void')
    expect(source).toContain('Ends *\\/ here.')
    expect(source).toContain('[Documentation](https://webui.dev/elements/sheet-view)')
  })

  it('renders an empty interface without a manifest', () => {
    const empty = renderGlobalComponents(undefined)
    expect(empty).toContain('interface GlobalComponents {\n  }')
    expect(empty).toContain('export {}')
  })
})

describe('themes', () => {
  it('loads default last and drops unknown names', () => {
    expect(orderThemes(['default', 'glass', 'mono', 'glass', 'neon'])).toEqual(['glass', 'mono', 'default'])
    expect(orderThemes([])).toEqual([])
  })
})

describe('tags', () => {
  it('reads the exact list and adds extra and new native tags', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ui-nuxt-'))
    const file = join(dir, 'tags.json')
    writeFileSync(file, JSON.stringify(['sheet-view', 'pop-over']))
    expect(customElementTags(file, ['my-sheet'])).toEqual(['my-sheet', 'pop-over', 'search', 'selectedcontent', 'sheet-view'])
  })

  it('works without a tags file', () => {
    expect(customElementTags(undefined)).toEqual(['search', 'selectedcontent'])
    expect(customElementTags('/nowhere/tags.json', ['x-y'])).toEqual(['search', 'selectedcontent', 'x-y'])
  })
})
