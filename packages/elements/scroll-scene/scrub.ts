// The scene's scroll-bound animations: the fallback scrubber, and the `once` holds.
//
// Scrub mode (no scroll-driven animations, as in Firefox, or a `source` other than the nearest
// scroller): the author's CSS animations in a scene run on time, so with no duration they finish
// at once and sit at their end. This pauses them and sets their `currentTime` from the scene's view
// progress on every scroll, so the same `@keyframes` follow the scroll everywhere. Leaving scrub
// mode (a `source` removed) gives them back their timeline, duration and play state.
//
// Native mode (scroll-driven animations, with `once`): the animations run on their timelines, and
// each is paused at its end once it gets there.
//
// With `once`, every animation holds its end state from the moment its own progress reaches 1,
// whatever its range; one that starts after the scene's range completed (new content, a class,
// a framework re-render) starts at its end. The element's own `style` and the author's nodes are
// never written: only Web Animations state changes (pause, time, timing, timeline).
//
// Only animations the scene claims (`claimScrub`) are scrubbed: another scrubber that got there
// first (a carousel scrubbing its slides) keeps its own.
//
// Which animations, in scrub mode: the CSS animations of the scene and its descendants (not those
// of a nested scene) that are bound to the scroll. An animation counts as bound when its timeline,
// read from `animation-timeline` where it parses or from `--animation-timeline` where it doesn't,
// is `--scene` or `view(…)`, or when it names no timeline and has no duration (a scroll-driven
// animation leaves its duration `auto`, which is 0 on the document timeline). An animation with a
// duration, or one that names another timeline (`--scroll`, `--carousel`), is left alone.
// In native mode: those whose timeline is a view timeline with a subject in this scene.
//
// Which range, in scrub mode: `--animation-range` on the animated element, else `animation-range`
// where it parses, else the scene's `range`. Both custom properties inherit: set them on the
// animated element, and reset them (`initial`) on descendants that animate differently.
import {
  claimScrub,
  describePort,
  flatParent,
  measureView as measure,
  parseRange,
  rangeProgress,
  releaseScrub,
  scrollParent,
  type ScrollPort as Port,
  type ViewMeasure,
  type ViewRange as SceneRange,
} from '@ui/core'

/** The effect length given to animations whose duration resolved to 0. */
const SCRUB_DURATION = 1000

export type SceneMode = 'off' | 'native' | 'scrub'

export interface SceneScrubOptions {
  host: HTMLElement
  /** The scene's range, used by animations that don't set their own. */
  range: () => SceneRange
  /** The scene's scrollport. */
  port: () => Port | null
  rootFontSize: () => number
  /** `once`: each animation holds its end state once it gets there. */
  once: () => boolean
  /** The scene's range has completed with `once`: new animations start at their end. */
  complete: () => boolean
}

interface Track {
  animation: Animation
  /** The element whose view progress drives it: the scene, or the target of a `view()` animation. */
  subject: Element
  /** Its own scrollport, for a `view()` subject; the scene's otherwise. */
  port: Port | null
  /** Its own range; null follows the scene's. */
  range: SceneRange | null
  /** `once`: at its end, and staying there. */
  held: boolean
  /** Scrub mode: what claiming changed, to give back. */
  claim: { timeline: AnimationTimeline | null; duration: EffectTiming['duration'] } | null
}

const isCSSAnimation = (animation: Animation): animation is CSSAnimation =>
  typeof CSSAnimation !== 'undefined' && animation instanceof CSSAnimation

/** Item `index` of a comma-separated computed list; a shorter list repeats, as animation lists do. */
function listItem(list: string | undefined, index: number) {
  const items = (list ?? '').split(',').map((item) => item.trim())
  if (!items.length || (items.length === 1 && !items[0])) return ''
  return items[index % items.length] ?? ''
}

/** A time from Web Animations as a number: ms, or the percentage of a progress-based timeline. */
function timeValue(time: CSSNumberish | null | undefined) {
  if (time == null) return Number.NaN
  if (typeof time === 'number') return time
  return 'value' in time ? Number((time as CSSUnitValue).value) : Number.NaN // explicit: CSSNumericValue has no value in its type
}

/** The scene an element belongs to: the nearest scene among itself and its flat-tree ancestors. */
export function ownerScene(el: Element, tag: string): Element | null {
  for (let node: Element | null = el; node; node = flatParent(node)) if (node.localName === tag) return node
  return null
}

