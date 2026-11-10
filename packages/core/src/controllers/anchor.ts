import { onScopeDispose, readonly, ref, toValue, watch, watchEffect, type MaybeRefOrGetter } from '../reactivity'
import { invokes } from './layers'

/** The side of the anchor the floating element ended up on, after fallbacks. Physical, like the `side-*` states. */
export type AnchorSide = 'top' | 'right' | 'bottom' | 'left'
/** How the floating element lines up with the anchor along that side, in logical terms. */
export type AnchorAlign = 'start' | 'center' | 'end'

export interface AnchorOptions {
  /** `position-area` keywords; logical ones follow RTL and writing modes. Default `block-end`. */
  placement?: MaybeRefOrGetter<string | null | undefined>
  /** Gap between anchor and floating element: a CSS length, or pixels as a number. Default none. */
  offset?: MaybeRefOrGetter<string | number | null | undefined>
  /** Flip to the opposite side when the preferred one overflows. Default `true`. */
  flip?: MaybeRefOrGetter<boolean | undefined>
  /** Make the floating element as wide as the anchor (`anchor-size(inline)`). Default `false`. */
  matchWidth?: MaybeRefOrGetter<boolean | undefined>
  /** Whether the floating element is shown. Anchor names are written and layout is watched only while active. Default `true`. */
  active?: MaybeRefOrGetter<boolean | undefined>
  /**
   * Whether the browser already anchors the floating element to `anchor`.
   * Default (`undefined`): yes when implicit anchors exist and `anchor` is a declared invoker of the floating
   * element (`commandfor`, `popovertarget`, `interestfor`). Pass `true` when `anchor` is the `source` the
   * popover was shown with, `false` to always name the anchor explicitly. Elements that open themselves
   * should call `showPopover({ source: anchor })`, which keeps anchoring implicit.
   */
  implicit?: MaybeRefOrGetter<boolean | undefined>
  /**
   * Writes one property of the floating element, `null` removes it. Elements write into their `:host`
   * rule, never the `style` attribute. Receives `position-*`, margins, `inline-size` and the
   * `--transform-origin`, `--anchor-width` and `--available-height` variables.
   *
   * Anchor names are tree-scoped: `position-anchor: --anchor-N` written in a shadow-root `:host` rule
   * does not find the `anchor-name` on a light-DOM anchor (Chrome, Firefox and Safari agree). Write a
   * named `position-anchor` in document scope instead, for example a document-level rule for the host
   * keyed by a custom state. `position-anchor: auto` works from `:host` rules.
   */
  setStyle: (property: string, value: string | null) => void
  /** Called when the resolved side or alignment changes, for `:state(side-*)` / `:state(align-*)`. */
  onSide?: (side: AnchorSide, align: AnchorAlign) => void
  /**
   * The direction `placement`'s logical inline keywords are written in. `position-area` resolves them
   * against the containing block, which for the top layer is the viewport in the root's direction, so
   * a popover in a `dir="rtl"` subtree of a left-to-right page would grow the wrong way.
   * - `'auto'`: the floating element's own direction, checked each time it is shown. When it differs
   *   from the root's, the inline keywords are mirrored (margins stay in the element's direction),
   *   and a simple placement (one block keyword and one inline keyword, in horizontal writing modes)
   *   becomes physical `anchor()` insets instead, which Firefox also places right.
   * - `'ltr'` / `'rtl'`: the same, with that direction.
   * - Default (`undefined`): keywords pass through unchanged.
   */
  direction?: MaybeRefOrGetter<'auto' | 'ltr' | 'rtl' | null | undefined>
  /**
   * The value written for margins that don't face the anchor, instead of removing them. Use it when
   * mechanics CSS sets a default offset (for a popover shown before its component mounted) that must
   * not come back: `resetMargin: '0px'`. Only margins of the placement's own kind (logical or
   * physical) are reset, so a reset never overrides the facing margin.
   */
  resetMargin?: MaybeRefOrGetter<string | null | undefined>
  /**
   * Space kept between the floating element and the viewport edge it would otherwise touch, for
   * placements on one side of the anchor, centered or spanning across it (`block-end`,
   * `inline-start center`): the cross-axis insets (`inset-inline` or `inset-block`) shrink the area.
   * Corner and spanning placements get none. A CSS length, or pixels as a number. Default none.
   */
  gutter?: MaybeRefOrGetter<string | number | null | undefined>
}

