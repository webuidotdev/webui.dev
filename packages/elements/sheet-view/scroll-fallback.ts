// Loaded only where scroll-driven animations are missing (Firefox before 159): the container's
// --sheet-progress animation (which its ::backdrop follows) takes its time from the sheet's scroll
// progress, and the skin's keyframes bound to the --sheet timeline (the indent of a sheet covered
// by another one) are scrubbed from it. A separate module, so Motion's scroll() is downloaded only
// by the engines that need it.
import { scroll } from 'motion'
import { effectScope, watch, type Ref, type ShallowRef } from '@ui/core'
import { useScrollScrub } from '@ui/core'

export interface SheetScrubOptions {
  host: HTMLElement
  /** The paused --sheet-progress animation on the sheet's `<dialog>` or `[popover]`. */
  progress: ShallowRef<Animation | undefined>
  inline: Ref<boolean>
  panel: Ref<HTMLElement | null>
  /** The open sheet above this one, whose scroll drives this panel's indent. */
  covering: Ref<HTMLElement | null>
}

type Scrub = ReturnType<typeof useScrollScrub>

export function useSheetScrub({ host, progress, inline, panel, covering }: SheetScrubOptions) {
  let panelScrub: Scrub | undefined

  watch(
    [progress, inline],
    ([animation, isInline], _, onCleanup) => {
      if (!animation) return
      const span = Number(animation.effect?.getTiming().duration) || 0
      const stop = scroll(
        (value: number) => {
          animation.currentTime = value * span
        },
        { container: host, axis: isInline ? 'x' : 'y' },
      )
      onCleanup(stop)
    },
    { immediate: true },
  )

  watch(
    [panel, covering],
    ([element, source], _, onCleanup) => {
      if (!element || !source) return
      const sideways = source.matches(':state(side-start), :state(side-end)')
      const scope = effectScope()
      panelScrub = scope.run(() => useScrollScrub(element, { source, timeline: 'scroll', axis: sideways ? 'x' : 'y' }))
      onCleanup(() => {
        scope.stop()
        panelScrub = undefined
      })
    },
    { immediate: true },
  )

  return {
    /** Picks up animations that just started (the sheet got covered). */
    refresh() {
      panelScrub?.refresh()
    },
  }
}
