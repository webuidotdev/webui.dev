import { describe, expect, it } from 'vitest'
import { renderDiagrams, svgToNodes } from '#shared/diagrams'

describe('svgToNodes', () => {
  it('reads elements, attributes and decoded text', () => {
    expect(svgToNodes('<svg viewBox="0 0 2 2"><g class="x"><text x="1">A &amp; B</text><rect width="1" /></g></svg>')).toEqual([
      'svg',
      { viewBox: '0 0 2 2' },
      ['g', { class: 'x' }, ['text', { x: '1' }, 'A & B'], ['rect', { width: '1' }]],
    ])
  })
})

describe('renderDiagrams', () => {
  it('turns a mermaid block into a diagram without styles, with prefixed ids', () => {
    const nodes: never[] = [['pre', { language: 'mermaid', filename: 'Flow', code: 'flowchart LR\n  A --> B\n' }]] as never[]
    renderDiagrams(nodes)
    const [tag, props, svg] = nodes[0] as unknown as [string, Record<string, string>, unknown[]]
    expect(tag).toBe('diagram')
    expect(props).toEqual({ source: 'flowchart LR\n  A --> B', title: 'Flow' })
    const serialized = JSON.stringify(svg)
    expect(serialized).not.toContain('"style"')
    expect(serialized).not.toContain('fonts.googleapis')
    expect(serialized).toMatch(/"id":"d\d+-arrowhead"/)
    expect(serialized).toMatch(/url\(#d\d+-arrowhead\)/)
  })

  it('leaves a diagram it cannot draw as code', () => {
    const nodes = [['pre', { language: 'mermaid', code: 'pie\n  "A": 1' }]] as never[]
    renderDiagrams(nodes)
    expect((nodes[0] as unknown as string[])[0]).toBe('pre')
  })
})