const MARGINS = [
  'margin-block-start',
  'margin-block-end',
  'margin-inline-start',
  'margin-inline-end',
  'margin-top',
  'margin-right',
  'margin-bottom',
  'margin-left',
] as const
type Margin = (typeof MARGINS)[number]

/** For each keyword that places the box outside the anchor: the margin that faces the anchor. */
// explicit: looked up with any keyword
const FACING: Partial<Record<string, Margin>> = {
  'block-start': 'margin-block-end',
  'block-end': 'margin-block-start',
  'inline-start': 'margin-inline-end',
  'inline-end': 'margin-inline-start',
  top: 'margin-bottom',
  bottom: 'margin-top',
  left: 'margin-right',
  right: 'margin-left',
  'y-start': 'margin-bottom',
  'y-end': 'margin-top',
  'x-start': 'margin-right',
  'x-end': 'margin-left',
}
const INLINE_MARGINS = new Set<Margin>(['margin-inline-start', 'margin-inline-end', 'margin-left', 'margin-right'])
const LOGICAL_MARGINS = new Set<Margin>(['margin-block-start', 'margin-block-end', 'margin-inline-start', 'margin-inline-end'])
/** Physical insets written by the mixed-direction placement, removed otherwise. */
const INSETS = ['top', 'right', 'bottom', 'left'] as const

/** Inline keywords, mirrored for a containing block whose direction differs. */
const MIRROR: Readonly<Record<string, string>> = {
  'inline-start': 'inline-end',
  'inline-end': 'inline-start',
  'span-inline-start': 'span-inline-end',
  'span-inline-end': 'span-inline-start',
  'x-start': 'x-end',
  'x-end': 'x-start',
  'span-x-start': 'span-x-end',
  'span-x-end': 'span-x-start',
  start: 'end',
  end: 'start',
  'span-start': 'span-end',
  'span-end': 'span-start',
}
const GENERIC = new Set(['start', 'end', 'center', 'span-start', 'span-end', 'span-all'])
/** Keywords of the block (or y) axis: a generic keyword next to one of them is about the inline axis. */
const BLOCK_AXIS = /^(?:span-)?(?:block|y)-|^(?:span-)?(?:top|bottom)$/

/** The axis across each side keyword, for the gutter (physical ones read in horizontal writing modes). */
const CROSS_AXIS: Readonly<Record<string, 'inset-inline' | 'inset-block'>> = {
  'block-start': 'inset-inline',
  'block-end': 'inset-inline',
  top: 'inset-inline',
  bottom: 'inset-inline',
  'y-start': 'inset-inline',
  'y-end': 'inset-inline',
  'inline-start': 'inset-block',
  'inline-end': 'inset-block',
  left: 'inset-block',
  right: 'inset-block',
  'x-start': 'inset-block',
  'x-end': 'inset-block',
}

/** Block keywords of a simple placement, as the physical inset that puts the box there. */
const PHYSICAL_BLOCK: Readonly<Record<string, readonly [string, string]>> = {
  'block-end': ['top', 'anchor(bottom)'],
  bottom: ['top', 'anchor(bottom)'],
  'block-start': ['bottom', 'anchor(top)'],
  top: ['bottom', 'anchor(top)'],
}
/** Inline keywords of a simple placement for a left-to-right box: [inset side, anchor edge]. Right to left mirrors both. */
const PHYSICAL_INLINE: Readonly<Record<string, readonly ['left' | 'right', 'left' | 'right']>> = {
  'span-inline-end': ['left', 'left'],
  'span-inline-start': ['right', 'right'],
  'inline-end': ['left', 'right'],
  'inline-start': ['right', 'left'],
}
const FLIP = { left: 'right', right: 'left' } as const

