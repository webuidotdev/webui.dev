// Mini player: play and pause, and the video follows you while it plays. Scrolled out of view, it
// floats into a corner (the floating panel, not a window: windows need a click); scrolled back, it
// docks. The picture-in-picture button pops it out into a window where the browser can. Close
// pauses and docks it; it won't float again until the next play.
// Replace the painted .mini-player-art with <video class="mini-player-video" playsinline> and call
// video.play() / video.pause().
await customElements.whenDefined('mini-player')

const player = document.getElementById('mini-player')
const frame = player.closest('.mini-player-frame')
const screen = player.querySelector('.mini-player-screen')
const play = player.querySelector('[data-mini-player-play]')
let followed = false

const setPlaying = (playing) => {
  screen.toggleAttribute('data-playing', playing)
  play.setAttribute('aria-label', playing ? 'Pause' : 'Play')
}

play.addEventListener('click', () => setPlaying(!screen.hasAttribute('data-playing')))

player.querySelector('[data-mini-player-close]').addEventListener('click', () => {
  setPlaying(false)
  player.popIn()
})

// Mostly scrolled away while playing: float. Mostly back, and floated by scrolling: dock. The gap
// between the two thresholds keeps a scroll that hovers near one of them from flipping it back and
// forth. No morph: these changes happen mid-scroll, and a morph would hold the page still for its
// duration; the card fades in from its corner instead.
new IntersectionObserver(([entry]) => {
  const ratio = entry.intersectionRatio
  const playing = screen.hasAttribute('data-playing')
  if (ratio < 0.25 && playing && !followed && player.mode === 'inline') {
    followed = true
    player.popOut({ mode: 'floating', morph: false })
  } else if (ratio > 0.6 && followed) {
    followed = false
    if (player.mode === 'floating') player.popIn({ morph: false })
  }
}, { threshold: [0, 0.25, 0.6, 1] }).observe(frame)

// Popped out or in by hand: scrolling no longer docks it.
player.addEventListener('popchange', (event) => {
  if (event.detail.mode !== 'floating') followed = false
})