export function createSceneScrub({ host, range, port, rootFontSize, once, complete }: SceneScrubOptions) {
  let mode: SceneMode = 'off'
  let tracks = new Map<Animation, Track>()
  let ignored = new WeakSet<Animation>()
  let listeners: AbortController | null = null
  let mutations: MutationObserver | null = null
  let frame = 0
  /** Native mode: new animations `once` puts at their end in the next frame. */
  const pendingEnd = new WeakSet<Animation>()

  /** Scrub mode: the track for an animation, or null when it isn't the scene's to scrub. */
  function scrubTrack(animation: Animation): Omit<Track, 'held' | 'claim'> | null {
    if (!isCSSAnimation(animation)) return null
    const effect = animation.effect
    if (!(effect instanceof KeyframeEffect) || !effect.target) return null
    const target = effect.target
    if (ownerScene(target, host.localName) !== host) return null

    const style = getComputedStyle(target, effect.pseudoElement)
    const names = style.animationName.split(',').map((name) => name.trim())
    const index = Math.max(0, names.indexOf(animation.animationName))
    const parsed = 'animationTimeline' in style ? listItem(style.animationTimeline, index) : ''
    const timeline = listItem(style.getPropertyValue('--animation-timeline'), index) || (parsed && parsed !== 'auto' ? parsed : '')

    let subject: Element = host
    let subjectPort: Port | null = null
    if (timeline) {
      const view = timeline.match(/^view\(\s*([a-z]*)/)
      if (view) {
        // `view()`: the animated element's own progress through its scroller.
        const axis = view[1]
        subject = target
        subjectPort = describePort(scrollParent(target), axis === 'inline' || axis === 'x')
      } else if (timeline !== '--scene') {
        return null
      }
    } else if (!tracks.has(animation) && Number(effect.getTiming().duration) > 0) {
      // Runs on time (a spinner, a hover effect): not ours.
      return null
    }

    const ownRange = listItem(style.getPropertyValue('--animation-range'), index)
    let trackRange = ownRange ? parseRange(ownRange, rootFontSize()) : null
    if (!trackRange && 'animationRangeStart' in style) {
      const start = listItem(style.animationRangeStart, index)
      const end = listItem(style.animationRangeEnd, index)
      if (start && (start !== 'normal' || end !== 'normal')) trackRange = parseRange(`${start} ${end || 'normal'}`, rootFontSize())
    }
    return { animation, subject, port: subjectPort, range: trackRange }
  }

  /** Native mode: whether a scroll-driven animation is bound to this scene (its `--scene`, or a `view()` in it). */
  function nativeBound(animation: Animation) {
    const timeline = animation.timeline
    if (typeof ViewTimeline === 'undefined' || !(timeline instanceof ViewTimeline) || !timeline.subject) return false
    const target = (animation.effect as KeyframeEffect | null)?.target // explicit: effects of CSS animations are keyframe effects
    return !!target && ownerScene(target, host.localName) === host && ownerScene(timeline.subject, host.localName) === host
  }

  function claim(animation: Animation): Track['claim'] {
    const timing = animation.effect?.getTiming()
    const saved = { timeline: animation.timeline, duration: timing?.duration }
    const doc = (animation.effect as KeyframeEffect | null)?.target?.ownerDocument ?? document // explicit: see nativeBound
    // Bound to a native timeline (a scene with `source` in an engine that has them): take it over.
    if (animation.timeline && animation.timeline !== doc.timeline) {
      try {
        animation.timeline = doc.timeline
      } catch {
        // Engines that can't reassign a CSS animation's timeline keep it; the scrub still pauses it.
      }
    }
    // Without a scroll timeline `animation-duration: auto` is 0: give it a length to scrub.
    if (!(Number(timing?.duration) > 0)) animation.effect?.updateTiming({ duration: SCRUB_DURATION })
    if (animation.playState !== 'paused') animation.pause()
    return saved
  }

  /** Gives a claimed animation back to CSS: its timeline, its duration, running. */
  function unclaim({ animation, claim: saved }: Track) {
    if (!saved || animation.playState === 'idle') return
    try {
      if (saved.timeline && animation.timeline !== saved.timeline) animation.timeline = saved.timeline
    } catch {
      // As in claim.
    }
    // A progress-based duration (a percentage) reads back as `auto` for CSS.
    const duration = saved.duration
    animation.effect?.updateTiming({ duration: typeof duration === 'number' || typeof duration === 'string' ? duration : 'auto' })
    animation.play()
  }

  /** The scrubbed time for a progress from 0 to 1. */
  function timeAt(animation: Animation, progress: number) {
    const timing = animation.effect?.getTiming()
    const iterations = Number(timing?.iterations ?? 1)
    const span = (Number(timing?.duration) || 0) * (Number.isFinite(iterations) ? iterations : 1)
    return (Number(timing?.delay) || 0) + progress * span
  }

  /** Native mode: pauses a scroll-driven animation at its end. */
  function holdNative(track: Track) {
    const { animation } = track
    if (animation.playState === 'idle') return
    const end = animation.effect?.getComputedTiming().endTime
    animation.pause()
    if (end != null) animation.currentTime = end
    track.held = true
  }

  /** Finds the scene's animations again: after a new one starts, one is removed, or the mode changes. */
  function collect() {
    if (mode === 'off') return
    const next = new Map<Animation, Track>()
    const late = once() && complete()
    for (const animation of host.getAnimations({ subtree: true })) {
      if (ignored.has(animation) || animation.playState === 'idle') continue
      const known = tracks.get(animation)
      if (mode === 'native') {
        if (known) next.set(animation, known)
        else if (nativeBound(animation)) {
          // Held in the next frame, once the timeline has its time: no frame shows it early.
          next.set(animation, { animation, subject: host, port: null, range: null, held: false, claim: null })
          if (late) pendingEnd.add(animation)
        } else ignored.add(animation)
        continue
      }
      const found = scrubTrack(animation)
      if (!found) {
        if (!known) ignored.add(animation)
        continue
      }
      // Another scrubber has it (the scene sits in a carousel slide that scrubs its slides): it
      // stays theirs. It is looked at again when the scene collects next.
      if (!known && !claimScrub(animation, host)) continue
      const track: Track = known ? Object.assign(known, found) : { ...found, held: false, claim: claim(animation) }
      if (!known && late) {
        // The scene has played through: new content starts where the rest is held, at its end.
        animation.currentTime = timeAt(animation, 1)
        track.held = true
      }
      next.set(animation, track)
    }
    tracks = next
    update()
  }

  /** Native mode, in a frame: holds the animations that have reached their end. */
  function checkNative() {
    frame = 0
    if (mode !== 'native' || !once()) return
    for (const track of tracks.values()) {
      if (track.held) continue
      if (pendingEnd.has(track.animation)) {
        pendingEnd.delete(track.animation)
        holdNative(track)
        continue
      }
      const timing = track.animation.effect?.getComputedTiming()
      const local = timeValue(timing?.localTime)
      const end = timeValue(timing?.endTime)
      if (Number.isFinite(local) && Number.isFinite(end) && local >= end - 1e-6) holdNative(track)
    }
  }

  /** Scrub mode: sets every claimed animation's time from its subject's progress. */
  function apply(hostGeometry?: ViewMeasure) {
    const scenePort = port()
    if (!scenePort || !tracks.size) return
    const sceneRange = range()
    const hold = once()
    // Read every subject first, then write: one layout for the whole scene.
    const measured = new Map<Element, ViewMeasure>()
    if (hostGeometry) measured.set(host, hostGeometry)
    const live: Track[] = []
    for (const track of tracks.values()) {
      // A canceled animation (its CSS went away) would come back to life if we set its time.
      if (track.held || track.animation.playState === 'idle') continue
      live.push(track)
      if (!measured.has(track.subject)) measured.set(track.subject, measure(track.subject, track.port ?? scenePort))
    }
    for (const track of live) {
      const progress = rangeProgress(track.range ?? sceneRange, measured.get(track.subject)!)
      track.animation.currentTime = timeAt(track.animation, progress)
      if (hold && progress >= 1) track.held = true
    }
  }

  /** After a scroll or a layout change, with the scene's own measure when the caller has it. */
  function update(hostGeometry?: ViewMeasure) {
    if (mode === 'scrub') apply(hostGeometry)
    else if (mode === 'native' && !frame && once()) {
      for (const track of tracks.values()) {
        if (!track.held) {
          frame = requestAnimationFrame(checkNative)
          break
        }
      }
    }
  }

  /** Lets held animations follow the scroll again (`once` removed). */
  function release() {
    for (const track of tracks.values()) {
      if (!track.held) continue
      track.held = false
      if (mode === 'native' && track.animation.playState === 'paused') track.animation.play()
    }
    update()
  }

  function teardown() {
    cancelAnimationFrame(frame)
    frame = 0
    listeners?.abort()
    listeners = null
    mutations?.disconnect()
    mutations = null
    for (const track of tracks.values()) {
      if (track.claim) {
        unclaim(track)
        releaseScrub(track.animation, host)
      } else if (track.held && track.animation.playState === 'paused') track.animation.play()
    }
    tracks = new Map()
    ignored = new WeakSet()
  }

  return {
    get mode() {
      return mode
    },
    /** Scrubs (`scrub`), only holds for `once` (`native`), or gives everything back (`off`). */
    setMode(next: SceneMode) {
      if (next === mode) return
      teardown()
      mode = next
      if (next === 'off') return
      listeners = new AbortController()
      // A class or state that adds an animation, or content that arrives, starts it: collect again.
      host.addEventListener('animationstart', collect, { signal: listeners.signal })
      host.addEventListener('animationcancel', collect, { signal: listeners.signal })
      if (next === 'native') {
        // A scroll-driven animation that starts before its range sends no animationstart.
        mutations = new MutationObserver(collect)
        mutations.observe(host, { subtree: true, childList: true, attributes: true })
      }
      collect()
    },
    collect,
    update,
    release,
    /** Measures `view()` subjects' scrollports again (after a resize). */
    remeasure() {
      for (const item of tracks.values()) {
        if (item.port) item.port = describePort(item.port.container, item.port.horizontal)
      }
    },
    /** How many animations the scene tracks. */
    get size() {
      return tracks.size
    },
    stop() {
      teardown()
      mode = 'off'
    },
  }
}

export type SceneScrub = ReturnType<typeof createSceneScrub>
