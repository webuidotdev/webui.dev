import { afterEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import { defineComponent } from 'vue'
import { defineElement, useElement } from '../../../src/index'
import { usePopoverHost, type PopoverHostOptions } from '../../../src/controllers/popover-host'
import { cleanup, css, frame, h } from './harness'

afterEach(cleanup)

let count = 0
const anchoring = CSS.supports('anchor-name: --a') && CSS.supports('position-area: block-end')

/** A popover host element whose component is only `usePopoverHost`. */
function define(options: PopoverHostOptions = {}) {
  const hooks = { host: undefined as ReturnType<typeof usePopoverHost> | undefined }
  const El = defineElement({
    tag: `popover-host-${++count}`,
    states: ['open', 'starting', 'ending', 'instant', 'side-*', 'align-*', 'anchor-*'],
    cssVars: ['--transform-origin', '--anchor-width', '--available-height'],
    mechanics: ':host { inset: auto; margin: 0; padding: 0; border: 0; inline-size: 120px; }',
    component: defineComponent({
      setup() {
        hooks.host = usePopoverHost(useElement(), options)
        return () => null
      },
    }),
  })
  El.define()
  return { El, hooks }
}

function render(options: PopoverHostOptions = {}) {
  const { El, hooks } = define(options)
  const host = new El()
  host.id = `host-${count}`
  host.popover = 'auto'
  host.textContent = 'Panel'
  const invoker = h('button', { commandfor: host.id, command: 'toggle-popover' }, 'Open')
  document.body.append(invoker, host)
  return { host, invoker, hooks, controller: () => hooks.host! }
}

const has = (element: Element, state: string) => element.matches(`:state(${state})`)

describe('usePopoverHost', () => {
  it('opens optimistically, confirms, and keeps aria-expanded on the openers', async () => {
    const { host, invoker, controller } = render()
    expect(invoker.getAttribute('aria-expanded')).toBe('false')
    await userEvent.click(invoker)
    expect(controller().isOpen.value).toBe(true)
    await expect.poll(() => invoker.getAttribute('aria-expanded')).toBe('true')
    expect(has(host, 'open')).toBe(true)
    expect(controller().source.value).toBe(invoker)
    if (anchoring) await expect.poll(() => has(host, 'side-bottom')).toBe(true)
    await userEvent.click(invoker)
    await expect.poll(() => invoker.getAttribute('aria-expanded')).toBe('false')
    expect(has(host, 'open')).toBe(false)
  })

  it('never shows an open that a listener cancels as expanded', async () => {
    const { host, invoker } = render()
    const seen: (string | null)[] = []
    const observer = new MutationObserver(() => seen.push(invoker.getAttribute('aria-expanded')))
    observer.observe(invoker, { attributes: true, attributeFilter: ['aria-expanded'] })
    host.addEventListener('beforetoggle', (event) => event.preventDefault(), { once: true })
    await userEvent.click(invoker)
    await frame()
    await frame()
    observer.disconnect()
    expect(seen).not.toContain('true')
  })

  it('marks keyboard-initiated toggles instant, and sets starting before the first style otherwise', async () => {
    const { host, invoker } = render()
    let startingAtToggle = false
    host.addEventListener('toggle', () => (startingAtToggle ||= has(host, 'starting')))
    await userEvent.click(invoker)
    expect(has(host, 'instant')).toBe(false)
    expect(startingAtToggle).toBe(true)
    await userEvent.click(invoker)
    await expect.poll(() => host.matches(':popover-open')).toBe(false)
    invoker.focus()
    await userEvent.keyboard('{Enter}')
    await expect.poll(() => host.matches(':popover-open')).toBe(true)
    expect(has(host, 'instant')).toBe(true)
  })

  it.runIf(anchoring)('centers a host shown without any anchor, and says so', async () => {
    const onUnanchored = vi.fn()
    const { El } = define({ onUnanchored })
    const host = new El()
    host.popover = 'manual'
    host.textContent = 'Panel'
    document.body.append(host)
    host.showPopover()
    await frame()
    expect(onUnanchored).toHaveBeenCalled()
    const box = host.getBoundingClientRect()
    expect(box.left + box.width / 2).toBeCloseTo(document.documentElement.clientWidth / 2, 0)
  })

  it('writes aria-haspopup on openers that lack it and takes it back on unmount', async () => {
    const { host, invoker } = render({ haspopup: 'menu' })
    expect(invoker.getAttribute('aria-haspopup')).toBe('menu')
    host.remove()
    await frame()
    expect(invoker.hasAttribute('aria-haspopup')).toBe(false)
    expect(invoker.hasAttribute('aria-expanded')).toBe(false)
  })

  it.runIf(anchoring)('stays in place while it leaves: the anchor is named, then released without a trace', async () => {
    const { host, invoker } = render()
    css(`${host.localName}:state(ending) { display: block; opacity: 0; transition: opacity 200ms linear; }`)
    await userEvent.click(invoker)
    await expect.poll(() => host.matches(':popover-open')).toBe(true)
    await frame()
    const before = host.getBoundingClientRect()
    host.hidePopover()
    // The platform drops the implicit anchor on hide: the invoker gets a name while the exit runs.
    await expect.poll(() => invoker.style.getPropertyValue('anchor-name')).toMatch(/^--anchor-\d+$/)
    expect(has(host, 'ending')).toBe(true)
    expect(host.getBoundingClientRect().top).toBeCloseTo(before.top, 0)
    await expect.poll(() => has(host, 'ending')).toBe(false)
    // The invoker had no style attribute: none is left behind.
    await expect.poll(() => invoker.hasAttribute('style')).toBe(false)
  })
})
