import { afterEach, describe, expect, it } from 'vitest'
import { nextTick, ref } from '../../../src/reactivity'
import { usePresence } from '../../../src/controllers/presence'
import { cleanup, css, frame, h, inScope, sleep } from './harness'

afterEach(cleanup)

/** A box that is hidden when closed, like a popover, with `data-*` standing in for `:state()`. */
function setup(transition = 'opacity 200ms linear') {
  css(`
    .box { display: none; opacity: 1; transition: ${transition}; }
    .box.open, .box[data-ending] { display: block; }
    .box[data-starting], .box[data-ending] { opacity: 0; }
  `)
  const box = h('div', { class: 'box' }, 'Panel')
  document.body.append(box)
  const open = ref(false)
  const log: string[] = []
  const { result, stop } = inScope(() =>
    usePresence(box, open, {
      onState: (name, on) => {
        box.toggleAttribute(`data-${name}`, on)
        log.push(`${name}:${on}`)
      },
    }),
  )
  const show = () => {
    box.classList.add('open')
    open.value = true
  }
  const hide = () => {
    box.classList.remove('open')
    open.value = false
  }
  return { box, open, log, show, hide, stop, ...result }
}

describe('usePresence', () => {
  it('starts open without a starting frame when open at setup', () => {
    const box = h('div')
    const { result } = inScope(() => usePresence(box, ref(true)))
    expect(result.present.value).toBe(true)
    expect(result.state.value).toBe('open')
  })

  it('keeps starting for one rendered frame, so transitions run from the starting styles', async () => {
    const { box, show, state, present } = setup()
    show()
    await nextTick()
    expect(present.value).toBe(true)
    expect(state.value).toBe('starting')
    expect(box.hasAttribute('data-starting')).toBe(true)
    await frame()
    // The first frame rendered the starting styles; they are still applied.
    expect(getComputedStyle(box).opacity).toBe('0')
    await expect.poll(() => state.value).toBe('open')
    expect(box.hasAttribute('data-starting')).toBe(false)
    // Removing the starting state started a transition towards the open styles.
    expect(box.getAnimations().length).toBeGreaterThan(0)
  })

  it('waits for exit transitions before it stops being present', async () => {
    const { show, hide, state, present, log } = setup()
    show()
    await expect.poll(() => state.value).toBe('open')
    await sleep(250)
    const started = performance.now()
    hide()
    await nextTick()
    expect(state.value).toBe('ending')
    expect(present.value).toBe(true)
    await sleep(80)
    expect(present.value).toBe(true)
    await expect.poll(() => present.value, { timeout: 2000 }).toBe(false)
    expect(performance.now() - started).toBeGreaterThanOrEqual(150)
    expect(state.value).toBe('closed')
    expect(log).toEqual(['starting:true', 'starting:false', 'ending:true', 'ending:false'])
  })

  it('does not wait when nothing animates', async () => {
    const { show, hide, state, present } = setup('none')
    show()
    await expect.poll(() => state.value).toBe('open')
    hide()
    await nextTick()
    await nextTick()
    expect(present.value).toBe(false)
    expect(state.value).toBe('closed')
  })

  it('ignores infinite animations inside the element', async () => {
    const { box, show, hide, state, present } = setup('none')
    css('@keyframes spin { to { rotate: 1turn } } .spinner { animation: spin 1s linear infinite; }')
    box.append(h('span', { class: 'spinner' }))
    show()
    await expect.poll(() => state.value).toBe('open')
    hide()
    await expect.poll(() => present.value).toBe(false)
  })

  it('is interruptible: reopening during the exit keeps it present and drops ending', async () => {
    const { box, show, hide, state, present, log } = setup()
    show()
    await expect.poll(() => state.value).toBe('open')
    // Let the enter transition finish: reversing a transition that just started is shortened by CSS.
    await sleep(250)
    hide()
    await nextTick()
    expect(state.value).toBe('ending')
    await sleep(60)
    expect(present.value).toBe(true)
    show()
    await nextTick()
    expect(state.value).toBe('open')
    expect(box.hasAttribute('data-ending')).toBe(false)
    // No starting frame: the running transition retargets instead of jumping.
    expect(log.at(-1)).toBe('ending:false')
    await sleep(300)
    expect(present.value).toBe(true)
    expect(state.value).toBe('open')
  })

  it('closing during the starting frame goes straight to ending', async () => {
    const { show, hide, state, present } = setup()
    show()
    await nextTick()
    expect(state.value).toBe('starting')
    hide()
    await nextTick()
    expect(state.value).toBe('ending')
    await expect.poll(() => present.value).toBe(false)
    await frame()
    await frame()
    expect(state.value).toBe('closed')
  })

  it('clears transient states when its scope is disposed', async () => {
    const { box, show, stop } = setup()
    show()
    await nextTick()
    expect(box.hasAttribute('data-starting')).toBe(true)
    stop()
    expect(box.hasAttribute('data-starting')).toBe(false)
  })

  it('prepare() turns starting on synchronously, and a canceled open undoes it on the next frame', async () => {
    const { box, log, show, state, prepare, present } = setup()
    prepare()
    expect(box.hasAttribute('data-starting')).toBe(true)
    expect(present.value).toBe(true)
    // The open never lands: back to closed.
    await frame()
    await frame()
    expect(state.value).toBe('closed')
    expect(box.hasAttribute('data-starting')).toBe(false)
    // A prepared open runs its starting frame as usual.
    prepare()
    show()
    await nextTick()
    expect(state.value).toBe('starting')
    await expect.poll(() => state.value).toBe('open')
    expect(log.filter((entry) => entry === 'starting:true')).toHaveLength(2)
  })

  it('enter() plays the entrance for an element that is already open', async () => {
    const box = h('div', {}, 'Panel')
    document.body.append(box)
    const states: string[] = []
    const { result } = inScope(() => usePresence(box, ref(true), { onState: (name, on) => states.push(`${name}:${on}`) }))
    expect(result.state.value).toBe('open')
    result.enter()
    expect(result.state.value).toBe('starting')
    await expect.poll(() => result.state.value).toBe('open')
    expect(states).toEqual(['starting:true', 'starting:false'])
  })

  it('onOpen runs for every open, and once at setup when already open', async () => {
    const open = ref(true)
    const calls: boolean[] = []
    inScope(() => usePresence(h('div'), open, { onOpen: (atSetup) => calls.push(atSetup) }))
    expect(calls).toEqual([true])
    open.value = false
    await nextTick()
    open.value = true
    await nextTick()
    expect(calls).toEqual([true, false])
  })
})