/** Anchor names this module wrote, per anchor element, shared by every floating element using it. */
const anchorNames = new WeakMap<Element, { name: string; users: number; before: string; written: string; styled: boolean }>()
let anchorCount = 0
// explicit: unknown until first probed
let implicitAnchors: boolean | undefined

/**
 * Anchors a floating element to another element with CSS anchor positioning (🆕 Baseline 2026).
 *
 * - `placement` becomes `position-area`; `flip` adds `position-try-fallbacks` (flip-block / flip-inline);
 *   `offset` becomes the margin that faces the anchor, which the flip tactics mirror; `matchWidth` sets
 *   `inline-size: anchor-size(inline)`.
 * - The anchor is implicit when the browser knows it (invokers, `showPopover({ source })`): then
 *   `position-anchor: auto` and nothing is written on the anchor. Otherwise the anchor gets a unique
 *   `anchor-name` (the only inline style written on an author node) and the floating element
 *   `position-anchor`.
 * - After layout (next frame, and on resize, scroll and size changes) the resolved side and alignment
 *   are measured from both boxes and reported through `onSide`, together with `--transform-origin`
 *   (the anchor's center projected onto the facing edge), `--anchor-width` and `--available-height`.
 * - Where anchor positioning or `position-area` is missing, nothing is written and `supported` is
 *   false, so the element can switch to a centered or sheet presentation.
 */
