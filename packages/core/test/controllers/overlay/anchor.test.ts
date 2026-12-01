import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from '../../../src/reactivity'
import { useAnchor, type AnchorAlign, type AnchorSide } from '../../../src/controllers/anchor'
import { cleanup, css, h, inScope, styleWriter } from './harness'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

beforeEach(() => {
  css(`
    .floating { margin: 0; inset: auto; inline-size: 200px; block-size: 120px; padding: 0; border: 0; }
    .anchor { position: fixed; inset-inline-start: 40px; inline-size: 120px; block-size: 32px; margin: 0; padding: 0; border: 0; }
    .near-top { inset-block-start: 16px; }
    .near-bottom { inset-block-end: 16px; }
    .middle { inset-block-start: 300px; }
  `)
})

function setup(anchor: HTMLElement, options: { placement?: string; offset?: number | string; matchWidth?: boolean } = {}) {
  const floating = h('div', { id: 'floating', class: 'floating', popover: 'manual' }, 'Panel')
  document.body.append(anchor, floating)
  const { calls, setStyle } = styleWriter(floating)
  const sides: [AnchorSide, AnchorAlign][] = []
  const { result, stop } = inScope(() =>
    useAnchor(floating, anchor, { ...options, setStyle, onSide: (side, align) => sides.push([side, align]) }),
  )
  return { floating, calls, sides, stop, ...result }
}

const rect = (element: Element) => element.getBoundingClientRect()

/**
 * A popover host that writes styles like our elements do: into a `:host` rule of an adopted sheet.
 * A second, document-level sheet holds a rule for the host keyed by a custom state, because anchor
 * names only resolve within their own tree scope: `position-anchor: --name` in a `:host` rule never
 * finds an `anchor-name` on a light-DOM node (Chrome, Firefox and Safari agree), while
 * `position-anchor: auto` does.
 */
function anchoredHost() {
  const tag = `anchored-host-${Math.random().toString(36).slice(2)}`
  const documentSheet = new CSSStyleSheet()
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, documentSheet]
  class AnchoredHost extends HTMLElement {
    readonly sheet = new CSSStyleSheet()
    readonly internals = this.attachInternals()
    constructor() {
      super()
      const root = this.attachShadow({ mode: 'open' })
      root.append(document.createElement('slot'))
      this.sheet.replaceSync(':host { margin: 0; inset: auto; inline-size: 150px; block-size: 60px; padding: 0; border: 0; }')
      root.adoptedStyleSheets = [this.sheet]
      this.internals.states.add(tag)
      documentSheet.replaceSync(`:state(${tag}) {}`)
    }
    setStyle(property: string, value: string | null) {
      // Named anchors must be referenced from the document scope; everything else stays in :host.
      const scoped = property === 'position-anchor' && value !== 'auto' && value !== null
      const rule = (scoped ? documentSheet : this.sheet).cssRules[0] as CSSStyleRule
      if (value === null) rule.style.removeProperty(property)
      else rule.style.setProperty(property, value)
    }
  }
  customElements.define(tag, AnchoredHost)
  const host = document.createElement(tag) as AnchoredHost
  host.popover = 'manual'
  host.textContent = 'Panel'
  const release = () => {
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((sheet) => sheet !== documentSheet)
  }
  return { host, release }
}

