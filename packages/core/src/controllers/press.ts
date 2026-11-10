// One press for every input: a mouse, pen or finger released on the target, Enter, or Space
// released while the target has focus. Moving off the target lets go of the press (moving back
// takes it again, as native buttons do), and a touch the browser turns into a scroll cancels it.
// For elements that are not <button>s and still act on press: rows, cards, custom controls.
import { getCurrentScope, onScopeDispose, readonly, shallowRef, toValue, watch, type MaybeRefOrGetter } from '../reactivity'

export type PressSource = 'mouse' | 'pen' | 'touch' | 'keyboard'

export interface PressDetail {
  source: PressSource
  /** The event that started, ended or canceled the press. */
  event: Event
}

export interface PressOptions {
  /** A press started: show the pressed state. */
  onPressStart?: (detail: PressDetail) => void
  /** A press ended, finished or not: drop the pressed state. */
  onPressEnd?: (detail: PressDetail & { canceled: boolean }) => void
  /** A press finished on the target: act. */
  onPress?: (detail: PressDetail) => void
  /** While true, presses are ignored. */
  disabled?: MaybeRefOrGetter<boolean>
}

const sourceOf = (event: PointerEvent): PressSource => (event.pointerType === 'touch' || event.pointerType === 'pen' ? event.pointerType : 'mouse')

/** Presses on `target`. Returns `pressed`, true while a press is held on it. */
export function usePress(target: MaybeRefOrGetter<HTMLElement | null | undefined>, options: PressOptions = {}) {
  const pressed = shallowRef(false)
  let pointer: { id: number; source: PressSource } | undefined
  let spaceDown = false

  const start = (detail: PressDetail) => {
    if (pressed.value) return
    pressed.value = true
    options.onPressStart?.(detail)
  }
  const end = (detail: PressDetail, canceled: boolean) => {
    if (!pressed.value) return
    pressed.value = false
    options.onPressEnd?.({ ...detail, canceled })
  }
  const disabled = () => toValue(options.disabled) === true

  const inside = (el: HTMLElement, event: PointerEvent) => {
    const box = el.getBoundingClientRect()
    return event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom
  }

  const stop = watch(
    () => toValue(target),
    (el, _, onCleanup) => {
      if (!el) return
      const listeners = new AbortController()
      const { signal } = listeners
      el.addEventListener(
        'pointerdown',
        (event) => {
          if (disabled() || !event.isPrimary || event.button !== 0 || pointer) return
          pointer = { id: event.pointerId, source: sourceOf(event) }
          // Capture keeps the moves and the release coming when the pointer leaves the target.
          if (event.pointerType !== 'touch') {
            try {
              el.setPointerCapture(event.pointerId)
            } catch {
              // The pointer is already gone (released before this ran): nothing to capture.
            }
          }
          start({ source: pointer.source, event })
        },
        { signal },
      )
      el.addEventListener(
        'pointermove',
        (event) => {
          if (event.pointerId !== pointer?.id) return
          const over = inside(el, event)
          if (over) start({ source: pointer.source, event })
          else end({ source: pointer.source, event }, true)
        },
        { signal },
      )
      const release = (event: PointerEvent) => {
        if (event.pointerId !== pointer?.id) return
        const { source } = pointer
        pointer = undefined
        const done = event.type === 'pointerup' && pressed.value && inside(el, event) && !disabled()
        end({ source, event }, !done)
        if (done) options.onPress?.({ source, event })
      }
      el.addEventListener('pointerup', release, { signal })
      // The browser took the touch for a scroll, or the pointer went away.
      el.addEventListener('pointercancel', release, { signal })
      el.addEventListener('lostpointercapture', release, { signal })
      el.addEventListener(
        'keydown',
        (event) => {
          if (disabled() || event.target !== el || event.altKey || event.ctrlKey || event.metaKey) return
          if (event.key === 'Enter') {
            if (event.repeat) return
            start({ source: 'keyboard', event })
            end({ source: 'keyboard', event }, false)
            options.onPress?.({ source: 'keyboard', event })
          } else if (event.key === ' ') {
            // Space scrolls the page unless the press takes it.
            event.preventDefault()
            if (event.repeat || spaceDown) return
            spaceDown = true
            start({ source: 'keyboard', event })
          }
        },
        { signal },
      )
      el.addEventListener(
        'keyup',
        (event) => {
          if (event.key !== ' ' || !spaceDown) return
          spaceDown = false
          end({ source: 'keyboard', event }, false)
          if (!disabled()) options.onPress?.({ source: 'keyboard', event })
        },
        { signal },
      )
      el.addEventListener(
        'blur',
        (event) => {
          if (!spaceDown) return
          spaceDown = false
          end({ source: 'keyboard', event }, true)
        },
        { signal },
      )
      onCleanup(() => {
        listeners.abort()
        pointer = undefined
        spaceDown = false
        pressed.value = false
      })
    },
    { immediate: true },
  )
  if (getCurrentScope()) onScopeDispose(stop)
  return { pressed: readonly(pressed), stop }
}