export function useAnchor(
  floating: MaybeRefOrGetter<HTMLElement | null | undefined>,
  anchor: MaybeRefOrGetter<Element | null | undefined>,
  options: AnchorOptions,
) {
  // explicit: nothing is measured yet
  const side = ref<AnchorSide | null>(null)
  // explicit: nothing is measured yet
  const align = ref<AnchorAlign | null>(null)
  const supported =
    typeof CSS !== 'undefined' && CSS.supports('anchor-name: --a') && CSS.supports('position-area: block-end')
  const written = new Map<string, string | null>()
  let frame = 0
  let fullMeasure = false
  let settling = false
  let stopped = false
  /** The floating element's direction when it differs from the root's (mixed), else `null`. */
  const mixed = ref<'ltr' | 'rtl' | null>(null)

  /** Whether the floating element sits in the top layer, whose containing block follows the root. */
  const topLayered = (box: Element) => box.hasAttribute('popover') || box instanceof HTMLDialogElement

  const checkDirection = () => {
    const box = toValue(floating)
    const wanted = toValue(options.direction)
    if (!wanted || !box?.isConnected || !topLayered(box)) return void (mixed.value = null)
    const own = wanted === 'auto' ? getComputedStyle(box).direction : wanted
    const rootDirection = getComputedStyle(document.documentElement).direction
    mixed.value = own === rootDirection ? null : own === 'rtl' ? 'rtl' : 'ltr'
  }

  const write = (property: string, value: string | null) => {
    if ((written.get(property) ?? null) === value) return
    written.set(property, value)
    options.setStyle(property, value)
  }

  const schedule = (full: boolean) => {
    fullMeasure ||= full
    if (frame || stopped) return
    frame = requestAnimationFrame(() => {
      frame = 0
      const complete = fullMeasure
      fullMeasure = false
      measure(complete)
    })
  }

  const measure = (full: boolean) => {
    const box = toValue(floating)
    const target = toValue(anchor)
    if (!box?.isConnected || !target?.isConnected) return
    const drawn = box.getBoundingClientRect()
    // Hidden: nothing to report until it is shown again.
    if (!drawn.width && !drawn.height) return
    // The layout box, not the drawn one: an entrance scale would move the origin off the anchor.
    const floatingRect = untransformed(box, drawn)
    const anchorRect = target.getBoundingClientRect()
    const nextSide = sideOf(floatingRect, anchorRect)
    const nextAlign = alignOf(floatingRect, anchorRect, nextSide, getComputedStyle(box).direction === 'rtl')
    const flipped = nextSide !== side.value
    if (flipped || nextAlign !== align.value) {
      side.value = nextSide
      align.value = nextAlign
      options.onSide?.(nextSide, nextAlign)
    }
    // Rects include transforms. While the box animates, moving the origin would shift the running scale,
    // so it changes only on a flip or the first measurement, and everything is measured again once idle.
    const animations = box.getAnimations().filter((animation) => animation.playState === 'running')
    if (!animations.length || flipped || !written.has('--transform-origin')) {
      write('--transform-origin', originOf(floatingRect, anchorRect, nextSide))
    }
    if (full) {
      write('--anchor-width', px(anchorRect.width))
      write('--available-height', px(availableHeight(floatingRect, nextSide)))
    }
    if (animations.length && !settling) {
      settling = true
      void Promise.allSettled(animations.map((animation) => animation.finished)).then(() => {
        settling = false
        schedule(true)
      })
    }
  }

  /**
   * Firefox keeps the old implicit anchor of a popover hidden and shown again with another source in
   * the same task; a change of `position-anchor` makes it resolve the new one.
   */
  const refresh = () => {
    const box = toValue(floating)
    if (!supported || !box?.isConnected || written.get('position-anchor') !== 'auto') return
    write('position-anchor', 'none')
    void box.getBoundingClientRect()
    write('position-anchor', 'auto')
    schedule(true)
  }

  if (supported) {
    // Known before the first write, so the first frame already has the mirrored placement.
    checkDirection()
    watchEffect(() => {
      const authored = toValue(options.placement)?.trim() || 'block-end'
      const direction = mixed.value
      const physical = direction && toValue(anchor) ? physicalPlacement(authored, direction) : null
      const placement = direction ? mirror(authored) : authored
      // Margins face the anchor in the floating element's own direction: read from the authored keywords.
      const { facing, fallbacks } = parsePlacement(authored)
      const offset = cssLength(toValue(options.offset))
      const reset = toValue(options.resetMargin) ?? null
      const logical = [...facing].every((margin) => LOGICAL_MARGINS.has(margin))
      write('position-area', physical ? 'none' : placement)
      for (const inset of INSETS) write(inset, physical?.[inset] ?? null)
      write('position-try-fallbacks', (toValue(options.flip) ?? true) ? fallbacks : 'none')
      for (const margin of MARGINS) {
        const rest = reset !== null && LOGICAL_MARGINS.has(margin) === logical ? reset : null
        write(margin, offset && facing.has(margin) ? offset : rest)
      }
      write('inline-size', toValue(options.matchWidth) ? 'anchor-size(inline)' : null)
      const gutter = cssLength(toValue(options.gutter))
      const axis = gutter && !physical ? gutterAxis(authored) : null
      // `auto`, not a removal, once a gutter was written: a default from mechanics would come back.
      for (const property of ['inset-inline', 'inset-block'] as const) {
        write(property, axis === property ? gutter : written.has(property) ? 'auto' : null)
      }
    })

    // A new placement, offset or flip moves the box without resizing it: measure again.
    watch(
      [() => toValue(options.placement), () => toValue(options.offset), () => toValue(options.flip), () => toValue(options.matchWidth), mixed],
      () => schedule(true),
    )

    watch(
      [
        () => toValue(floating),
        () => toValue(anchor),
        () => toValue(options.active) ?? true,
        () => toValue(options.implicit),
      ],
      ([box, target, active, implicit], previous, onCleanup) => {
        if (!box || !active) return
        checkDirection()
        if (!target) return write('position-anchor', 'auto')
        if (!usesImplicitAnchor(box, target, implicit) && hasInlineStyle(target)) {
          write('position-anchor', acquireName(target))
          onCleanup(() => releaseName(target))
        } else {
          write('position-anchor', 'auto')
          // Shown again with another source while it stays active: re-anchor (Firefox).
          const [, before, wasActive] = previous ?? []
          if (wasActive && before && before !== target && box.matches(':popover-open')) refresh()
        }
        const observer = new ResizeObserver(() => schedule(true))
        observer.observe(box)
        observer.observe(target)
        const listeners = new AbortController()
        // Every opening measures again: a popover closed and reopened in the same task gets one
        // merged toggle, and its box never resizes. The direction may have changed meanwhile.
        box.addEventListener(
          'toggle',
          (event) => {
            if ((event as ToggleEvent).newState !== 'open') return
            checkDirection()
            schedule(true)
          },
          { signal: listeners.signal },
        )
        window.addEventListener('scroll', () => schedule(false), {
          capture: true,
          passive: true,
          signal: listeners.signal,
        })
        window.addEventListener('resize', () => schedule(true), { passive: true, signal: listeners.signal })
        schedule(true)
        onCleanup(() => {
          observer.disconnect()
          listeners.abort()
          cancelAnimationFrame(frame)
          frame = 0
        })
      },
      { immediate: true },
    )
  }

  onScopeDispose(() => {
    stopped = true
    cancelAnimationFrame(frame)
  }, true)

  return {
    /** The resolved side, or `null` before the first measurement. */
    side: readonly(side),
    /** The resolved alignment, or `null` before the first measurement. */
    align: readonly(align),
    /** Whether CSS anchor positioning is available. When false, present the element centered or as a sheet. */
    supported,
    /** Measures again on the next frame, for example after the content changed without a resize. */
    update: () => {
      checkDirection()
      schedule(true)
    },
    /** Re-resolves an implicit anchor (a popover shown again with another source; Firefox keeps the old one). */
    refresh,
  }
}

