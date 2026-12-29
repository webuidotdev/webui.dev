// Everything that is needed to be heard. It is one file without imports, loaded once for a page.

/** A piece of the file, in seconds. */
type Piece = [from: number, length?: number]

interface Recording {
  sound: AudioBuffer
  /** The same press, recorded a few times. */
  takes: { down: Piece; up?: Piece }[]
  /** The take that was heard last. */
  last: number
}

const recordings = new Map<string, Recording | undefined>()
let context: AudioContext | undefined
let rest: ReturnType<typeof setTimeout>
/** When something was heard last. */
let heard = -Infinity

/**
 * A file that starts with a second of silence holds several takes, one at every full second: the way
 * down, and 0.2 s later the way up. It is the layout of Button Sounds, so its files work as they are.
 * Any other file is one sound.
 */
function cut(sound: AudioBuffer): Recording {
  const samples = sound.getChannelData(0)
  /** From the first thing to be heard, so the sound comes with the press and not a moment after it. */
  const piece = (from: number, to: number): Piece | undefined => {
    const part = samples.subarray(from * sound.sampleRate, to * sound.sampleRate)
    const silence = part.findIndex((level) => Math.abs(level) > 0.01) / sound.sampleRate
    return silence < 0 ? undefined : [from + silence, to - from - silence]
  }
  const takes: Recording['takes'] = []
  if (!piece(0, 0.9))
    for (let second = 1; second < sound.duration; second++) {
      const down = piece(second, second + 0.2)
      if (down) takes.push({ down, up: piece(second + 0.2, second + 1) })
    }
  return { sound, takes: takes.length ? takes : [{ down: [0] }], last: 0 }
}

async function read(name: string, address?: string) {
  if (address) return (await fetch(address)).arrayBuffer()
  const { default: own } = await import('./recordings.ts')
  return Uint8Array.fromBase64(own[name]!).buffer
}

