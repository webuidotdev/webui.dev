// The shim's `oncancel`/`onclose` properties are under test here, so they are assigned directly.
/* oxlint-disable unicorn/prefer-add-event-listener */
import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { CloseWatcherShim, loadPolyfills, ready } from '../../../src/modules/polyfills'
import { cleanup, h } from './harness'

afterEach(cleanup)

const isNative = (fn: unknown) => typeof fn === 'function' && /\[native code\]/.test(Function.prototype.toString.call(fn))

const getter = (proto: object, key: string) => Object.getOwnPropertyDescriptor(proto, key)?.get

describe('polyfill loader', () => {
  it('loads once and reports what it skipped because the platform has it', async () => {
    const report = await ready
    expect(loadPolyfills()).toBe(ready)

    const closeWatcher = (window as Window & { CloseWatcher?: unknown }).CloseWatcher
    if (report.closewatcher === 'native') expect(isNative(closeWatcher)).toBe(true)
    else expect(closeWatcher).toBe(CloseWatcherShim)

    // After `ready`, every feature exists, natively or polyfilled.
    expect('closedBy' in HTMLDialogElement.prototype).toBe(true)
    expect('commandForElement' in HTMLButtonElement.prototype).toBe(true)
    if (report.closedby === 'native') expect(isNative(getter(HTMLDialogElement.prototype, 'closedBy'))).toBe(true)
    if (report.invokers === 'native') expect(isNative(getter(HTMLButtonElement.prototype, 'commandForElement'))).toBe(true)
    const interest = 'interestForElement' in HTMLButtonElement.prototype
    expect(report.interestfor).toBe(interest ? 'native' : 'polyfill')
    if (!interest) expect((window as Window & { interestForPolyfillInstalled?: boolean }).interestForPolyfillInstalled).toBe(true)

    // Current Chromium has all four natively: nothing is downloaded there.
    if (/Chrome\//.test(navigator.userAgent)) {
      expect(report).toEqual({ interestfor: 'native', closedby: 'native', invokers: 'native', closewatcher: 'native', focusgroup: 'native' })
    }
  })
})

describe('invokers polyfill', () => {
  it('lets a click on a button with `command` and no `commandfor` do nothing, as natively, instead of throwing', async () => {
    const report = await ready
    const errors: unknown[] = []
    const onError = (event: ErrorEvent) => errors.push(event.error)
    window.addEventListener('error', onError)
    const button = h('button', { type: 'button', command: '--dismiss' }, 'Dismiss')
    const box = h('div', {}, button)
    document.body.append(box)
    const paths: EventTarget[][] = []
    box.addEventListener('click', (event) => paths.push(event.composedPath()))
    button.click()
    window.removeEventListener('error', onError)
    expect(errors).toEqual([])
    // Later listeners see the real path, the button included.
    expect(paths[0]).toContain(button)
    if (report.invokers === 'polyfill') expect('commandForElement' in button).toBe(true)
  })
})

describe('CloseWatcherShim', () => {
  it('closes the newest watcher on Escape: cancel, then close', async () => {
    const log: string[] = []
    const first = new CloseWatcherShim()
    first.onclose = () => log.push('first close')
    const second = new CloseWatcherShim()
    second.oncancel = () => log.push('second cancel')
    second.onclose = () => log.push('second close')
    document.body.append(h('button', {}, 'Focus target'))
    await userEvent.keyboard('{Escape}')
    expect(log).toEqual(['second cancel', 'second close'])
    await userEvent.keyboard('{Escape}')
    expect(log).toEqual(['second cancel', 'second close', 'first close'])
    // Closed watchers are inactive.
    await userEvent.keyboard('{Escape}')
    expect(log).toHaveLength(3)
  })

  it('lets `cancel` keep the watcher open only after a user activation', async () => {
    const button = h('button', { type: 'button' }, 'Activate')
    document.body.append(button)
    const watcher = new CloseWatcherShim()
    const cancelable: boolean[] = []
    let closed = false
    watcher.addEventListener('cancel', (event) => {
      cancelable.push(event.cancelable)
      event.preventDefault()
    })
    watcher.addEventListener('close', () => (closed = true))
    // A trusted keydown other than Escape is a user activation.
    button.focus()
    await userEvent.keyboard('{Enter}')
    watcher.requestClose()
    expect(closed).toBe(false)
    // The activation was used up: this cancel can't be prevented.
    watcher.requestClose()
    expect(cancelable).toEqual([true, false])
    expect(closed).toBe(true)
  })

  it('close() skips cancel; destroy() and an aborted signal stop it silently', async () => {
    const log: string[] = []
    const watcher = new CloseWatcherShim()
    watcher.oncancel = () => log.push('cancel')
    watcher.onclose = () => log.push('close')
    watcher.close()
    watcher.close()
    expect(log).toEqual(['close'])

    const destroyed = new CloseWatcherShim()
    destroyed.onclose = () => log.push('destroyed close')
    destroyed.destroy()
    destroyed.requestClose()

    const controller = new AbortController()
    const aborted = new CloseWatcherShim({ signal: controller.signal })
    aborted.onclose = () => log.push('aborted close')
    controller.abort()
    await userEvent.keyboard('{Escape}')

    const preAborted = new CloseWatcherShim({ signal: AbortSignal.abort() })
    preAborted.onclose = () => log.push('pre-aborted close')
    preAborted.requestClose()
    expect(log).toEqual(['close'])
  })

  it('replaces event handler properties instead of stacking them', () => {
    const log: string[] = []
    const watcher = new CloseWatcherShim()
    watcher.onclose = () => log.push('old')
    watcher.onclose = () => log.push('new')
    expect(typeof watcher.onclose).toBe('function')
    watcher.close()
    expect(log).toEqual(['new'])
    watcher.onclose = null
    expect(watcher.onclose).toBeNull()
  })
})
