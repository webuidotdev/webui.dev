import { attribute } from '../build/attribute.ts'
import { follow, hold } from '../build/gesture.ts'
import { menuOf, open, slide } from '../press/menu.ts'

const ROW = 'li, tr'
/** Things in a row that have their own answer to a press that lasts, and to a right click. */
const OWN = 'input, select, textarea, [contenteditable], [commandfor], [confirm], [data-confirm], [part~="handle"]'

/** Takes away the point that the last menu hangs on. */
let clean = () => {}

/** Presses the button, but the menu comes to the pointer. */
function openAt({ clientX, clientY }: MouseEvent, button: HTMLElement, menu: HTMLElement, down?: PointerEvent) {
  if (menu.matches(':popover-open')) return
  clean()
  // The point becomes the anchor, so the menu flips at the screen edges like any other.
  const point = document.createElement('span')
  point.style.cssText = `position: fixed; left: ${clientX}px; top: ${clientY}px; anchor-name: --hold-menu`
  document.body.append(point)
  menu.style.setProperty('position-anchor', '--hold-menu')
  const done = (clean = () => {
    if (!point.isConnected) return
    point.remove()
    menu.style.removeProperty('position-anchor')
  })
  menu.addEventListener('toggle', async function closed({ newState }) {
    if (newState === 'open') return
    menu.removeEventListener('toggle', closed)
    // It fades out where it was.
    await Promise.allSettled(menu.getAnimations().map(({ finished }) => finished))
    done()
  })
  open(button, menu, down)
}

/**
 * A row of a list or a table whose button opens a menu opens it from anywhere: hold the row, or right
 * click it, and the menu comes to the pointer. It is a press of that button, so its `command` and the
 * `source` of the menu's `toggle` are the same. In a row with two menus nobody knows which one is
 * meant, so there it stays with the buttons.
 */
attribute(
  'commandfor',
  (button, _id, signal) => {
    const row = button.closest<HTMLElement>(ROW)
    const menu = menuOf(button)
    if (!row || !menu) return
    const alone = () =>
      [...row.querySelectorAll('[commandfor]')].filter((each) => each.closest(ROW) === row && menuOf(each)).length === 1
    let down: PointerEvent | undefined

    hold(
      row,
      {
        // On a Mac, Control makes it a right click, and that one comes by itself.
        press: ({ target, ctrlKey }) => !ctrlKey && !(target as Element).closest(OWN) && alone(),
        start: (event) => openAt(event, button, menu, event),
        ...slide,
      },
      signal,
    )
    row.addEventListener('pointerdown', (event) => (down = event), { signal })
    row.addEventListener(
      'contextmenu',
      (event) => {
        const touch = down?.pointerType === 'touch' && event.isTrusted
        // Only the browser can open a link in a new tab, so a right click on a link is the browser's.
        const own = (event.target as Element).closest(touch ? OWN : `a[href], ${OWN}`)
        if (event.defaultPrevented || (own && own !== button) || !alone()) return
        event.preventDefault()
        if (touch) return
        // On a Mac it comes with the press, on Windows after it.
        const pressed = event.buttons ? down : undefined
        openAt(event, button, menu, pressed)
        if (pressed) follow(pressed, slide, signal)
      },
      { signal },
    )
  },
  'hold/menu',
)
