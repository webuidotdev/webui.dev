import { effectScope, onScopeDispose, toValue, watch, watchEffect, type MaybeRefOrGetter } from 'vue'
import {
  addLayer,
  composedAncestors,
  handleCloseRequest,
  invokes,
  isInsideLayer,
  topLayer,
  type DismissLayer,
  type DismissReason,
} from './layers'

export interface DismissOptions {
  /** Whether the layer is open. Only open layers join the stack. Default `true`. */
  enabled?: MaybeRefOrGetter<boolean | undefined>
  /**
   * Called when the user asks to dismiss the layer. The owner decides what happens, for example by
   * dispatching a cancelable intent event and closing only if it was not canceled.
   */
  onDismiss: (reason: DismissReason, event: Event) => void
  /** Escape and other close requests (the Android back gesture) dismiss the layer. Default `true`. */
  escape?: MaybeRefOrGetter<boolean | undefined>
  /** Presses outside the layer dismiss it. Default `true`. */
  outside?: MaybeRefOrGetter<boolean | undefined>
  /** Receive close requests through a `CloseWatcher` where the platform has one. Default `true`. */
  closeWatcher?: MaybeRefOrGetter<boolean | undefined>
  /** Focus moving to an element outside the layer dismisses it. Default `false`. */
  focusOut?: MaybeRefOrGetter<boolean | undefined>
  /** Elements that count as inside, such as the anchor. Invokers of the layer always count as inside. */
  ignore?: MaybeRefOrGetter<Iterable<Element | null | undefined> | null | undefined>
}

interface CloseWatcherLike extends EventTarget {
  destroy(): void
}

/**
 * Dismisses a layer on Escape, on a press outside it, and optionally when focus leaves it.
 *
 * - Only the topmost open layer reacts to Escape and to outside presses (see `layers.ts`).
 * - Close requests use `CloseWatcher` where available (Chrome, Firefox), which also covers the
 *   Android back gesture. Elsewhere a keydown Escape listener stands in.
 * - Outside presses are detected on `pointerdown` through `composedPath()`, so shadow DOM works. Touch
 *   waits for the finger to lift, so scrolling the page does not dismiss. Presses on invokers of the
 *   layer (`commandfor`, `popovertarget`, `interestfor`) are ignored: the invoker toggles it instead.
 * - `popover="auto"` hosts already close natively on Escape and outside presses, without a cancelable
 *   intent. Use `popover="manual"` with this controller when the dismissal must be cancelable, or turn
 *   the native paths off here (`escape: false`, `outside: false`) to avoid handling them twice.
 *
 * @example
 * useDismiss(host, {
 *   enabled: open,
 *   onDismiss: (reason) => { if (dispatch('dismiss', { detail: { reason }, cancelable: true })) host.hidePopover() },
 * })
 */
export function useDismiss(el: MaybeRefOrGetter<Element | null | undefined>, options: DismissOptions) {
  // explicit: no layer until the element is open
  let current: DismissLayer | undefined

  watch(
    [() => toValue(el), () => toValue(options.enabled) ?? true],
    ([node, enabled], _, onCleanup) => {
      if (!node || !enabled) return
      const scope = effectScope(true)
      scope.run(() => register(node))
      onCleanup(() => scope.stop())
    },
    { immediate: true },
  )

  function register(node: Element) {
    // explicit: armed only while close requests should reach this layer
    let watcher: CloseWatcherLike | undefined
    const layer = {
      el: node,
      escape: () => toValue(options.escape) ?? true,
      watchesClose: () => watcher !== undefined,
      outside: () => toValue(options.outside) ?? true,
      ignores: (candidate) => invokes(candidate, node) || [...(toValue(options.ignore) ?? [])].includes(candidate),
      dismiss: (reason, event) => options.onDismiss(reason, event),
    } satisfies DismissLayer
    current = layer
    onScopeDispose(addLayer(layer))
    onScopeDispose(() => {
      if (current === layer) current = undefined
    })

    watchEffect((onCleanup) => {
      const Watcher = (globalThis as { CloseWatcher?: new () => CloseWatcherLike }).CloseWatcher
      if (!Watcher || !layer.escape() || !(toValue(options.closeWatcher) ?? true)) return
      let timer = 0
      const arm = () => {
        try {
          watcher = new Watcher()
        } catch {
          // Not fully active (detached iframe, bfcache): the keydown fallback takes over.
          watcher = undefined
          return
        }
        watcher.addEventListener(
          'close',
          (event) => {
            watcher = undefined
            handleCloseRequest(event)
            // A close watcher is spent once it closes. If this layer is still open (the request went to a
            // layer above, or the owner kept it open), watch again once the request is fully processed.
            timer = window.setTimeout(arm)
          },
          { once: true },
        )
      }
      arm()
      onCleanup(() => {
        window.clearTimeout(timer)
        watcher?.destroy()
        watcher = undefined
      })
    })

    watchEffect((onCleanup) => {
      if (!toValue(options.focusOut)) return
      const onFocusout = (event: FocusEvent) => {
        const next = event.relatedTarget
        // Focus leaving the window or landing nowhere is not a request to dismiss.
        if (next instanceof Element && !isInsideLayer(layer, composedAncestors(next))) {
          options.onDismiss('focus', event)
        }
      }
      node.addEventListener('focusout', onFocusout as EventListener)
      onCleanup(() => node.removeEventListener('focusout', onFocusout as EventListener))
    })
  }

  return {
    /** Whether the layer is open and on top of the stack. */
    isTopmost: () => current !== undefined && topLayer() === current,
  }
}
