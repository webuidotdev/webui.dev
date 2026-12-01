// The page around the frame shows this app's markup next to it. It may press a button, close a
// dialog, scroll, or point at an element (an outline over it, like a browser's inspector), and it
// hears back what the app is doing: which layout the media queries chose, which dialog is open,
// whether the tab bar is tucked. Nothing else reaches in.
const home = parent !== window ? parent : null
const $ = (selector) => document.querySelector(selector)

addEventListener('message', (event) => {
  if (!home || event.source !== home) return
  const data = event.data?.webui
  if (!data) return
  if (typeof data.click === 'string') {
    // A press from the page's markup works like a tap: an open dialog closes first.
    const button = $(data.click)
    for (const dialog of document.querySelectorAll('dialog[open]')) if (!dialog.contains(button)) dialog.close()
    button?.click()
  }
  if (typeof data.close === 'string') {
    const dialog = $(data.close)
    if (dialog?.open) dialog.requestClose ? dialog.requestClose() : dialog.close()
  }
  if (typeof data.scroll === 'number') $('.app-content')?.scrollTo({ top: data.scroll, behavior: 'smooth' })
  if ('inspect' in data) inspect(typeof data.inspect === 'string' ? data.inspect : null)
})

// ---------------------------------------------------------------- what the app is doing, told to the page
const wide = matchMedia('(width >= 40rem)')
const desk = matchMedia('(width >= 64rem)')
const shell = $('.app-shell')
const tuckedNow = () => {
  try { return shell.matches(':has(> .app-content:state(direction-down):not(:state(at-end)))') } catch { return false }
}
let last = ''
const report = () => {
  const state = {
    layout: desk.matches ? 'desktop' : wide.matches ? 'tablet' : 'phone',
    drawer: $('#drawer')?.open ?? false,
    player: $('#now-playing')?.open ?? false,
    tucked: !wide.matches && tuckedNow(),
  }
  const text = JSON.stringify(state)
  if (text === last || !home) return
  last = text
  home.postMessage({ webuiApp: state }, '*')
}
wide.addEventListener('change', report)
desk.addEventListener('change', report)
const watch = new MutationObserver(report)
for (const dialog of document.querySelectorAll('dialog')) watch.observe(dialog, { attributes: true, attributeFilter: ['open'] })
let queued = false
const soon = () => {
  if (queued) return
  queued = true
  requestAnimationFrame(() => { queued = false; report() })
}
$('.app-content')?.addEventListener('scroll', soon, { passive: true })
$('.app-content')?.addEventListener('scrollend', () => setTimeout(report, 60))
report()

// ---------------------------------------------------------------- the inspector's outline
// A manual popover, so it sits in the top layer above an open dialog too.
const box = document.createElement('div')
box.className = 'inspect-box'
box.popover = 'manual'
box.setAttribute('aria-hidden', 'true')
box.innerHTML = '<span></span>'
document.body.append(box)
let target = null
const place = () => {
  if (!target) return
  const rect = target.getBoundingClientRect()
  const shown = rect.width > 0 && rect.height > 0 && target.checkVisibility?.() !== false
  box.toggleAttribute('data-off', !shown)
  if (!shown) return
  Object.assign(box.style, { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` })
  const tag = target.localName + (target.id ? `#${target.id}` : target.classList[0] ? `.${target.classList[0]}` : '')
  box.firstChild.textContent = `${tag}  ${Math.round(rect.width)} × ${Math.round(rect.height)}`
  box.toggleAttribute('data-below', rect.top < 22)
  requestAnimationFrame(place)
}
function inspect(selector) {
  target = selector ? $(selector) : null
  if (box.matches(':popover-open')) box.hidePopover()
  if (!target) return
  box.showPopover()
  place()
}

// ---------------------------------------------------------------- small things that make it feel alive
// Links in the demo go nowhere.
document.addEventListener('click', (event) => {
  if (event.target.closest('a[href="#"]')) event.preventDefault()
})

// The play buttons toggle together.
document.addEventListener('click', (event) => {
  const button = event.target.closest('.play, .np-play')
  if (!button) return
  const playing = button.getAttribute('aria-label') === 'Pause'
  for (const each of document.querySelectorAll('.play, .np-play')) {
    each.setAttribute('aria-label', playing ? 'Play' : 'Pause')
    each.querySelector('use').setAttribute('href', playing ? '#i-play' : '#i-pause')
  }
})
