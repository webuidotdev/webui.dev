// Feedback: short synthesized sounds and vibrations that reinforce what people just did (a toggle,
// a drop, a full swipe, a refused action). Never the only signal: the interface already shows it.
//
//   <html data-sounds>          sounds on (off by default; give people one toggle, setSounds())
//   <html data-haptics="off">   vibrations off (on by default where the device vibrates)
//
//   import { feedback } from 'webui.dev/feedback'
//   feedback('success')
//
// Sounds are generated with Web Audio (no files) and play only after the page has had a user
// activation; --sound-volume and --sound-pitch tune them. Vibrations use navigator.vibrate() with
// the --haptic-* lengths. Where the device can't vibrate, WebKit gets the one haptic it offers to
// the web, the tick of an <input type="checkbox" switch> toggled inside the gesture (iOS 18 to 26.4).

export type Cue = 'tick' | 'pop' | 'swish' | 'success' | 'error'

const root = () => document.documentElement

/** Whether sounds are on: `data-sounds` on <html> (any value but "off"). */
export function soundsOn() {
  const value = root().getAttribute('data-sounds')
  return value !== null && value !== 'off'
}

/** Turns sounds on or off for the page. Store the choice yourself, and restore it before first use. */
export function setSounds(on: boolean) {
  root().toggleAttribute('data-sounds', on)
}

/** Whether vibrations are on: everywhere unless <html data-haptics="off">. */
export function hapticsOn() {
  return root().getAttribute('data-haptics') !== 'off'
}

/** Plays a cue's sound (if sounds are on) and its vibration (if haptics are on and supported). */
export function feedback(cue: Cue) {
  if (soundsOn()) play(cue)
  if (hapticsOn()) vibrate(cue)
}

/* ---------------------------------------------------------------- tokens */

function token(name: string, fallback: number) {
  const value = Number.parseFloat(getComputedStyle(root()).getPropertyValue(name))
  return Number.isFinite(value) ? value : fallback
}

/** A duration token in milliseconds (`8ms` or `0.008s`). */
function duration(name: string, fallback: number) {
  const raw = getComputedStyle(root()).getPropertyValue(name).trim()
  const value = Number.parseFloat(raw)
  if (!Number.isFinite(value)) return fallback
  return raw.endsWith('ms') ? value : raw.endsWith('s') ? value * 1000 : value
}

/* ---------------------------------------------------------------- sound */

let context: AudioContext | undefined

// A note: frequency in Hz (sweeping to `to`), start and length in seconds, a waveform and a level.
type Note = { hz: number; to?: number; at?: number; length: number; wave?: OscillatorType; level?: number }

const sounds: Record<Exclude<Cue, 'swish'>, Note[]> = {
  tick: [{ hz: 1800, length: 0.018, wave: 'triangle', level: 0.5 }],
  pop: [{ hz: 620, to: 320, length: 0.07, level: 0.8 }],
  success: [
    { hz: 660, length: 0.09, level: 0.6 },
    { hz: 990, at: 0.08, length: 0.14, level: 0.6 },
  ],
  error: [
    { hz: 330, length: 0.1, wave: 'triangle', level: 0.7 },
    { hz: 220, at: 0.11, length: 0.16, wave: 'triangle', level: 0.7 },
  ],
}

function play(cue: Cue) {
  // Sounds answer what a person did, so none before the page has had an activation.
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return
  if (typeof AudioContext === 'undefined') return
  context ??= new AudioContext()
  if (context.state === 'suspended') void context.resume()
  const volume = Math.min(Math.max(token('--sound-volume', 0.35), 0), 1)
  const pitch = token('--sound-pitch', 1)
  const start = context.currentTime + 0.005
  if (cue === 'swish') return noise(context, start, volume, pitch)
  for (const note of sounds[cue]) tone(context, start, volume, pitch, note)
}

function tone(audio: AudioContext, start: number, volume: number, pitch: number, note: Note) {
  const at = start + (note.at ?? 0)
  const end = at + note.length
  const oscillator = new OscillatorNode(audio, { type: note.wave ?? 'sine', frequency: note.hz * pitch })
  if (note.to) oscillator.frequency.exponentialRampToValueAtTime(note.to * pitch, end)
  const gain = envelope(audio, at, end, volume * (note.level ?? 1))
  oscillator.connect(gain).connect(audio.destination)
  oscillator.start(at)
  oscillator.stop(end + 0.02)
}

/** A breath of filtered noise whose band sweeps up: the swish of something sliding away. */
function noise(audio: AudioContext, start: number, volume: number, pitch: number) {
  const length = 0.16
  const buffer = new AudioBuffer({ length: Math.ceil(audio.sampleRate * length), sampleRate: audio.sampleRate })
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  const source = new AudioBufferSourceNode(audio, { buffer })
  const band = new BiquadFilterNode(audio, { type: 'bandpass', frequency: 900 * pitch, Q: 0.8 })
  band.frequency.exponentialRampToValueAtTime(3200 * pitch, start + length)
  source.connect(band).connect(envelope(audio, start, start + length, volume * 0.5)).connect(audio.destination)
  source.start(start)
}

/** A fast attack and an exponential release, so no cue clicks at its edges. */
function envelope(audio: AudioContext, at: number, end: number, level: number) {
  const gain = new GainNode(audio, { gain: 0.0001 })
  gain.gain.exponentialRampToValueAtTime(Math.max(level, 0.0002), at + 0.005)
  gain.gain.exponentialRampToValueAtTime(0.0001, end)
  return gain
}

/* ---------------------------------------------------------------- haptics */

const patterns: Record<Cue, () => number[]> = {
  tick: () => [duration('--haptic-tap', 8)],
  pop: () => [duration('--haptic-tap', 8)],
  swish: () => [],
  success: () => [duration('--haptic-confirm', 16)],
  error: () => {
    const length = duration('--haptic-warning', 24)
    return [length, length, length]
  },
}

let switchLabel: HTMLLabelElement | undefined

function vibrate(cue: Cue) {
  const pattern = patterns[cue]()
  if (!pattern.length) return
  if (typeof navigator.vibrate === 'function') {
    navigator.vibrate(pattern)
    return
  }
  // WebKit has no vibrate(); toggling a switch inside a gesture plays the system tick there.
  if (!navigator.userActivation?.isActive || !('switch' in HTMLInputElement.prototype)) return
  if (!switchLabel?.isConnected) {
    const input = document.createElement('input')
    input.type = 'checkbox'
    input.setAttribute('switch', '')
    input.tabIndex = -1
    switchLabel = document.createElement('label')
    switchLabel.hidden = true
    switchLabel.setAttribute('aria-hidden', 'true')
    switchLabel.append(input)
    document.body.append(switchLabel)
  }
  switchLabel.click()
}
