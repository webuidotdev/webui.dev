import { describe, expect, it } from 'vitest'
import { contextNotes, featureGroups, groupFeatureIds, noteFor, platformNotes, tierOf, tierOrder, tiers } from '#shared/tiers'

describe('tierOf', () => {
  it('keeps Baseline tiers', () => {
    expect(tierOf('popover', 'widely')).toBe('widely')
    expect(tierOf('dialog-closedby', 'newly')).toBe('newly')
    expect(tierOf('invoker-commands', 'polyfill')).toBe('polyfill')
  })

  it('treats limited features as soon, unless the notes call them an enhancement', () => {
    expect(tierOf('anchor-positioning', 'limited')).toBe('soon')
    expect(tierOf('interpolate-size', 'limited')).toBe('enhancement')
    expect(tierOf('an-unknown-feature', undefined)).toBe('soon')
  })

  it('marks discouraged features to avoid, whatever their status', () => {
    expect(tierOf('popover', 'widely', true)).toBe('avoid')
  })
})

describe('tiers', () => {
  it('describes every tier, in order', () => {
    expect(tierOrder).toEqual(['widely', 'newly', 'polyfill', 'soon', 'enhancement', 'avoid'])
    for (const tier of tierOrder) {
      expect(tiers[tier].emoji).not.toBe('')
      expect(tiers[tier].label).not.toBe('')
    }
  })

  it('gives every editorial note a sentence', () => {
    for (const [id, note] of Object.entries(platformNotes)) {
      expect(note.note, id).toMatch(/^\S.*\.$/)
    }
    for (const [context, notes] of Object.entries(contextNotes)) {
      for (const [id, note] of Object.entries(notes)) expect(note, `${context}: ${id}`).toMatch(/^\S.*\.$/)
    }
  })
})

describe('noteFor', () => {
  it('keeps generic notes free of any one element', () => {
    const generic = noteFor('scroll-driven-animations')
    expect(generic).toBeDefined()
    expect(generic).not.toMatch(/scroll-scene|Motion|scroll\(\)/)
  })

  it('uses the note of the element or pattern whose page lists the feature', () => {
    expect(noteFor('scroll-driven-animations', 'scroll-scene')).toMatch(/Motion scroll\(\)/)
    expect(noteFor('scroll-driven-animations', 'scroll-area')).toMatch(/--animation-timeline/)
    expect(noteFor('scroll-driven-animations', 'sticky-header')).not.toMatch(/scroll-scene/)
  })

  it('falls back to the generic note for a page without its own', () => {
    expect(noteFor('popover-hint', 'sheet-view')).toBe(platformNotes['popover-hint']?.note)
    expect(noteFor('an-unknown-feature', 'sheet-view')).toBeUndefined()
  })

  it('calls the picture-in-picture fallback a card', () => {
    expect(noteFor('document-picture-in-picture')).toMatch(/card/)
    expect(noteFor('document-picture-in-picture')).not.toMatch(/panel/)
  })
})

describe('groupFeatureIds', () => {
  it('folds the parts of anchor positioning into its row, in place', () => {
    expect(groupFeatureIds(['has', 'anchor-positioning-animations', 'popover', 'anchor-positioning'])).toEqual([
      { id: 'has', related: [] },
      { id: 'anchor-positioning', related: ['anchor-positioning-animations'] },
      { id: 'popover', related: [] },
    ])
  })

  it('leaves a lone part, and ungrouped features, as they are', () => {
    expect(groupFeatureIds(['anchor-positioning-animations', 'popover'])).toEqual([
      { id: 'anchor-positioning-animations', related: [] },
      { id: 'popover', related: [] },
    ])
  })

  it('lists each feature once', () => {
    const ids = ['anchor-positioning', 'anchor-positioning', ...(featureGroups[0]?.members ?? [])]
    const rows = groupFeatureIds(ids)
    expect(rows).toHaveLength(1)
    expect(rows[0]?.related).toEqual(featureGroups[0]?.members)
  })
})