/** The placement in the root's direction: its inline keywords swapped, generic ones where they mean the inline axis. */
export function mirror(placement: string) {
  const [first = '', second, ...rest] = placement.trim().split(/\s+/)
  if (rest.length) return placement
  if (second === undefined) return GENERIC.has(first) ? `${first} ${MIRROR[first] ?? first}` : (MIRROR[first] ?? first)
  if (GENERIC.has(first) && GENERIC.has(second)) return `${first} ${MIRROR[second] ?? second}`
  const swap = (word: string, other: string) => (GENERIC.has(word) && !BLOCK_AXIS.test(other) ? word : (MIRROR[word] ?? word))
  return `${swap(first, second)} ${swap(second, first)}`
}

/**
 * A simple placement (a block keyword and an inline keyword) as physical `anchor()` insets in the
 * floating element's direction, for mixed-direction subtrees: Chromium and WebKit resolve logical
 * `position-area` keywords against the viewport's direction, and Firefox misplaces the box outright.
 * The flip fallbacks mirror insets just as they mirror areas. `null` for anything else.
 */
function physicalPlacement(placement: string, direction: 'ltr' | 'rtl'): Partial<Record<(typeof INSETS)[number], string>> | null {
  const [block, inline, ...rest] = placement.trim().toLowerCase().split(/\s+/)
  const vertical = PHYSICAL_BLOCK[block ?? '']
  const horizontal = PHYSICAL_INLINE[inline ?? '']
  if (rest.length || !vertical || !horizontal) return null
  if (!getComputedStyle(document.documentElement).writingMode.startsWith('horizontal')) return null
  const rtl = direction === 'rtl'
  const side = rtl ? FLIP[horizontal[0]] : horizontal[0]
  const edge = rtl ? FLIP[horizontal[1]] : horizontal[1]
  return { [vertical[0]]: vertical[1], [side]: `anchor(${edge})` }
}

/** The cross axis that takes a gutter: one side keyword, centered or spanning across. */
function gutterAxis(placement: string) {
  const tokens = placement.trim().toLowerCase().split(/\s+/).map((token) => token.replace(/^self-/, ''))
  const sides = tokens.filter((token) => token in CROSS_AXIS)
  const rest = tokens.filter((token) => !(token in CROSS_AXIS))
  if (sides.length !== 1 || !rest.every((token) => token === 'center' || token === 'span-all')) return null
  return CROSS_AXIS[sides[0]!] ?? null
}

