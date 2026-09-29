import { scroll } from 'motion'
import { getCurrentScope, onScopeDispose, shallowRef, toValue, watch, type MaybeRefOrGetter } from 'vue'

// Authors bind plain `@keyframes` to scroll with `animation-timeline` (a named timeline or
// `view()`/`scroll()`). Where scroll-driven animations are missing (Firefox), this pauses those
// same CSS animations and scrubs their `currentTime` from Motion's `scroll()` progress, so the
// effect is written once, in CSS. Where the platform supports them, it does nothing.

export interface ScrollScrubOptions {
  /** The scroll container. Defaults to the nearest scrollable ancestor, then the document. */
  source?: MaybeRefOrGetter<Element | null | undefined>
  /** `block`/`y` (default) or `inline`/`x`. */
  axis?: 'block' | 'inline' | 'x' | 'y'
  /**
   * `view` (default): progress of the element through the scrollport, like `view()`: 0 when it
   * starts to enter, 1 when it has fully left. `scroll`: the source's scroll progress, like `scroll()`.
   * In the fallback a nested source needs a non-static `position` for view progress.
   */
  timeline?: 'view' | 'scroll'
  /** Also scrub CSS animations on descendants (`getAnimations({ subtree: true })`). */
  subtree?: boolean
  /** Choose which CSS animations to scrub, for example by `animationName`. */
  filter?: (animation: CSSAnimation) => boolean
}

type MotionScrollOptions = NonNullable<Parameters<typeof scroll>[1]>

/** Effect duration given to animations whose duration resolved to 0 (`auto` without a scroll timeline). */
const FALLBACK_DURATION = 1000

/** `view()`'s default `cover` range: from the element's start meeting the scrollport's end to its end meeting the start. */
const COVER: MotionScrollOptions['offset'] = ['start end', 'end start']

/** Scroll-driven animations with ranges; partial implementations lack `animation-range`. */
export function supportsScrollTimelines() {
  return typeof CSS !== 'undefined' && CSS.supports('(animation-timeline: view()) and (animation-range: entry)')
}

/** The nearest ancestor that scrolls along `axis`, crossing shadow roots and slots; else the document scroller. */
function scrollParent(el: Element, inline: boolean) {
  const flatParent = (node: Element): Element | null =>
    node.assignedSlot ?? node.parentElement ?? (node.getRootNode() instanceof ShadowRoot ? (node.getRootNode() as ShadowRoot).host : null)
  for (let node = flatParent(el); node; node = flatParent(node)) {
    const overflow = getComputedStyle(node)[inline ? 'overflowX' : 'overflowY']
    if (overflow === 'auto' || overflow === 'scroll' || overflow === 'hidden') {
      if (node === el.ownerDocument.body || node === el.ownerDocument.documentElement) break
      return node
    }
  }
  return el.ownerDocument.scrollingElement ?? el.ownerDocument.documentElement
}

function isCSSAnimation(animation: Animation): animation is CSSAnimation {
  return typeof CSSAnimation !== 'undefined' && animation instanceof CSSAnimation
}

/** The effect time that one pass of the timeline covers: every iteration, or one when they repeat forever. */
function activeDuration(animation: Animation) {
  const timing = animation.effect?.getTiming()
  const duration = Number(timing?.duration) || 0
  const iterations = timing?.iterations ?? 1
  return { delay: Number(timing?.delay) || 0, span: duration * (Number.isFinite(iterations) ? iterations : 1) }
}

export function useScrollScrub(el: MaybeRefOrGetter<Element | null | undefined>, options: ScrollScrubOptions = {}) {
  const { timeline = 'view', subtree = false, filter } = options
  const inline = options.axis === 'inline' || options.axis === 'x'
  /** True while the fallback is scrubbing (false where the platform drives the animations). */
  const active = shallowRef(false)
  if (supportsScrollTimelines()) return { active, refresh: () => {}, stop: () => {} }

  let refresh = () => {}

  const stop = watch(
    [() => toValue(el), () => toValue(options.source)],
    ([target, source], _, onCleanup) => {
      if (!target) return
      const container = source ?? scrollParent(target, inline)
      let animations: CSSAnimation[] = []
      let progress = 0

      const apply = () => {
        for (const animation of animations) {
          const { delay, span } = activeDuration(animation)
          animation.currentTime = delay + progress * span
        }
      }

      const collect = () => {
        animations = target.getAnimations({ subtree }).filter(isCSSAnimation).filter((animation) => !filter || filter(animation))
        for (const animation of animations) {
          // Without scroll timelines, `animation-duration: auto` resolves to 0: give it a length to scrub.
          if (!Number(animation.effect?.getTiming().duration)) animation.effect?.updateTiming({ duration: FALLBACK_DURATION })
          if (animation.playState !== 'paused') animation.pause()
        }
        apply()
      }

      const cancel = scroll(
        (value: number) => {
          progress = value
          apply()
        },
        {
          container,
          axis: inline ? 'x' : 'y',
          ...(timeline === 'view' ? { target, offset: COVER } : {}),
        },
      )

      // Animations that start later (a class toggles, content appears) join on `animationstart`.
      const controller = new AbortController()
      target.addEventListener('animationstart', collect, { signal: controller.signal })
      refresh = collect
      collect()
      active.value = true

      onCleanup(() => {
        cancel()
        controller.abort()
        refresh = () => {}
        active.value = false
      })
    },
    { immediate: true },
  )

  if (getCurrentScope()) onScopeDispose(stop)

  return {
    active,
    /** Re-collects the element's CSS animations, for example after its classes changed. */
    refresh: () => refresh(),
    stop,
  }
}
