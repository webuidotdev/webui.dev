import { describe, expect, it } from 'vitest'
import { platformNotes, tierOf, tierOrder, tiers } from '#shared/tiers'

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
  })
})
