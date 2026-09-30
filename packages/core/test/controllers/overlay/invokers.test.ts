import { afterEach, describe, expect, it } from 'vitest'
import { firstInvoker, invokersOf, kindOf, watchInvokers } from '../../../src/controllers/invokers'
import { cleanup, h } from './harness'

afterEach(cleanup)

describe('invokers', () => {
  it('finds the invokers of a popover and what each one does', () => {
    const target = h('div', { id: 'card', popover: 'auto' }, 'Card')
    const toggle = h('button', { commandfor: 'card', command: 'toggle-popover' }, 'Toggle')
    const show = h('button', { commandfor: 'card', command: 'show-popover' }, 'Show')
    const close = h('button', { popovertarget: 'card', popovertargetaction: 'hide' }, 'Close')
    const interest = h('a', { href: '#card', interestfor: 'card' }, 'Hover')
    const custom = h('button', { commandfor: 'card', command: '--other' }, 'Other')
    const unrelated = h('button', { commandfor: 'elsewhere', command: 'toggle-popover' }, 'Elsewhere')
    document.body.append(interest, toggle, show, close, custom, unrelated, target)
    expect(kindOf(toggle, target)).toBe('toggle')
    expect(kindOf(show, target)).toBe('toggle')
    expect(kindOf(close, target)).toBe('hide')
    expect(kindOf(interest, target)).toBe('interest')
    expect(kindOf(custom, target)).toBe(null)
    expect(kindOf(unrelated, target)).toBe(null)
    expect(invokersOf(target)).toEqual([interest, toggle, show, close])
    // The first opener wins over an earlier interest source.
    expect(firstInvoker(target)).toBe(toggle)
    toggle.remove()
    show.remove()
    expect(firstInvoker(target)).toBe(interest)
  })

  it('reports invokers added, removed and retargeted, with one observer per tree', async () => {
    const target = h('div', { id: 'menu', popover: 'auto' })
    document.body.append(target)
    let runs = 0
    const stop = watchInvokers(target, () => runs++)
    const stopOther = watchInvokers(target, () => {})
    const button = h('button', { commandfor: 'menu', command: 'toggle-popover' }, 'Open')
    document.body.append(button)
    await expect.poll(() => runs).toBe(1)
    button.setAttribute('commandfor', 'other')
    await expect.poll(() => runs).toBe(2)
    // Unrelated changes don't count.
    document.body.append(h('p', {}, 'Text'))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(runs).toBe(2)
    stop()
    stopOther()
    button.remove()
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(runs).toBe(2)
  })
})
