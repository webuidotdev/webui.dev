// Loaded only where scroll-driven animations are missing (Firefox before 159): the container's
// --sheet-progress (which its ::backdrop follows) and the skin's keyframes bound to the --sheet
// timeline (the indent of a sheet covered by another one) are scrubbed from the sheet's scroll
// progress instead. A separate module, so Motion's scroll()
// is downloaded only by the engines that need it.
import { effectScope, watch, type Ref } from '@ui/core'
import { useScrollScrub } from '@ui/core'

export interface SheetScrubOptions {
  host: HTMLElement
  /** The sheet's `<dialog>` or `[popover]`, whose --sheet-progress animation the mechanics declare. */
  container: HTMLElement
  inline: Ref<boolean>
  panel: Ref<HTMLElement | null>
  /** The open sheet above this one, whose scroll drives this panel's indent. */
  covering: Ref<HTMLElement | null>
}

type Scrub = ReturnType<typeof useScrollScrub>

export function useSheetScrub({ host, container, inline, panel, covering }: SheetScrubOptions) {
  let progressScrub: Scrub | undefined
  let panelScrub: Scrub | undefined

  watch(
    inline,
    (isInline, _, onCleanup) => {
      const scope = effectScope()
      progressScrub = scope.run(() =>
        useScrollScrub(container, {
          source: host,
          timeline: 'scroll',
          axis: isInline ? 'x' : 'y',
          filter: (animation) => animation.animationName === 'sheet-view-progress',
        }),
      )
      onCleanup(() => {
        scope.stop()
        progressScrub = undefined
      })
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
    /** Picks up animations that just started (the container opened, the sheet got covered). */
    refresh() {
      progressScrub?.refresh()
      panelScrub?.refresh()
    },
  }
}
