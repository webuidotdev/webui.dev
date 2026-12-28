import { attribute } from '../build/attribute.ts'
import { follow, hold } from '../build/gesture.ts'
import { slide } from '../press/menu.ts'

/** Things in a row that have their own answer to a press that lasts. */
const OWN = 'input, select, textarea, [commandfor], [part~="handle"]'

/**
 * `<li hold-menu="actions">`: the popover menu with that id opens under the finger or the mouse that
 * is held still, or at a right click, and the same press slides to an item and lets go on it.
 * Shift+F10 opens it from the keyboard. `event.source` of the menu's `toggle` tells where it came from.
 */
attribute('hold-menu', (element, id, signal) => {
  let down: PointerEvent | undefined

  function open({ clientX, clientY }: MouseEvent, pointer?: PointerEvent) {
    const menu = document.getElementById(id)
    if (!menu || menu.matches(':popover-open')) return
    // The point becomes the anchor, so the menu flips at the screen edges like any other.
    const point = document.createElement('span')
    point.style.cssText = `position: fixed; left: ${clientX}px; top: ${clientY}px`
    // In the same layer, so the menu opens above an open sheet and doesn't close it. Not in the
    // element: one more child there could change its layout.
    ;(element.closest('[popover], dialog') ?? document.body).append(point)
    menu.showPopover({ source: point })
    // The browser closes a layer when a press that began outside ends outside. This one ends inside.
    if (pointer?.isTrusted) menu.setPointerCapture(pointer.pointerId)
    menu.addEventListener('toggle', function closed({ newState }) {
      if (newState === 'open') return
      menu.removeEventListener('toggle', closed)
      point.remove()
    })
  }

  function press({ target, ctrlKey }: PointerEvent) {
    const own = (target as Element).closest(OWN)
    // On a Mac, Control makes it a right click, and that one comes by itself.
    return !ctrlKey && (!own || own.contains(element))
  }

  hold(element, { press, start: (event) => open(event, event), ...slide }, signal)
  element.addEventListener('pointerdown', (event) => (down = event), { signal })
  element.addEventListener(
    'contextmenu',
    (event) => {
      event.preventDefault()
      if (down?.pointerType === 'touch' && event.isTrusted) return
      // On a Mac it comes with the press, on Windows after it.
      const pressed = event.buttons ? down : undefined
      open(event, pressed)
      if (pressed) follow(pressed, slide, signal)
    },
    { signal },
  )
})
