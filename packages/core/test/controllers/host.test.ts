// The controller contract (controllers/host.ts): one controller runs unchanged in an element from
// defineElement(), in an author's own element made with the ControllerHost mixin, and in a Lit
// element. The probe controller turns a composable (a ref, a watch, a listener) into a controller.
import { LitElement } from 'lit'
import { afterEach, describe, expect, it } from 'vitest'
import {
  ControllerHost,
  defineElement,
  ScopeController,
  shallowRef,
  watch,
  type ReactiveController,
  type ReactiveControllerHost,
} from '../../src/index'
import { tick, uniqueTag } from '../runtime/fixtures/probe'

afterEach(() => document.body.replaceChildren())

/** A composable as a controller: mirrors a count into `data-count` while the host is connected. */
function counter(host: ReactiveControllerHost & HTMLElement) {
  const count = shallowRef(0)
  const log: string[] = []
  new ScopeController(host, () => {
    log.push('setup')
    const onClick = () => count.value++
    host.addEventListener('click', onClick)
    watch(count, (value) => host.setAttribute('data-count', String(value)), { immediate: true })
    return () => host.removeEventListener('click', onClick)
  })
  const lifecycle: ReactiveController = {
    hostConnected: () => log.push('connected'),
    hostDisconnected: () => log.push('disconnected'),
    hostUpdate: () => log.push('update'),
    hostUpdated: () => log.push('updated'),
  }
  host.addController(lifecycle)
  return { count, log }
}

class MixinElement extends ControllerHost(HTMLElement) {}
customElements.define('mixin-host', MixinElement)

class LitHost extends LitElement {}
customElements.define('lit-host', LitHost)

const UIHost = defineElement({ tag: uniqueTag('ui-host') })
UIHost.define()

const hosts = {
  'defineElement()': () => new UIHost(),
  'the ControllerHost mixin': () => new MixinElement(),
  'a Lit element': () => new LitHost(),
} as const

describe.each(Object.entries(hosts))('a controller in %s', (_, create) => {
  it('runs while connected and stops with the host', async () => {
    const host = create() as HTMLElement & ReactiveControllerHost
    const { count, log } = counter(host)
    document.body.append(host)
    expect(host.getAttribute('data-count')).toBe('0')
    host.click()
    await tick()
    expect(host.getAttribute('data-count')).toBe('1')

    host.remove()
    expect(log).toContain('disconnected')
    count.value = 5
    host.click()
    await tick()
    // The scope stopped: neither the watch nor the listener survives the disconnection.
    expect(host.getAttribute('data-count')).toBe('1')
    expect(count.value).toBe(5)

    document.body.append(host)
    expect(host.getAttribute('data-count')).toBe('5')
    expect(log.filter((entry) => entry === 'setup')).toHaveLength(2)
  })

  it('batches requestUpdate() into one hostUpdate and hostUpdated, and resolves updateComplete', async () => {
    const host = create() as HTMLElement & ReactiveControllerHost
    const { log } = counter(host)
    document.body.append(host)
    log.length = 0
    host.requestUpdate()
    host.requestUpdate()
    await host.updateComplete
    expect(log.filter((entry) => entry === 'update')).toHaveLength(1)
    expect(log.filter((entry) => entry === 'updated')).toHaveLength(1)
  })

  it('connects a controller added to a connected host at once', () => {
    const host = create() as HTMLElement & ReactiveControllerHost
    document.body.append(host)
    const seen: string[] = []
    host.addController({ hostConnected: () => seen.push('connected') })
    expect(seen).toEqual(['connected'])
  })
})
