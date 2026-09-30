import { afterEach, describe, expect, it } from 'vitest'
import {
  COVER_RANGE,
  describePort,
  formatRange,
  measureView,
  parseRange,
  rangeBounds,
  rangeProgress,
  scrollParent,
  viewProgress,
} from '../../../src/controllers/view-progress'
import { cleanup, css, h } from './harness'

afterEach(cleanup)

/** A 200 px scroller: 400 px of space, a 100 px item, 400 px of space. */
function scene() {
  css(`
    .port { position: relative; height: 200px; overflow-y: auto; scrollbar-width: none; }
    .gap { height: 400px; }
    .subject { height: 100px; }
  `)
  const subject = h('div', { class: 'subject' }, 'Subject')
  const port = h('div', { class: 'port' }, h('div', { class: 'gap' }), subject, h('div', { class: 'gap' }))
  document.body.append(port)
  return { port, subject }
}

describe('view progress', () => {
  it('parses and formats animation ranges', () => {
    expect(parseRange('')).toBe(COVER_RANGE)
    expect(formatRange(parseRange('entry')!)).toBe('entry 0% entry 100%')
    expect(formatRange(parseRange('entry 20%')!)).toBe('entry 20% entry 100%')
    expect(formatRange(parseRange('contain exit')!)).toBe('contain 0% exit 100%')
    expect(formatRange(parseRange('10% 90%')!)).toBe('cover 10% cover 90%')
    expect(formatRange(parseRange('entry 1rem cover 2rem', 10)!)).toBe('entry 10px cover 20px')
    expect(parseRange('sideways')).toBeNull()
  })

  it('places the named ranges for subjects smaller and larger than the port', () => {
    expect(rangeBounds(parseRange('contain')!, 100, 200)).toEqual([100, 200])
    expect(rangeBounds(parseRange('contain')!, 300, 200)).toEqual([200, 300])
    expect(rangeBounds(parseRange('exit-crossing')!, 100, 200)).toEqual([200, 300])
  })

  it('measures a subject in its scrollport from layout', () => {
    const { port, subject } = scene()
    const described = describePort(port, false)
    expect(measureView(subject, described)).toEqual({ position: -200, subject: 100, port: 200 })
    port.scrollTop = 250
    expect(measureView(subject, described).position).toBe(50)
    expect(rangeProgress(parseRange('entry')!, measureView(subject, described))).toBeCloseTo(0.5, 5)
    expect(scrollParent(subject)).toBe(port)
  })

  it('gives the progress through a range in one call', () => {
    const { port, subject } = scene()
    expect(viewProgress(subject, port)).toBe(0)
    port.scrollTop = 350
    expect(viewProgress(subject, port)).toBeCloseTo(0.5, 5)
    expect(viewProgress(subject, port, 'contain')).toBeCloseTo(0.5, 5)
    expect(viewProgress(subject, port, 'entry')).toBe(1)
    expect(viewProgress(subject, describePort(port, false), parseRange('exit')!)).toBe(0)
  })

  it('ignores transforms, as native view timelines do', () => {
    const { port, subject } = scene()
    port.scrollTop = 350
    subject.style.transform = 'translateY(80px)'
    expect(viewProgress(subject, port)).toBeCloseTo(0.5, 5)
  })
})
