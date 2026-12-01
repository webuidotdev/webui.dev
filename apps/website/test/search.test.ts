import { describe, expect, it } from 'vitest'
import { rankSections } from '#shared/search'

const sections = [
  { id: '/elements/sheet-view#detents', title: 'Detents', titles: ['Sheet view'], content: 'Where the sheet rests.' },
  { id: '/guides/forms', title: 'Forms', titles: [], content: 'A sheet can hold a form.' },
  { id: '/guides/motion', title: 'Motion', titles: [], content: 'Springs.' },
]

describe('rankSections', () => {
  it('needs every word and ranks title matches first', () => {
    expect(rankSections(sections, 'sheet').map((section) => section.id)).toEqual(['/elements/sheet-view#detents', '/guides/forms'])
    expect(rankSections(sections, 'sheet springs')).toEqual([])
    expect(rankSections(sections, '  ')).toEqual([])
  })
})
