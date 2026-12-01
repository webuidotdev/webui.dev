// The `--swipe` timeline where scroll-driven animations are missing (Firefox): the CSS animations
// inside the action groups are scrubbed from the row's scroll progress, the progress
// `animation-timeline: --swipe` would give them. Loaded lazily by the component, because
// `useScrollScrub` runs on Motion's `scroll()`.
import { effectScope, watch, type Ref } from '@ui/core'
import { useScrollScrub } from '@ui/core'

export function scrubGroups(host: HTMLElement, groups: readonly Readonly<Ref<HTMLElement | null>>[]) {
  watch(
    groups,
    (list, _, onCleanup) => {
      const scope = effectScope()
      scope.run(() => {
        for (const group of list) {
          if (group) useScrollScrub(group, { source: host, axis: 'inline', timeline: 'scroll', subtree: true })
        }
      })
      onCleanup(() => scope.stop())
    },
    { immediate: true },
  )
}
