import { attribute } from '../element/element.ts'

/**
 * `<li contextmenu="actions">`: the popover menu with that id opens where you right-click, where you
 * hold a finger, or at the focused element with Shift+F10. `event.source` tells it which one.
 */
attribute('contextmenu', (element, id, signal) => {
  let hold: ReturnType<typeof setTimeout> | undefined
  let touch = false

  const open = (x: number, y: number) => {
    const menu = document.getElementById(id)
    if (!menu) return
    // The point becomes the anchor, so the menu flips at the screen edges like any other.
    const point = document.createElement('span')
    point.style.cssText = `position: fixed; left: ${x}px; top: ${y}px`
    element.append(point)
    menu.showPopover({ source: point })
    menu.addEventListener('toggle', function closed({ newState }) {
      if (newState === 'open') return
      menu.removeEventListener('toggle', closed)
      point.remove()
    })
  }

  element.addEventListener(
    'contextmenu',
    (event) => {
      event.preventDefault()
      clearTimeout(hold)
      if (touch) return
      const { clientX, clientY, buttons } = event
      // Where the event comes on press, the release would close the menu again. Wait for it.
      if (buttons) addEventListener('pointerup', () => setTimeout(open, 0, clientX, clientY), { once: true, signal })
      else open(clientX, clientY)
    },
    { signal },
  )

  element.addEventListener(
    'pointerdown',
    ({ pointerType, clientX, clientY }) => {
      touch = pointerType === 'touch'
      if (!touch) return
      const moved = new AbortController()
      const cancel = () => (clearTimeout(hold), moved.abort())
      hold = setTimeout(() => {
        navigator.vibrate?.(8)
        // The menu opens under the finger. The lift that follows must not press or close it.
        addEventListener('pointerup', () => setTimeout(open, 0, clientX, clientY), { once: true, signal })
        addEventListener('click', (click) => click.preventDefault(), {
          once: true,
          capture: true,
          signal: AbortSignal.timeout(700),
        })
      }, 450)
      element.addEventListener(
        'pointermove',
        (move) => {
          if (Math.hypot(move.clientX - clientX, move.clientY - clientY) > 8) cancel()
        },
        { signal: moved.signal },
      )
      for (const type of ['pointerup', 'pointercancel', 'scroll'])
        addEventListener(type, cancel, { signal: moved.signal })
    },
    { signal },
  )
})