/**
 * The box without its transform, when it is scaled (an entrance from `scale(0.95)`): the size from
 * the layout box, the position undone around the computed `transform-origin`. Translations are not
 * undone; entrances translate only in the sheet presentation, which isn't anchored.
 */
function untransformed(box: Element, rect: DOMRect) {
  if (!(box instanceof HTMLElement) || !box.offsetWidth || !box.offsetHeight) return rect
  const scaleX = rect.width / box.offsetWidth
  const scaleY = rect.height / box.offsetHeight
  if (Math.abs(scaleX - 1) < 0.002 && Math.abs(scaleY - 1) < 0.002) return rect
  const [originX = 0, originY = 0] = getComputedStyle(box)
    .transformOrigin.split(' ')
    .map((value) => Number.parseFloat(value) || 0)
  return new DOMRect(
    rect.left - originX * (1 - scaleX),
    rect.top - originY * (1 - scaleY),
    box.offsetWidth,
    box.offsetHeight,
  )
}

/** Splits `position-area` keywords into the margins that face the anchor and the fallback order. */
function parsePlacement(placement: string) {
  const tokens = placement
    .toLowerCase()
    .split(/\s+/)
    .map((token) => token.replace(/^self-/, ''))
  // Generic keywords name the block axis first, then the inline axis; a single one applies to both.
  const named = tokens.flatMap((token, index) => {
    if (token !== 'start' && token !== 'end') return [token]
    return tokens.length === 1 ? [generic(token, 0), generic(token, 1)] : [generic(token, index)]
  })
  const facing = new Set(named.flatMap((token) => FACING[token] ?? []))
  const inlineFirst = facing.size > 0 && [...facing].every((margin) => INLINE_MARGINS.has(margin))
  return {
    facing,
    fallbacks: inlineFirst
      ? 'flip-inline, flip-block, flip-block flip-inline'
      : 'flip-block, flip-inline, flip-block flip-inline',
  }
}

/** A generic `start` / `end` keyword as the axis-specific keyword it stands for. */
function generic(token: string, index: number) {
  return index === 0 ? `block-${token}` : `inline-${token}`
}

/**
 * Whether the browser anchors `box` to `target` on its own. Implicit anchors come from invokers and from
 * `showPopover({ source })`; engines that read the `source` option also anchor to it (Chrome 137,
 * Firefox 147, Safari 26), and both invoker polyfills show popovers with a `source`.
 */
function usesImplicitAnchor(box: Element, target: Element, implicit: boolean | undefined) {
  if (implicit === false || !supportsImplicitAnchors()) return false
  return implicit === true || invokes(target, box)
}

function supportsImplicitAnchors() {
  if (implicitAnchors !== undefined) return implicitAnchors
  implicitAnchors = false
  try {
    // Dictionary members are read before the method runs, so the getter reveals support without side effects.
    document.createElement('div').showPopover({
      get source() {
        implicitAnchors = true
        return undefined
      },
    })
  } catch {
    // Expected: the probe element is not a popover.
  }
  return implicitAnchors
}

function hasInlineStyle(target: Element): target is Element & ElementCSSInlineStyle {
  return 'style' in target && target.style instanceof CSSStyleDeclaration
}

/** Adds a unique `anchor-name` to the anchor, keeping any names it already has. */
function acquireName(target: Element & ElementCSSInlineStyle) {
  let entry = anchorNames.get(target)
  if (!entry) {
    const name = `--anchor-${++anchorCount}`
    const before = target.style.getPropertyValue('anchor-name')
    const styled = target.hasAttribute('style')
    const existing = getComputedStyle(target).getPropertyValue('anchor-name').trim()
    target.style.setProperty('anchor-name', existing && existing !== 'none' ? `${existing}, ${name}` : name)
    entry = { name, users: 0, before, written: target.style.getPropertyValue('anchor-name'), styled }
    anchorNames.set(target, entry)
  }
  entry.users++
  return entry.name
}

