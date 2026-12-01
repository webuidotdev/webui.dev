import { scroll } from 'motion'
import { getCurrentScope, onScopeDispose, shallowRef, toValue, watch, type MaybeRefOrGetter } from '../reactivity'
import { claimScrub, releaseScrub } from './scroll-claims'
import { supportsScrollTimelines } from './scroll-support'
import { COVER_RANGE, describePort, parseRange, rangeProgress, measureView, type ViewRange } from './view-progress'

export { supportsScrollTimelines }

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
  /**
   * The part of the view timeline the animations run over, as `animation-range` would give it:
   * `entry`, `contain`, `entry 0% cover 30%`, or a parsed range. The progress then comes from
   * layout (`viewProgress`), which handles ranges whose bounds depend on the subject's size, and
   * not from Motion. Only with `timeline: 'view'`.
   */
  range?: MaybeRefOrGetter<ViewRange | string | null | undefined>
  /**
   * Who claims the animations (`claimScrub`). Animations another owner already scrubs are left to
   * it. Defaults to this controller; pass a shared owner when two scrubbers split one job.
   */
  owner?: object
}

type MotionScrollOptions = NonNullable<Parameters<typeof scroll>[1]>

/** Effect duration given to animations whose duration resolved to 0 (`auto` without a scroll timeline). */
const FALLBACK_DURATION = 1000

/** `view()`'s default `cover` range: from the element's start meeting the scrollport's end to its end meeting the start. */
const COVER: MotionScrollOptions['offset'] = ['start end', 'end start']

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
  const owner = options.owner ?? {}
  /** True while the fallback is scrubbing (false where the platform drives the animations). */
  const active = shallowRef(false)
  if (supportsScrollTimelines()) return { active, refresh: () => {}, stop: () => {} }

  let refresh = () => {}

  const stop = watch(
    [() => toValue(el), () => toValue(options.source), () => (timeline === 'view' ? toValue(options.range) : null)],
    ([target, source, rangeValue], _, onCleanup) => {
      if (!target) return
      const container = source ?? scrollParent(target, inline)
      let animations: CSSAnimation[] = []
      /** Every animation this scrubber claimed, to release on cleanup. */
      const claimed = new Set<Animation>()
      let progress = 0
      const range = rangeValue ? (typeof rangeValue === 'string' ? (parseRange(rangeValue) ?? COVER_RANGE) : rangeValue) : null

      const apply = () => {
        for (const animation of animations) {
          const { delay, span } = activeDuration(animation)
          animation.currentTime = delay + progress * span
        }
      }

      const collect = () => {
        animations = target
          .getAnimations({ subtree })
          .filter(isCSSAnimation)
          .filter((animation) => !filter || filter(animation))
          // Another scrubber has it (a scene inside a slide): it is theirs.
          .filter((animation) => claimScrub(animation, owner))
        for (const animation of animations) {
          claimed.add(animation)
          // Without scroll timelines, `animation-duration: auto` resolves to 0: give it a length to scrub.
          if (!Number(animation.effect?.getTiming().duration)) animation.effect?.updateTiming({ duration: FALLBACK_DURATION })
          if (animation.playState !== 'paused') animation.pause()
        }
        apply()
      }

      const controller = new AbortController()
      let cancel: () => void
      if (range) {
        // A range: the progress comes from layout, read on every scroll and size change.
        const read = () => {
          progress = rangeProgress(range, measureView(target, describePort(container, inline)))
          apply()
        }
        const scrollSource: EventTarget = container === container.ownerDocument.scrollingElement ? container.ownerDocument : container
        scrollSource.addEventListener('scroll', read, { passive: true, signal: controller.signal })
        const sizes = new ResizeObserver(read)
        sizes.observe(target)
        sizes.observe(container)
        read()
        cancel = () => sizes.disconnect()
      } else {
        cancel = scroll(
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
      }

      // Animations that start later (a class toggles, content appears) join on `animationstart`.
      target.addEventListener('animationstart', collect, { signal: controller.signal })
      refresh = collect
      collect()
      active.value = true

      onCleanup(() => {
        cancel()
        controller.abort()
        for (const animation of claimed) releaseScrub(animation, owner)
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
