import { afterEach, describe, expect, it } from 'vitest'
import { defineElement } from '../../src/index'
import { declarations, probe, uniqueTag } from './fixtures/probe'

afterEach(() => document.body.replaceChildren())

const COUNT = 1000
/** Plan §8 budget: 1,000 dormant elements connect in ≤ 50 ms (the plan measures at 4× CPU throttle). */
const BUDGET = 50

function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)]!
}

describe('many instances', () => {
  it(`connects ${COUNT} dormant elements (activate: 'interest') within ${BUDGET} ms`, () => {
    const El = defineElement({
      tag: uniqueTag('x-dormant'),
      ...declarations,
      props: { open: { type: Boolean }, placement: { type: String, default: 'block-end' } },
      mechanics: ':host { display: contents; }',
      activate: 'interest',
      component: () => import('./fixtures/probe-behavior'),
    })
    El.define()
    // Warm up: the shared sheet, the template fragment and the JIT.
    const warm = new El()
    document.body.append(warm)
    warm.remove()

    const create: number[] = []
    const connect: number[] = []
    for (let run = 0; run < 5; run++) {
      const container = document.createElement('div')
      document.body.append(container)
      let start = performance.now()
      const fragment = document.createDocumentFragment()
      for (let index = 0; index < COUNT; index++) {
        const el = new El()
        el.textContent = 'Hint'
        fragment.append(el)
      }
      create.push(performance.now() - start)
      start = performance.now()
      container.append(fragment)
      connect.push(performance.now() - start)
      expect(container.children.length).toBe(COUNT)
      expect(probe(container.firstElementChild!).setups).toBe(0)
      container.remove()
    }

    const result = { create: median(create), connect: median(connect), runs: connect.map(Math.round) }
    console.info(`[perf] ${COUNT} dormant elements: construct ${result.create.toFixed(1)} ms, connect ${result.connect.toFixed(1)} ms (median of 5; runs ${result.runs.join(', ')} ms)`)
    expect(result.connect).toBeLessThan(BUDGET)
  })

  it(`upgrades ${COUNT} parsed elements when the definition arrives`, () => {
    const tag = uniqueTag('x-parsed')
    const container = document.createElement('div')
    for (let index = 0; index < COUNT; index++) {
      const el = document.createElement(tag)
      el.setAttribute('placement', 'inline-end')
      container.append(el)
    }
    document.body.append(container)
    const El = defineElement({
      tag,
      ...declarations,
      props: { placement: { type: String, default: 'block-end' } },
      activate: 'interest',
      component: () => import('./fixtures/probe-behavior'),
    })
    const start = performance.now()
    El.define()
    const elapsed = performance.now() - start
    console.info(`[perf] ${COUNT} parsed elements: upgrade + connect ${elapsed.toFixed(1)} ms`)
    expect((container.firstElementChild as InstanceType<typeof El>).placement).toBe('inline-end')
    expect(elapsed).toBeLessThan(BUDGET * 2)
  })
})
