import { afterEach, describe, expect, it } from 'vitest'
import { authored, fill, unfill } from '../../../src/controllers/authored'
import { cleanup, h } from './harness'

afterEach(cleanup)

describe('fill, unfill and authored', () => {
  it('fills in what the author left out and keeps what they wrote', () => {
    const own = h('div', { role: 'region' })
    const bare = h('div')
    fill(own, 'role', 'group')
    fill(bare, 'role', 'group')
    expect(own.getAttribute('role')).toBe('region')
    expect(bare.getAttribute('role')).toBe('group')
    expect(authored(own, 'role')).toBe('region')
    expect(authored(bare, 'role')).toBe(null)
  })

  it('updates only its own values, and stops once someone else changes one', () => {
    const el = h('div')
    fill(el, 'aria-label', '1 of 3')
    fill(el, 'aria-label', '2 of 3')
    expect(el.getAttribute('aria-label')).toBe('2 of 3')
    el.setAttribute('aria-label', 'Autumn')
    fill(el, 'aria-label', '3 of 3')
    expect(el.getAttribute('aria-label')).toBe('Autumn')
    expect(authored(el, 'aria-label')).toBe('Autumn')
  })

  it('removes only the values it wrote', () => {
    const el = h('div', { tabindex: '-1' })
    const mine = h('div')
    fill(mine, 'tabindex', '0')
    unfill(mine, 'tabindex')
    unfill(el, 'tabindex')
    expect(mine.hasAttribute('tabindex')).toBe(false)
    expect(el.getAttribute('tabindex')).toBe('-1')
    // A value changed since stays.
    fill(mine, 'hidden', '')
    mine.setAttribute('hidden', 'until-found')
    unfill(mine, 'hidden')
    expect(mine.getAttribute('hidden')).toBe('until-found')
  })
})
