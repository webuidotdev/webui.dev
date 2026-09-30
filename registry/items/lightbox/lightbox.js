/**
 * Runs the lightbox on top of what the markup already does (a thumbnail opens the dialog with
 * command="show-modal", `morph` on the sheet grows it out of that thumbnail, and the carousel
 * swipes between photos):
 *
 * - Opens on the photo of the thumbnail you pressed (its data-index), already in place when the
 *   morph takes its picture of the viewer.
 * - Keeps the current photo marked (data-current) on its slide and its thumbnail: the CSS names
 *   that pair, so the photo morphs out of its thumbnail and back into the thumbnail of the photo
 *   you end on, and the counter follows.
 * - ← and → page through the photos from anywhere in the viewer (the carousel handles them
 *   itself while it has focus); Escape closes it, and focus lands on the thumbnail of the photo
 *   you were looking at.
 * - Marks the dialog (data-morphing) while it opens or closes, so the morph styles apply to
 *   this lightbox's transitions only.
 */
function whileTransitioning(element, attribute) {
  element.setAttribute(attribute, '')
  const done = () => element.removeAttribute(attribute)
  // The transition starts once the sheet has handled the command: look for it on the next frame.
  requestAnimationFrame(() => {
    const running = document.activeViewTransition
    if (running) running.finished.then(done, done)
    else setTimeout(done, 1000)
  })
}

for (const dialog of document.querySelectorAll('dialog.lightbox')) {
  const carousel = dialog.querySelector('scroll-carousel')
  if (!carousel) continue
  const slides = [...carousel.querySelectorAll(':scope > .lightbox-slide')]
  const thumbs = dialog.id ? [...document.querySelectorAll(`.lightbox-thumb[commandfor="${CSS.escape(dialog.id)}"]`)] : []
  const counter = dialog.querySelector('.lightbox-index')
  let current = 0

  const mark = (index) => {
    current = Math.min(Math.max(index, 0), slides.length - 1)
    slides.forEach((slide, i) => slide.toggleAttribute('data-current', i === current))
    for (const thumb of thumbs) thumb.toggleAttribute('data-current', Number(thumb.dataset.index) === current)
    if (counter) counter.textContent = String(current + 1)
  }

  dialog.addEventListener('command', (event) => {
    if (event.command === 'show-modal') {
      const index = Number(event.source?.dataset.index)
      if (Number.isInteger(index)) mark(index)
      whileTransitioning(dialog, 'data-morphing')
    } else if (event.command === 'close' || event.command === 'request-close') {
      whileTransitioning(dialog, 'data-morphing')
    }
  })
  // Escape and the sheet's own close requests.
  dialog.addEventListener('cancel', () => whileTransitioning(dialog, 'data-morphing'))

  // As the dialog opens (inside the morph's update), put the current photo in view before the
  // browser takes its picture of the viewer. The carousel may not have started yet: its index
  // tells it where it is when it does.
  new MutationObserver(() => {
    if (!dialog.open) return
    const slide = slides[current]
    if (!slide) return
    const rtl = getComputedStyle(carousel).direction === 'rtl'
    carousel.scrollLeft = rtl ? slide.offsetLeft + slide.offsetWidth - carousel.clientWidth : slide.offsetLeft
    carousel.index = current
  }).observe(dialog, { attributes: true, attributeFilter: ['open'] })

  carousel.addEventListener('slidechange', (event) => mark(event.detail.index))

  // The dialog gives focus back to the thumbnail that opened it; the one of the photo you were
  // looking at is where you are now.
  dialog.addEventListener('close', () => {
    const thumb = thumbs.find((each) => each.hasAttribute('data-current'))
    if (thumb && thumbs.includes(document.activeElement) && document.activeElement !== thumb) thumb.focus()
  })

  dialog.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.target === carousel || event.altKey || event.ctrlKey || event.metaKey) return
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    const rtl = getComputedStyle(dialog).direction === 'rtl'
    const forward = (event.key === 'ArrowRight') !== rtl
    const button = dialog.querySelector(`[commandfor="${CSS.escape(carousel.id)}"][command="${forward ? '--next' : '--prev'}"]`)
    if (!button) return
    event.preventDefault()
    // A click with no pointer behind it: the carousel moves at once, as keyboard steps do.
    button.click()
  })

  mark(0)
}
