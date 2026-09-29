import { onScopeDispose, readonly, ref, toValue, watch, watchEffect, type MaybeRefOrGetter } from 'vue'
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

/** Anchor names this module wrote, per anchor element, shared by every floating element using it. */
const anchorNames = new WeakMap<Element, { name: string; users: number; before: string; written: string }>()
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
    const floatingRect = box.getBoundingClientRect()
    // Hidden: nothing to report until it is shown again.
    if (!floatingRect.width && !floatingRect.height) return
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

  if (supported) {
    watchEffect(() => {
      const placement = toValue(options.placement)?.trim() || 'block-end'
      const { facing, fallbacks } = parsePlacement(placement)
      const offset = cssLength(toValue(options.offset))
      write('position-area', placement)
      write('position-try-fallbacks', (toValue(options.flip) ?? true) ? fallbacks : 'none')
      for (const margin of MARGINS) write(margin, offset && facing.has(margin) ? offset : null)
      write('inline-size', toValue(options.matchWidth) ? 'anchor-size(inline)' : null)
    })

    watch(
      [
        () => toValue(floating),
        () => toValue(anchor),
        () => toValue(options.active) ?? true,
        () => toValue(options.implicit),
      ],
      ([box, target, active, implicit], _, onCleanup) => {
        if (!box || !active) return
        if (!target) return write('position-anchor', 'auto')
        if (!usesImplicitAnchor(box, target, implicit) && hasInlineStyle(target)) {
          write('position-anchor', acquireName(target))
          onCleanup(() => releaseName(target))
        } else {
          write('position-anchor', 'auto')
        }
        const observer = new ResizeObserver(() => schedule(true))
        observer.observe(box)
        observer.observe(target)
        const listeners = new AbortController()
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
    update: () => schedule(true),
  }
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
    const existing = getComputedStyle(target).getPropertyValue('anchor-name').trim()
    target.style.setProperty('anchor-name', existing && existing !== 'none' ? `${existing}, ${name}` : name)
    entry = { name, users: 0, before, written: target.style.getPropertyValue('anchor-name') }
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
    return
  }
  // Someone else changed it since: only take our name out.
  const rest = current
    .split(',')
    .map((name) => name.trim())
    .filter((name) => name && name !== entry.name)
  if (rest.length) style.setProperty('anchor-name', rest.join(', '))
  else style.removeProperty('anchor-name')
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
