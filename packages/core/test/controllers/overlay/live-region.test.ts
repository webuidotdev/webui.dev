import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { useLiveRegion } from '../../../src/controllers/live-region'
import { h, inScope } from './harness'

// The regions are stable for the life of the document, so they are not removed between tests.
afterEach(() => {
  for (const dialog of document.querySelectorAll('dialog')) dialog.remove()
  // A static list: removing nodes while walking the live `children` collection would skip some.
  for (const node of document.body.querySelectorAll(':scope > *')) if (!node.querySelector('[role=status]')) node.remove()
})

const status = () => document.querySelectorAll<HTMLElement>('[role=status]')
const alert = () => document.querySelectorAll<HTMLElement>('[role=alert]')

describe('useLiveRegion', () => {
  it('creates one stable, empty, visually hidden status and alert region per document', () => {
    inScope(() => useLiveRegion())
    inScope(() => useLiveRegion())
    expect(status()).toHaveLength(1)
    expect(alert()).toHaveLength(1)
    const [region] = status()
    expect(region!.textContent).toBe('')
    expect(region!.getAttribute('aria-live')).toBe('polite')
    expect(region!.getAttribute('aria-atomic')).toBe('true')
    const root = region!.parentElement!
    expect(root.getBoundingClientRect().width).toBeLessThanOrEqual(1)
    expect(root.checkVisibility()).toBe(true)
    expect(getComputedStyle(root).position).toBe('absolute')
  })

  it('clears, then writes, so a repeated message is announced again', async () => {
    const { result } = inScope(() => useLiveRegion())
    const [region] = status()
    const seen: string[] = []
    const observer = new MutationObserver(() => seen.push(region!.textContent ?? ''))
    observer.observe(region!, { childList: true, characterData: true, subtree: true })

    result.announce('Saved')
    await expect.poll(() => region!.textContent).toBe('Saved')
    result.announce('Saved')
    expect(region!.textContent).toBe('')
    await expect.poll(() => region!.textContent).toBe('Saved')
    observer.disconnect()
    expect(seen.filter((text) => text === 'Saved')).toHaveLength(2)
    expect(seen).toContain('')
  })

  it('speaks only the last message of a burst', async () => {
    const { result } = inScope(() => useLiveRegion())
    const [region] = status()
    result.announce('1 result')
    result.announce('2 results')
    result.announce('3 results')
    await expect.poll(() => region!.textContent).toBe('3 results')
    await new Promise((resolve) => setTimeout(resolve, 150))
    expect(region!.textContent).toBe('3 results')
  })

  it('uses the alert region for assertive messages', async () => {
    const { result } = inScope(() => useLiveRegion())
    result.announce('Connection lost', 'assertive')
    await expect.poll(() => alert()[0]!.textContent).toBe('Connection lost')
    expect(status()[0]!.textContent).not.toBe('Connection lost')
    result.clear()
    expect(alert()[0]!.textContent).toBe('')
  })

  it('moves into the modal dialog that has focus, and back out after it closes', async () => {
    const { result } = inScope(() => useLiveRegion())
    const button = h('button', {}, 'Search')
    const dialog = h('dialog', { 'aria-label': 'Command palette' }, button)
    document.body.append(dialog)
    dialog.showModal()
    button.focus()
    result.announce('4 results')
    expect(dialog.contains(status()[0]!)).toBe(true)
    await expect.poll(() => status()[0]!.textContent).toBe('4 results')
    dialog.close()
    result.announce('Closed')
    expect(status()[0]!.parentElement!.parentElement).toBe(document.body)
    expect(status()).toHaveLength(1)
  })

  it('joins a burst into one announcement with `join`, and settles each message', async () => {
    const { result } = inScope(() => useLiveRegion({ join: true }))
    // Nothing left over from earlier tests joins this burst.
    result.clear()
    const [region] = status()
    const settled: string[] = []
    void result.announce('Saved.').then(() => settled.push('first'))
    void result.announce('2 items moved.').then(() => settled.push('second'))
    await expect.poll(() => region!.textContent).toBe('Saved. 2 items moved.')
    expect(settled).toEqual(['first', 'second'])
    expect(result.delay()).toBeGreaterThan(0)
  })

  it('moves into the topmost modal dialog even when focus is not inside it', async () => {
    const { result } = inScope(() => useLiveRegion())
    const lower = h('dialog', { 'aria-label': 'Settings' }, h('button', {}, 'Lower'))
    const upper = h('dialog', { 'aria-label': 'Confirm' }, 'Sure?')
    document.body.append(lower, upper)
    lower.showModal()
    upper.showModal()
    ;(document.activeElement as HTMLElement | null)?.blur()
    result.announce('Deleted')
    expect(upper.contains(status()[0]!)).toBe(true)
    await expect.poll(() => status()[0]!.textContent).toBe('Deleted')
    upper.close()
    lower.close()
  })
})

describe('useLiveRegion with ariaNotify()', () => {
  type Notice = [Element, string, { priority?: string } | undefined]
  const notices: Notice[] = []
  const prototype = Element.prototype as Element & { ariaNotify?: (message: string, options?: { priority?: string }) => void }

  beforeEach(() => {
    notices.length = 0
    prototype.ariaNotify = function (this: Element, message: string, options?: { priority?: string }) {
      notices.push([this, message, options])
    }
  })
  afterEach(() => {
    delete prototype.ariaNotify
  })

  it('speaks a burst once, from the focused element, with the priority of its politeness', async () => {
    const button = h('button', {}, 'Save')
    document.body.append(button)
    button.focus()
    const { announce } = inScope(() => useLiveRegion()).result
    void announce('Saving')
    await announce('Saved')
    await announce('Could not save', 'assertive')
    expect(notices).toEqual([
      [button, 'Saved', { priority: 'normal' }],
      [button, 'Could not save', { priority: 'high' }],
    ])
  })

  it('speaks from the topmost modal dialog when nothing in the page holds focus', async () => {
    const dialog = h('dialog', {}, h('p', {}, 'Settings'))
    document.body.append(dialog)
    dialog.showModal()
    ;(document.activeElement as HTMLElement | null)?.blur()
    const { announce } = inScope(() => useLiveRegion({ join: true })).result
    void announce('One')
    await announce('two')
    expect(notices).toEqual([[dialog, 'One two', { priority: 'normal' }]])
    dialog.close()
  })

  it('clear() drops a waiting burst', async () => {
    const { announce, clear } = inScope(() => useLiveRegion()).result
    const spoken = announce('Never')
    clear()
    await spoken
    await new Promise((resolve) => setTimeout(resolve, 150))
    expect(notices).toEqual([])
  })
})