describe('useAnchor', () => {
  it('reports support for CSS anchor positioning', () => {
    const { supported } = setup(h('div', { class: 'anchor middle' }))
    expect(supported).toBe(true)
  })

  it('writes position-area, fallbacks and the offset margin that faces the anchor', () => {
    const { calls } = setup(h('div', { class: 'anchor middle' }), { placement: 'block-end span-inline-end', offset: 8 })
    expect(calls.get('position-area')).toBe('block-end span-inline-end')
    expect(calls.get('position-try-fallbacks')).toBe('flip-block, flip-inline, flip-block flip-inline')
    expect(calls.get('margin-block-start')).toBe('8px')
    expect(calls.has('margin-block-end')).toBe(false)
    expect(calls.has('margin-inline-start')).toBe(false)
  })

  it('tries inline flips first for inline placements, and follows option changes', async () => {
    const placement = ref('inline-end')
    const offset = ref<string | number>('0.75rem')
    const flip = ref(true)
    const floating = h('div', { class: 'floating', popover: 'manual' })
    const { calls, setStyle } = styleWriter(floating)
    inScope(() => useAnchor(floating, h('div'), { placement, offset, flip, setStyle }))
    expect(calls.get('margin-inline-start')).toBe('0.75rem')
    expect(calls.get('position-try-fallbacks')).toBe('flip-inline, flip-block, flip-block flip-inline')
    placement.value = 'start'
    flip.value = false
    await nextTick()
    // A lone generic keyword applies to both axes.
    expect(calls.get('margin-block-end')).toBe('0.75rem')
    expect(calls.get('margin-inline-end')).toBe('0.75rem')
    expect(calls.get('margin-inline-start')).toBe(null)
    expect(calls.get('position-try-fallbacks')).toBe('none')
  })

  it('uses the implicit anchor of an invoker and flips near the bottom edge', async () => {
    const anchor = h('button', { class: 'anchor near-bottom', commandfor: 'floating', command: 'toggle-popover' }, 'Open')
    const { floating, calls, sides, side, align } = setup(anchor, { placement: 'block-end span-inline-end', offset: 8 })
    expect(calls.get('position-anchor')).toBe('auto')
    // The invoker's activation behaviour shows the popover with the invoker as its source.
    anchor.click()
    expect(floating.matches(':popover-open')).toBe(true)
    await expect.poll(() => side.value).toBe('top')
    expect(align.value).toBe('start')
    expect(sides.at(-1)).toEqual(['top', 'start'])
    // Nothing was written on the author's invoker.
    expect(anchor.style.getPropertyValue('anchor-name')).toBe('')
    const box = rect(floating)
    const target = rect(anchor)
    expect(box.bottom).toBeCloseTo(target.top - 8, 0)
    expect(box.left).toBeCloseTo(target.left, 0)
    expect(calls.get('--transform-origin')).toBe('60px bottom')
    expect(calls.get('--anchor-width')).toBe('120px')
    expect(Number.parseFloat(calls.get('--available-height') ?? '')).toBeCloseTo(box.bottom, 0)
  })

  it('names a non-invoker anchor explicitly, keeps below near the top edge, and cleans up', async () => {
    const anchor = h('div', { class: 'anchor near-top' })
    const { floating, calls, side, align, stop } = setup(anchor, { placement: 'block-start', offset: 4 })
    const name = anchor.style.getPropertyValue('anchor-name')
    expect(name).toMatch(/^--anchor-\d+$/)
    expect(calls.get('position-anchor')).toBe(name)
    floating.showPopover()
    // Above does not fit, so it flips below.
    await expect.poll(() => side.value).toBe('bottom')
    expect(align.value).toBe('center')
    expect(rect(floating).top).toBeCloseTo(rect(anchor).bottom + 4, 0)
    expect(calls.get('--transform-origin')).toBe('100px top')
    stop()
    expect(anchor.style.getPropertyValue('anchor-name')).toBe('')
  })

  it('keeps names the author already gave the anchor, and shares one name between floating elements', () => {
    css('.named { anchor-name: --author; }')
    const anchor = h('div', { class: 'anchor middle named' })
    const first = setup(anchor)
    const second = setup(anchor)
    const names = anchor.style.getPropertyValue('anchor-name')
    expect(names).toMatch(/^--author, --anchor-\d+$/)
    expect(first.calls.get('position-anchor')).toBe(second.calls.get('position-anchor'))
    first.stop()
    expect(anchor.style.getPropertyValue('anchor-name')).toBe(names)
    second.stop()
    expect(anchor.style.getPropertyValue('anchor-name')).toBe('')
    expect(getComputedStyle(anchor).getPropertyValue('anchor-name')).toBe('--author')
  })

  it('matches the anchor width and reports alignment in both directions', async () => {
    const anchor = h('div', { class: 'anchor middle' })
    const { floating, side, align, calls } = setup(anchor, { placement: 'block-end', matchWidth: true })
    expect(calls.get('inline-size')).toBe('anchor-size(inline)')
    floating.showPopover()
    await expect.poll(() => side.value).toBe('bottom')
    expect(rect(floating).width).toBeCloseTo(120, 0)
    expect(align.value).toBe('center')
  })

  it('reports inline sides', async () => {
    const anchor = h('div', { class: 'anchor middle' })
    const { floating, side, align } = setup(anchor, { placement: 'inline-end span-block-end' })
    floating.showPopover()
    await expect.poll(() => side.value).toBe('right')
    expect(align.value).toBe('start')
  })

  it('does not anchor while inactive, and anchors once active', async () => {
    const anchor = h('div', { class: 'anchor middle' })
    const floating = h('div', { class: 'floating', popover: 'manual' })
    document.body.append(anchor, floating)
    const active = ref(false)
    const { calls, setStyle } = styleWriter(floating)
    inScope(() => useAnchor(floating, anchor, { active, setStyle }))
    expect(anchor.style.getPropertyValue('anchor-name')).toBe('')
    expect(calls.has('position-anchor')).toBe(false)
    active.value = true
    await nextTick()
    expect(anchor.style.getPropertyValue('anchor-name')).toMatch(/^--anchor-\d+$/)
    active.value = false
    await nextTick()
    expect(anchor.style.getPropertyValue('anchor-name')).toBe('')
  })

  describe('from an element whose styles live in its shadow root', () => {
    it('uses the implicit anchor through a :host rule when shown with a source', async () => {
      const { host, release } = anchoredHost()
      const anchor = h('div', { class: 'anchor middle' })
      document.body.append(anchor, host)
      const { result } = inScope(() =>
        useAnchor(host, anchor, {
          placement: 'block-end span-inline-end',
          offset: 6,
          implicit: true,
          setStyle: (property, value) => host.setStyle(property, value),
        }),
      )
      expect(anchor.style.getPropertyValue('anchor-name')).toBe('')
      host.showPopover({ source: anchor })
      await expect.poll(() => result.side.value).toBe('bottom')
      expect(rect(host).top).toBeCloseTo(rect(anchor).bottom + 6, 0)
      expect(rect(host).left).toBeCloseTo(rect(anchor).left, 0)
      release()
    })

    it('uses a named anchor when the reference is written in document scope', async () => {
      const { host, release } = anchoredHost()
      const anchor = h('div', { class: 'anchor middle' })
      document.body.append(anchor, host)
      const { result } = inScope(() =>
        useAnchor(host, anchor, {
          placement: 'block-end span-inline-end',
          offset: 6,
          setStyle: (property, value) => host.setStyle(property, value),
        }),
      )
      expect(anchor.style.getPropertyValue('anchor-name')).toMatch(/^--anchor-\d+$/)
      host.showPopover()
      await expect.poll(() => result.side.value).toBe('bottom')
      expect(rect(host).top).toBeCloseTo(rect(anchor).bottom + 6, 0)
      release()
    })
  })

  it('writes nothing where anchor positioning is missing', () => {
    vi.spyOn(CSS, 'supports').mockReturnValue(false)
    const anchor = h('div', { class: 'anchor middle' })
    const { supported, calls, side } = setup(anchor)
    expect(supported).toBe(false)
    expect(calls.size).toBe(0)
    expect(anchor.style.getPropertyValue('anchor-name')).toBe('')
    expect(side.value).toBe(null)
  })

  describe('direction, resets, gutter and re-measuring', () => {
    it('mirrors the placement in a subtree whose direction differs from the root, with margins in its own direction', async () => {
      const container = h('div', { dir: 'rtl' })
      document.body.append(container)
      const anchor = h('div', { class: 'anchor middle' })
      const floating = h('div', { class: 'floating', popover: 'manual' }, 'Panel')
      container.append(anchor, floating)
      const { calls, setStyle } = styleWriter(floating)
      const placement = ref('inline-end')
      inScope(() => useAnchor(floating, anchor, { placement, offset: 8, direction: 'auto', setStyle }))
      // A single keyword mirrors: its own inline end is the root's inline start.
      expect(calls.get('position-area')).toBe('inline-start')
      expect(calls.get('margin-inline-start')).toBe('8px')
      // A simple placement becomes physical insets in the element's own direction.
      placement.value = 'block-end span-inline-end'
      await nextTick()
      expect(calls.get('position-area')).toBe('none')
      expect(calls.get('top')).toBe('anchor(bottom)')
      expect(calls.get('right')).toBe('anchor(right)')
      floating.showPopover()
      await expect.poll(() => Math.round(rect(floating).right)).toBe(Math.round(rect(anchor).right))
      expect(rect(floating).top).toBeCloseTo(rect(anchor).bottom + 8, 0)
    })

    it('passes keywords through unchanged without `direction`, and in a matching direction', () => {
      const container = h('div', { dir: 'rtl' })
      document.body.append(container)
      const floating = h('div', { class: 'floating', popover: 'manual' })
      container.append(floating)
      const { calls, setStyle } = styleWriter(floating)
      inScope(() => useAnchor(floating, h('div'), { placement: 'inline-end', setStyle }))
      expect(calls.get('position-area')).toBe('inline-end')
      const { calls: ltr, setStyle: write } = styleWriter(floating)
      inScope(() => useAnchor(h('div', { popover: 'manual' }), h('div'), { placement: 'inline-end', direction: 'auto', setStyle: write }))
      expect(ltr.get('position-area')).toBe('inline-end')
    })

    it('resets the margins that stop facing the anchor instead of removing them', async () => {
      const placement = ref('block-end')
      const floating = h('div', { class: 'floating', popover: 'manual' })
      const { calls, setStyle } = styleWriter(floating)
      inScope(() => useAnchor(floating, h('div'), { placement, offset: 8, resetMargin: '0px', setStyle }))
      expect(calls.get('margin-block-start')).toBe('8px')
      expect(calls.get('margin-block-end')).toBe('0px')
      // Physical margins are left alone while the placement is logical, so they never beat it.
      expect(calls.has('margin-top')).toBe(false)
      placement.value = 'block-start'
      await nextTick()
      expect(calls.get('margin-block-start')).toBe('0px')
      expect(calls.get('margin-block-end')).toBe('8px')
    })

    it('keeps a gutter on the cross axis of a one-sided placement, and none for corners', async () => {
      const placement = ref('block-end')
      const floating = h('div', { class: 'floating', popover: 'manual' })
      const { calls, setStyle } = styleWriter(floating)
      inScope(() => useAnchor(floating, h('div'), { placement, gutter: 8, setStyle }))
      expect(calls.get('inset-inline')).toBe('8px')
      placement.value = 'inline-start center'
      await nextTick()
      expect(calls.get('inset-inline')).toBe('auto')
      expect(calls.get('inset-block')).toBe('8px')
      placement.value = 'block-end span-inline-end'
      await nextTick()
      expect(calls.get('inset-block')).toBe('auto')
    })

    it('measures the origin from the untransformed box while an entrance scales it', async () => {
      css('.scaled { scale: 0.5; transform-origin: 0 0; }')
      const anchor = h('div', { class: 'anchor middle' })
      const { floating, calls, side } = setup(anchor, { placement: 'block-end' })
      floating.classList.add('scaled')
      floating.showPopover()
      await expect.poll(() => side.value).toBe('bottom')
      // The anchor's center, 100px into a 200px box, whatever the scale.
      expect(calls.get('--transform-origin')).toBe('100px top')
    })

    it('measures again when the placement changes, without a resize', async () => {
      const anchor = h('div', { class: 'anchor middle' })
      const placement = ref('block-end')
      const floating = h('div', { class: 'floating', popover: 'manual' })
      document.body.append(anchor, floating)
      const { setStyle } = styleWriter(floating)
      const { result } = inScope(() => useAnchor(floating, anchor, { placement, setStyle }))
      floating.showPopover()
      await expect.poll(() => result.side.value).toBe('bottom')
      placement.value = 'block-start'
      await expect.poll(() => result.side.value).toBe('top')
    })

    it('removes the style attribute it created on the anchor', () => {
      const anchor = h('div', { class: 'anchor middle' })
      const { stop } = setup(anchor)
      expect(anchor.hasAttribute('style')).toBe(true)
      stop()
      expect(anchor.hasAttribute('style')).toBe(false)
    })
  })
})
