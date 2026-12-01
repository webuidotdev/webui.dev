// The page around a device frame may change the look, press a button, close a dialog or scroll,
// to show the same markup at work on every screen. Nothing else reaches in.
const home = parent !== window ? parent : null
const looks = ['violet', 'ember', 'graphite']

addEventListener('message', (event) => {
  if (!home || event.source !== home) return
  const data = event.data?.webui
  if (!data) return
  if (looks.includes(data.look)) document.documentElement.dataset.look = data.look
  if (typeof data.click === 'string') document.querySelector(data.click)?.click()
  if (typeof data.close === 'string') {
    const dialog = document.querySelector(data.close)
    if (dialog?.open) dialog.requestClose ? dialog.requestClose() : dialog.close()
  }
  if (typeof data.scroll === 'number') document.querySelector('.app-content')?.scrollTo({ top: data.scroll, behavior: 'smooth' })
})

// Links in the demo go nowhere.
document.addEventListener('click', (event) => {
  if (event.target.closest('a[href="#"]')) event.preventDefault()
})

// The play buttons toggle, so the controls feel alive.
const pause = '#i-pause'
const play = '#i-play'
document.addEventListener('click', (event) => {
  const button = event.target.closest('.play, .np-play')
  if (!button) return
  const playing = button.getAttribute('aria-label') === 'Pause'
  for (const each of document.querySelectorAll('.play, .np-play')) {
    each.setAttribute('aria-label', playing ? 'Play' : 'Pause')
    each.querySelector('use').setAttribute('href', playing ? play : pause)
  }
})
