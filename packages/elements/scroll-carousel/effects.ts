// Slide effects where scroll-driven animations are missing (Firefox): each slide's CSS animations,
// and those of its descendants, are scrubbed from the slide's view progress through the carousel,
// the progress `animation-timeline: view(inline)` would give them. Loaded lazily by the component,
// because `useScrollScrub` runs on Motion's `scroll()`.
import { effectScope, watch, type Ref } from '@ui/core'
import { useScrollScrub } from '@ui/core'

export function scrubSlides(
  host: HTMLElement,
  slides: Readonly<Ref<readonly HTMLElement[]>>,
  filter: (animation: CSSAnimation) => boolean,
  owner: object,
) {
  watch(
    slides,
    (list, _, onCleanup) => {
      const scope = effectScope()
      scope.run(() => {
        for (const slide of list) useScrollScrub(slide, { source: host, axis: 'inline', subtree: true, filter, owner })
      })
      onCleanup(() => scope.stop())
    },
    { immediate: true },
  )
}
