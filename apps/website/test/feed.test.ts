import { describe, expect, it } from 'vitest'
import { atomFeed, releases } from '#shared/feed'

describe('changelog feed', () => {
  const entries = releases('# Changelog\n\n> Releases.\n\n## 1.0.0 Core\n\nThe <first> release.\n\n## Unreleased\n\n- Next.\n')

  it('makes one entry per release section', () => {
    expect(entries).toEqual([
      { title: '1.0.0 Core', id: '100-core', content: 'The <first> release.' },
      { title: 'Unreleased', id: 'unreleased', content: '- Next.' },
    ])
  })

  it('escapes text in the feed', () => {
    const xml = atomFeed({ site: 'https://webui.dev', title: 'Changelog', subtitle: 'A & B', updated: '2026-11-12T00:00:00Z', entries })
    expect(xml).toContain('<subtitle>A &amp; B</subtitle>')
    expect(xml).toContain('<content type="text">The &lt;first&gt; release.</content>')
    expect(xml).toContain('<id>https://webui.dev/changelog#unreleased</id>')
  })
})