/** Removes the name again once no floating element uses it, restoring what was there before. */
function releaseName(target: Element & ElementCSSInlineStyle) {
  const entry = anchorNames.get(target)
  if (!entry || --entry.users > 0) return
  anchorNames.delete(target)
  const { style } = target
  const current = style.getPropertyValue('anchor-name')
  if (current === entry.written) {
    if (entry.before) style.setProperty('anchor-name', entry.before)
    else style.removeProperty('anchor-name')
  } else {
    // Someone else changed it since: only take our name out.
    const rest = current
      .split(',')
      .map((name) => name.trim())
      .filter((name) => name && name !== entry.name)
    if (rest.length) style.setProperty('anchor-name', rest.join(', '))
    else style.removeProperty('anchor-name')
  }
  // removeProperty() leaves an empty attribute behind: an author node that had none gets none back.
  if (!entry.styled && target.getAttribute('style') === '') target.removeAttribute('style')
}

/** The side of the anchor the box is on. Block-axis sides win for diagonal placements. */
function sideOf(box: DOMRect, anchor: DOMRect): AnchorSide {
  const tolerance = 1
  if (box.top >= anchor.bottom - tolerance) return 'bottom'
  if (box.bottom <= anchor.top + tolerance) return 'top'
  if (box.left >= anchor.right - tolerance) return 'right'
  if (box.right <= anchor.left + tolerance) return 'left'
  // Overlapping (for example `center`): the direction the box leans towards.
  const dx = box.left + box.width / 2 - (anchor.left + anchor.width / 2)
  const dy = box.top + box.height / 2 - (anchor.top + anchor.height / 2)
  if (Math.abs(dy) >= Math.abs(dx)) return dy < 0 ? 'top' : 'bottom'
  return dx < 0 ? 'left' : 'right'
}

/** Which edges line up along the side: start, center or end, logical in the box's direction. */
function alignOf(box: DOMRect, anchor: DOMRect, side: AnchorSide, rtl: boolean): AnchorAlign {
  const vertical = side === 'left' || side === 'right'
  const [boxStart, boxEnd, anchorStart, anchorEnd] = vertical
    ? [box.top, box.bottom, anchor.top, anchor.bottom]
    : rtl
      ? [-box.right, -box.left, -anchor.right, -anchor.left]
      : [box.left, box.right, anchor.left, anchor.right]
  const center = Math.abs((boxStart + boxEnd) / 2 - (anchorStart + anchorEnd) / 2)
  const start = Math.abs(boxStart - anchorStart)
  const end = Math.abs(boxEnd - anchorEnd)
  if (center <= Math.min(start, end) + 0.5) return 'center'
  return start <= end ? 'start' : 'end'
}

/** The point of the facing edge closest to the anchor's center, so the box grows out of its anchor. */
function originOf(box: DOMRect, anchor: DOMRect, side: AnchorSide) {
  const x = px(clamp(anchor.left + anchor.width / 2 - box.left, 0, box.width))
  const y = px(clamp(anchor.top + anchor.height / 2 - box.top, 0, box.height))
  if (side === 'bottom') return `${x} top`
  if (side === 'top') return `${x} bottom`
  return side === 'right' ? `left ${y}` : `right ${y}`
}

/** Room between the box's anchored edge and the viewport edge it grows towards. */
function availableHeight(box: DOMRect, side: AnchorSide) {
  const viewport = document.documentElement.clientHeight
  if (side === 'bottom') return Math.max(0, viewport - box.top)
  if (side === 'top') return Math.max(0, box.bottom)
  return viewport
}

function cssLength(value: string | number | null | undefined) {
  if (typeof value === 'number') return value ? `${value}px` : null
  return value?.trim() || null
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}

function px(value: number) {
  return `${Math.round(value * 100) / 100}px`
}
