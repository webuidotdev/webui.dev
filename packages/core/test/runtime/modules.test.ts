// The small modules: feedback (sounds and vibrations), clipboard and scheduling.
import { afterEach, describe, expect, test, vi } from 'vitest'
import { copy, copyData, textOf } from '../../src/modules/clipboard'
import { feedback, hapticsOn, setSounds, soundsOn } from '../../src/modules/feedback'
import { eachInChunks, yieldToMain } from '../../src/modules/scheduling'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  document.body.replaceChildren()
  document.documentElement.removeAttribute('data-sounds')
  document.documentElement.removeAttribute('data-haptics')
})

describe('feedback', () => {
  test('sounds are off until the page turns them on; haptics are on until it turns them off', () => {
    expect(soundsOn()).toBe(false)
    setSounds(true)
    expect(soundsOn()).toBe(true)
    expect(document.documentElement.hasAttribute('data-sounds')).toBe(true)
    setSounds(false)
    expect(soundsOn()).toBe(false)
    expect(hapticsOn()).toBe(true)
    document.documentElement.dataset.haptics = 'off'
    expect(hapticsOn()).toBe(false)
  })

  test('vibrates with the token lengths, and not at all when haptics are off', () => {
    const vibrate = vi.fn(() => true)
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { vibrate }))
    document.documentElement.style.setProperty('--haptic-confirm', '20ms')
    feedback('success')
    feedback('error')
    feedback('swish')
    document.documentElement.style.removeProperty('--haptic-confirm')
    expect(vibrate.mock.calls).toEqual([[[20]], [[24, 24, 24]]])
    document.documentElement.dataset.haptics = 'off'
    feedback('tick')
    expect(vibrate).toHaveBeenCalledTimes(2)
  })

  test('plays no sound while sounds are off', () => {
    const constructed = vi.fn()
    vi.stubGlobal('AudioContext', class { constructor() { constructed() } })
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { vibrate: () => true }))
    feedback('pop')
    expect(constructed).not.toHaveBeenCalled()
  })
})

describe('clipboard', () => {
  test('copies a string or an element through the clipboard API', async () => {
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
    const code = document.createElement('code')
    code.textContent = '  npx webui.dev init  '
    document.body.append(code)
    expect(await copy('hello')).toBe('copied')
    expect(await copy(code)).toBe('copied')
    expect(writeText.mock.calls).toEqual([['hello'], ['npx webui.dev init']])
  })

  test('falls back to copying the selection, and leaves the text selected when that fails too', async () => {
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new DOMException('denied', 'NotAllowedError'))
    const paragraph = document.createElement('p')
    paragraph.textContent = 'A token'
    document.body.append(paragraph)
    const exec = vi.spyOn(document, 'execCommand').mockReturnValue(true)
    expect(await copy(paragraph)).toBe('copied')
    expect(exec).toHaveBeenCalledWith('copy')
    exec.mockReturnValue(false)
    expect(await copy(paragraph)).toBe('selected')
    expect(document.getSelection()?.toString()).toBe('A token')
    expect(await copy('only a string')).toBe('failed')
  })

  test('reads a field by its value, and rich data falls back to its plain text', async () => {
    const field = document.createElement('input')
    field.value = 'ABC-123'
    expect(textOf(field)).toBe('ABC-123')
    vi.spyOn(navigator.clipboard, 'write').mockRejectedValue(new Error('no rich data'))
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
    expect(await copyData({ 'text/plain': 'plain', 'text/html': '<b>plain</b>' })).toBe('copied')
    expect(writeText).toHaveBeenCalledWith('plain')
  })
})

describe('scheduling', () => {
  test('yields to the browser and resumes', async () => {
    let ran = false
    setTimeout(() => (ran = true))
    await yieldToMain()
    await new Promise((resolve) => setTimeout(resolve))
    expect(ran).toBe(true)
  })

  test('runs every item, yielding when a piece runs past its budget', async () => {
    const seen: number[] = []
    let yields = 0
    const original = globalThis.setTimeout
    const scheduler = (globalThis as { scheduler?: { yield?: () => Promise<void> } }).scheduler
    if (scheduler?.yield) {
      const real = scheduler.yield.bind(scheduler)
      vi.spyOn(scheduler, 'yield').mockImplementation(() => (yields++, real()))
    } else {
      vi.stubGlobal('setTimeout', (callback: () => void, ms?: number) => (yields++, original(callback, ms)))
    }
    await eachInChunks([1, 2, 3, 4], (item) => {
      seen.push(item)
      const end = performance.now() + 3
      while (performance.now() < end) {
        // a slow item
      }
    }, { budget: 5 })
    expect(seen).toEqual([1, 2, 3, 4])
    expect(yields).toBeGreaterThanOrEqual(1)
  })

  test('stops when its signal aborts', async () => {
    const controller = new AbortController()
    const run = eachInChunks([1, 2, 3], (item) => item === 2 && controller.abort(new Error('stop')), { budget: 0, signal: controller.signal })
    await expect(run).rejects.toThrow('stop')
  })
})
