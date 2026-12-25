import { first, shared } from '../build/polyfill.ts'

type Tone = [from: number, to: number, ms: number]

/** Short tones, synthesized, so there are no files to load. Change them or add yours. */
export const tones = shared('tones', (): Record<string, Tone> => ({
  press: [1400, 1400, 20],
  on: [660, 990, 70],
  off: [520, 330, 70],
  error: [220, 170, 140],
}))

let context: AudioContext | undefined

/**
 * Plays a tone at the volume of the element's `--sound`, from 0 to 1. The default is 0, so a page is
 * silent until its CSS says otherwise. `--haptics: 1` adds a short vibration to touches.
 */
export function play(name: string, element: Element = document.documentElement) {
  const style = getComputedStyle(element)
  const volume = Number(style.getPropertyValue('--sound'))
  if (Number(style.getPropertyValue('--haptics'))) navigator.vibrate?.(8)
  const tone = tones[name]
  if (!volume || !tone || !navigator.userActivation?.isActive) return

  context ??= new AudioContext({ latencyHint: 'interactive' })
  const [from, to, ms] = tone
  const start = context.currentTime
  const end = start + ms / 1000
  const wave = new OscillatorNode(context, { frequency: from })
  const gain = new GainNode(context, { gain: 0 })
  wave.frequency.exponentialRampToValueAtTime(to, end)
  gain.gain.linearRampToValueAtTime(volume, start + 0.005)
  gain.gain.exponentialRampToValueAtTime(0.0001, end)
  wave.connect(gain).connect(context.destination)
  wave.start(start)
  wave.stop(end)
}

// Only what a person does makes a sound, never a script or an agent.
const mine = first('feedback/sound')
const listen = (type: string, run: (target: HTMLInputElement) => void) => {
  if (mine) document.addEventListener(type, (event) => event.isTrusted && run(event.target as HTMLInputElement), true)
}

listen('click', (target) => {
  const button = target.closest('button, a, summary')
  if (button) play('press', button)
})
listen('change', (target) => {
  if (target.matches('[type="checkbox"], [type="radio"]')) play(target.checked ? 'on' : 'off', target)
})
listen('invalid', (target) => play('error', target))