/** The recording for a name, or nothing while it is on its way: a late sound is worse than none. */
function load(name: string, style: CSSStyleDeclaration) {
  const value = style.getPropertyValue(`--sound-${name}`)
  if (value.trim() === 'none') return
  const address = /url\((["']?)(.+?)\1\)/.exec(value)?.[2]
  const id = address ?? name
  if (!recordings.has(id)) {
    recordings.set(id, undefined)
    read(name, address)
      // Unlike an AudioContext, this one may work before the person has pressed anything.
      .then((bytes) => new OfflineAudioContext(1, 1, 48_000).decodeAudioData(bytes))
      .then((sound) => recordings.set(id, cut(sound)))
      // Without the file it stays silent. The browser has already said why in the console.
      .catch(() => {})
  }
  return recordings.get(id)
}

export function prepare(style: CSSStyleDeclaration) {
  if (Number(style.getPropertyValue('--sound')))
    for (const name of ['press', 'on', 'off', 'tick', 'error']) load(name, style)
}

/** Every time another take. Returns the way up of the same take, for when the hand lets go. */
export function play(name: string, element: Element) {
  // The browser would keep it and let it out at the first press.
  if (!navigator.userActivation.hasBeenActive) return
  const style = getComputedStyle(element)
  const number = (property: string) => Number(style.getPropertyValue(property))
  const volume = Math.min(number('--sound'), 1)
  const pitch = number('--sound-pitch') || 1
  if (number('--haptics')) navigator.vibrate?.(8)
  const recording = volume > 0 && load(name, style)
  if (!recording) return

  // An audio context that is awake keeps a laptop from going to sleep.
  const speaker = (context ??= new AudioContext())
  speaker.resume().catch(() => {})
  clearTimeout(rest)
  rest = setTimeout(() => speaker.suspend(), 30_000)

  const { sound, takes } = recording
  // Any take but the last one.
  recording.last = (recording.last + 1 + Math.floor(Math.random() * (takes.length - 1))) % takes.length
  const { down, up } = takes[recording.last]!
  const start = (piece?: Piece, wait = 0) => {
    if (!piece) return
    heard = performance.now()
    const source = new AudioBufferSourceNode(speaker, { buffer: sound, playbackRate: pitch })
    source.connect(new GainNode(speaker, { gain: volume })).connect(speaker.destination)
    source.start(speaker.currentTime + wait, ...piece)
  }
  start(down)
  return (wait?: number) => start(up, wait)
}

/* ── What a person does ────────────────────────────────────────────────────────────────────── */

const CONTROL = 'button, a[href], summary, select, label, input'
const PRESSED = 'checkbox, radio, button, submit, reset, file, color'.replace(/\w+/g, '[type="$&"]')
const SILENT = `:disabled, [aria-disabled="true"], input:not(${PRESSED})`

/** What gives way under the hand, also inside of a shadow root. */
function keyOf(event: Event) {
  const all = event.composedPath().filter((node) => node instanceof HTMLElement)
  const found = all.find((element) => element.matches(CONTROL))
  const key = found instanceof HTMLLabelElement ? found.control : found
  return key?.matches(SILENT) ? undefined : key
}

/** Something that is on goes off, and the other way around. */
const soundOf = (key: Element) =>
  !key.matches('[type="checkbox"], [type="radio"], [aria-pressed], [aria-checked]')
    ? 'press'
    : key.matches('[type="checkbox"]:checked, [aria-pressed="true"], [aria-checked="true"]')
      ? 'off'
      : 'on'

const on = <K extends keyof HTMLElementEventMap>(type: K, run: (event: HTMLElementEventMap[K]) => unknown) =>
  document.addEventListener(type, run as EventListener, { capture: true, passive: true })

/** When the hand let go of the last thing, or Infinity while it is down. */
let hand = -Infinity
/** A script or an agent makes no sound. What an element does because of a person does. */
const byHand = () => performance.now() - hand < 1000

/** What is down, by pointer. */
const presses = new Map<number, { end: () => void; cancel: () => void }>()

on('pointerdown', (event) => {
  if (!event.isTrusted) return
  hand = Infinity
  // The end of the last one got lost, in a system menu for example.
  presses.get(event.pointerId)?.cancel()
  presses.delete(event.pointerId)
  const key = event.button ? undefined : keyOf(event)
  if (!key) return

  const name = soundOf(key)
  let down = false
  let up: ReturnType<typeof play>
  const press = () => {
    // The first touch of a page is allowed to be heard only when the finger lets go.
    down = navigator.userActivation.hasBeenActive
    up = play(name, key)
  }
  // A finger may be about to scroll.
  const timer = event.pointerType === 'mouse' ? undefined : setTimeout(press, 70)
  if (!timer) press()
  presses.set(event.pointerId, {
    end() {
      clearTimeout(timer)
      if (down) return up?.()
      press()
      up?.(0.06)
    },
    cancel() {
      clearTimeout(timer)
      up?.()
    },
  })
})

// The way up comes wherever the hand lets go, as on a real key.
for (const type of ['pointerup', 'pointercancel'] as const)
  on(type, ({ isTrusted, pointerId }) => {
    if (!isTrusted) return
    hand = performance.now()
    presses.get(pointerId)?.[type === 'pointerup' ? 'end' : 'cancel']()
    presses.delete(pointerId)
  })
for (const type of ['touchend', 'keydown', 'keyup', 'wheel'] as const)
  on(type, ({ isTrusted }) => isTrusted && (hand = performance.now()))

on('keydown', (event) => {
  if (!event.isTrusted || event.repeat || ![' ', 'Enter'].includes(event.key)) return
  const key = keyOf(event)
  // Space scrolls the page from a link, and Enter sends the form from a checkbox.
  if (!key?.matches(event.key === ' ' ? ':not(a)' : 'button, a, summary')) return
  const up = play(soundOf(key), key)
  document.addEventListener('keyup', () => up?.(), { capture: true, once: true })
})

/** One more, one further: what moves on under the hand clicks like a knob. */
const step = (element: Element) => byHand() && performance.now() - heard > 40 && play('tick', element)

on('click', (event) => {
  const key = keyOf(event)
  if (!key) return
  if (!event.isTrusted) step(key)
  // A screen reader presses without a finger or a key.
  else if (performance.now() - hand > 500) play(soundOf(key), key)?.(0.06)
})
on('input', ({ target }) => {
  const { type, min, max, step: by } = target as HTMLInputElement
  // A knob has a few clicks, a volume from 0 to 100 has none.
  const few = type === 'range' && (Number(max || 100) - Number(min)) / (Number(by) || 1) <= 40
  if (few || type === 'checkbox' || type === 'radio') step(target as Element)
})
on('focusin', ({ target }) => (target as Element).matches('[focusgroup~="menu"] > *') && step(target as Element))
on('reorder', ({ target }) => step(target as Element))
on('scrollsnapchange' as 'reorder', ({ target }) => (target as Element).matches('.tabs') && step(target as Element))

let failed: ReturnType<typeof setTimeout>
on('invalid', ({ target }) => {
  // Every wrong field says so at once, and the button is still on its way up.
  clearTimeout(failed)
  if (byHand()) failed = setTimeout(() => play('error', target as Element), 90)
})
