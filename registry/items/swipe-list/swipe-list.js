// Swipe list: runs a row's actions, whether they come from a swipe, a tap on an action or the
// row's menu. Read and flag toggle the message and let the row close. Archive and delete keep the
// row where it is (preventDefault), hand focus to the next message if it was in the row, then
// collapse the row (height and opacity, 200 ms; at once from the keyboard) and remove it. Replace the bodies of `toggle` and `remove` with calls to your
// server; the bookkeeping around them (labels, focus, announcements) stays the same.

const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)'
const COLLAPSE = 200

for (const list of document.querySelectorAll('.swipe-list')) {
  const announcer = list.querySelector('.swipe-list-announcer')
  const unreadCount = list.querySelector('.swipe-list-unread-count')

  const announce = (message) => {
    if (!announcer) return
    // A new node, so the same words twice in a row are spoken twice.
    announcer.replaceChildren(document.createTextNode(message))
  }

  const countUnread = () => {
    if (unreadCount) unreadCount.textContent = String(list.querySelectorAll('.swipe-list-item[data-unread]').length)
  }

  /** Swaps every label in the row that names the opposite of `attribute`'s new state. */
  const relabel = (item, attribute, on) => {
    const [whenOn, whenOff] = attribute === 'unread' ? ['data-label-unread', 'data-label-read'] : ['data-label-flagged', 'data-label-unflagged']
    for (const label of item.querySelectorAll(`[${whenOn}]`)) label.textContent = label.getAttribute(on ? whenOn : whenOff)
  }

  const toggle = (item, attribute) => {
    const on = item.toggleAttribute(`data-${attribute}`)
    relabel(item, attribute, on)
    if (attribute === 'unread') {
      countUnread()
      announce(on ? 'Marked as unread' : 'Marked as read')
    } else {
      announce(on ? 'Flagged' : 'Unflagged')
    }
  }

  const remove = async (item, message) => {
    // Enter on an action or a menu item: keyboard actions don't animate, the row goes at once.
    const keyboard = document.activeElement?.matches(':focus-visible') ?? false
    // Focus moves on first: an inert row would drop it to the page for the whole collapse.
    const next = item.nextElementSibling ?? item.previousElementSibling
    if (item.contains(document.activeElement)) next?.querySelector('.swipe-list-link')?.focus()
    item.inert = true
    if (!keyboard) {
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
      // Under reduced motion the row fades where it is, and the list closes up at once.
      const keyframes = reduced
        ? [{ opacity: 1 }, { opacity: 0 }]
        : [{ blockSize: `${item.getBoundingClientRect().height}px`, opacity: 1 }, { blockSize: '0px', opacity: 0 }]
      await item.animate(keyframes, { duration: COLLAPSE, easing: EASE_OUT }).finished.catch(() => {})
    }
    item.remove()
    countUnread()
    announce(message)
  }

  /** Runs `action` on `item`. True when the row is going away. */
  const run = (item, action) => {
    switch (action) {
      case 'read':
        toggle(item, 'unread')
        return false
      case 'flag':
        toggle(item, 'flagged')
        return false
      case 'archive':
        remove(item, 'Message archived')
        return true
      case 'delete':
        remove(item, 'Message deleted')
        return true
      default:
        return false
    }
  }

  // Swipes and taps on the actions.
  list.addEventListener('action', (event) => {
    const item = event.target.closest('.swipe-list-item')
    // The row stays open (or swiped away) while it collapses, instead of sliding back first.
    if (item && run(item, event.detail.action)) event.preventDefault()
  })

  // The menu: the same actions, one tap or one key away.
  list.addEventListener('select', (event) => {
    const item = event.target.closest('.swipe-list-item')
    if (item) run(item, event.detail.item.value)
  })
}
