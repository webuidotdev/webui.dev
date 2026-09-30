/**
 * Plays the stories. The markup already opens the dialog (an avatar's command="show-modal") and
 * swipes between people (the carousel); this script:
 *
 * - opens on the person whose avatar you pressed (data-index);
 * - shows one story at a time and moves on when its progress bar has filled (the bar is a CSS
 *   animation: its animationend is the story's end), to the next person after the last story,
 *   and closes after the last person;
 * - goes back or on with the tap zones, ← and →, and resumes each person where you left them;
 * - pauses while you press and hold (and hides the chrome), while the pause button is pressed
 *   and while the page is hidden.
 *
 * Moves from the keyboard jump; so does everything under reduced motion. The progress keeps
 * filling either way: it tells you how long a story stays.
 */
const HOLD = 200

let fromKeyboard = false
addEventListener('keydown', () => (fromKeyboard = true), { capture: true })
addEventListener('pointerdown', () => (fromKeyboard = false), { capture: true })

for (const dialog of document.querySelectorAll('dialog.story-viewer')) {
  const carousel = dialog.querySelector('scroll-carousel')
  if (!carousel) continue
  const people = [...carousel.querySelectorAll(':scope > .story-viewer-person')]
  const pause = dialog.querySelector('.story-viewer-pause')
  let person = 0
  let userPaused = false

  const frames = (slide) => [...slide.querySelectorAll('.story-viewer-frame')]
  const bars = (slide) => [...slide.querySelectorAll('.story-viewer-progress > li')]
  const frameOf = (slide) => Number(slide.dataset.frame ?? 0)

  /** Shows one story of a person and starts its bar from the beginning. */
  const show = (slide, index) => {
    const list = frames(slide)
    const at = Math.min(Math.max(index, 0), list.length - 1)
    slide.dataset.frame = String(at)
    list.forEach((frame, i) => (frame.hidden = i !== at))
    bars(slide).forEach((bar, i) => {
      if (i < at) bar.dataset.state = 'done'
      else if (i === at) bar.dataset.state = 'current'
      else bar.removeAttribute('data-state')
    })
    for (const animation of bars(slide)[at]?.getAnimations({ subtree: true }) ?? []) animation.currentTime = 0
  }

  /** Puts a person in view: at once from the keyboard (and while the dialog opens), else scrolled. */
  const goTo = (index, { instant = fromKeyboard } = {}) => {
    const slide = people[index]
    if (!slide) return
    if (instant) {
      const rtl = getComputedStyle(carousel).direction === 'rtl'
      const start = slide.offsetLeft - (carousel.clientWidth - slide.offsetWidth) / 2
      carousel.scrollLeft = rtl ? Math.min(start, 0) : Math.max(start, 0)
    }
    carousel.index = index
    person = index
    show(slide, frameOf(slide))
  }

  const close = () => (typeof dialog.requestClose === 'function' ? dialog.requestClose() : dialog.close())

  const next = () => {
    const slide = people[person]
    if (frameOf(slide) < frames(slide).length - 1) show(slide, frameOf(slide) + 1)
    else if (person < people.length - 1) goTo(person + 1)
    else close()
  }

  const previous = () => {
    const slide = people[person]
    if (frameOf(slide) > 0) show(slide, frameOf(slide) - 1)
    else if (person > 0) goTo(person - 1)
    else show(slide, 0)
  }

  const setPaused = () => {
    const paused = userPaused || document.hidden
    dialog.toggleAttribute('data-paused', paused)
    pause?.setAttribute('aria-pressed', String(userPaused))
  }

  // Open on the avatar's person, placed before the first frame paints.
  dialog.addEventListener('command', (event) => {
    if (event.command !== 'show-modal') return
    const index = Number(event.source?.dataset.index)
    if (Number.isInteger(index)) person = index
  })
  new MutationObserver(() => {
    if (dialog.open) goTo(person, { instant: true })
  }).observe(dialog, { attributes: true, attributeFilter: ['open'] })

  dialog.addEventListener('close', () => {
    userPaused = false
    dialog.removeAttribute('data-holding')
    setPaused()
  })

  // A swipe, a drag or a command moved to another person: play from where they were.
  carousel.addEventListener('slidechange', (event) => {
    person = event.detail.index
    show(people[person], frameOf(people[person]))
  })

  // The bar filled: the story is over.
  dialog.addEventListener('animationend', (event) => {
    if (event.animationName !== 'story-viewer-fill' || !dialog.open) return
    const bar = event.target
    if (bar instanceof Element && people[person]?.contains(bar) && bar.dataset.state === 'current') next()
  })

  // Tap zones, unless the press was a hold.
  let held = false
  dialog.addEventListener('click', (event) => {
    const zone = event.target instanceof Element ? event.target.closest('.story-viewer-back, .story-viewer-forward') : null
    if (!zone) return
    if (held) {
      held = false
      return
    }
    // A zone of a neighbor that peeks on a wide screen brings that person to the middle.
    const index = people.findIndex((slide) => slide.contains(zone))
    if (index !== person) goTo(index)
    else if (zone.classList.contains('story-viewer-back')) previous()
    else next()
  })

  // Press and hold pauses and hides the chrome; lifting resumes.
  let timer = 0
  const release = () => {
    clearTimeout(timer)
    dialog.removeAttribute('data-holding')
  }
  dialog.addEventListener('pointerdown', (event) => {
    if (!(event.target instanceof Element) || !event.target.closest('.story-viewer-stage') || event.button !== 0) return
    held = false
    clearTimeout(timer)
    timer = setTimeout(() => {
      held = true
      dialog.setAttribute('data-holding', '')
    }, HOLD)
  })
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) dialog.addEventListener(type, release)
  // A long press is a pause, not a menu.
  dialog.addEventListener('contextmenu', (event) => {
    if (event.target instanceof Element && event.target.closest('.story-viewer-stage')) event.preventDefault()
  })

  pause?.addEventListener('click', () => {
    userPaused = !userPaused
    setPaused()
  })
  document.addEventListener('visibilitychange', setPaused)

  dialog.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    const rtl = getComputedStyle(dialog).direction === 'rtl'
    if ((event.key === 'ArrowRight') !== rtl) next()
    else previous()
  })

  people.forEach((slide) => show(slide, 0))
}
