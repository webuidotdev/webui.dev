import { attribute } from '../build/attribute.ts'
import { calm, hold } from '../build/gesture.ts'
import { first, shared } from '../build/polyfill.ts'

type Run = (target: HTMLElement, value: string, source: HTMLButtonElement | null) => unknown

/**
 * What a button can do to any element: `<button command="--copy" commandfor="id" value="…">`.
 * It is a plain Map, so `commands.set('--like', (target, value, button) => …)` adds yours.
 * The names follow the commands Open UI plans to add to HTML.
 */
export const commands = shared(
  'commands',
  () =>
    new Map<string, Run>([
      ['--copy', (target, value) => navigator.clipboard.writeText(value || text(target))],
      ['--share', share],
      ['--step-up', (target, value) => step(target as HTMLInputElement, Number(value) || 1)],
      ['--step-down', (target, value) => step(target as HTMLInputElement, -(Number(value) || 1))],
      ['--clear', (target) => write(target as HTMLInputElement, '')],
      ['--toggle-password', (target, _value, button) => reveal(target as HTMLInputElement, button)],
      ['--show-picker', (target) => (target as HTMLInputElement).showPicker()],
      [
        '--toggle-fullscreen',
        (target) => (document.fullscreenElement ? document.exitFullscreen() : target.requestFullscreen()),
      ],
      [
        '--play-pause',
        (target) =>
          (target as HTMLMediaElement).paused
            ? (target as HTMLMediaElement).play()
            : (target as HTMLMediaElement).pause(),
      ],
      [
        '--scroll-into-view',
        (target) =>
          target.scrollIntoView({ block: 'nearest', inline: 'start', behavior: calm() ? 'instant' : 'smooth' }),
      ],
      ['--next', (target) => page(target, 1)],
      ['--previous', (target) => page(target, -1)],
    ]),
)

const text = (target: HTMLElement) => (target instanceof HTMLInputElement ? target.value : target.innerText.trim())

async function share(target: HTMLElement, value: string) {
  const content = value || text(target)
  const data = URL.canParse(content) ? { url: content } : { text: content }
  if (!navigator.canShare?.(data)) return navigator.clipboard.writeText(content)
  await navigator.share(data).catch((error: DOMException) => {
    if (error.name !== 'AbortError') throw error
  })
}

function write(input: HTMLInputElement, value: string) {
  if (value === input.value) return
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
}

const shown = new WeakMap<HTMLInputElement, AbortController>()

/** Shows a password as text until the next press, or until the form is sent. */
function reveal(input: HTMLInputElement, button: HTMLButtonElement | null) {
  shown.get(input)?.abort()
  const { type, selectionStart, selectionEnd } = input
  // Firefox says '' for the property.
  const autocomplete = input.getAttribute('autocomplete') ?? ''
  const show = type === 'password'
  input.type = show ? 'text' : 'password'
  input.setSelectionRange(selectionStart, selectionEnd)
  if (button) button.ariaPressed = String(show)
  if (!show) return
  const { signal } = shown.set(input, new AbortController()).get(input)!
  // As a text it would go to a spelling service, and into the list of what was typed before.
  input.spellcheck = false
  input.autocapitalize = 'off'
  input.autocomplete = 'off'
  signal.addEventListener('abort', () => input.setAttribute('autocomplete', autocomplete))
  input.form?.addEventListener('submit', () => input.type === 'text' && reveal(input, button), { signal })
}

function step(input: HTMLInputElement, by: number) {
  const before = input.value
  if (by > 0) input.stepUp(by)
  else input.stepDown(-by)
  const after = input.value
  input.value = before
  write(input, after)
}

/** Moves a horizontal scroller by one screenful. Snapping puts it on an item. */
function page(target: HTMLElement, by: number) {
  const direction = target.matches(':dir(rtl)') ? -by : by
  target.scrollBy({ left: direction * target.clientWidth * 0.9, behavior: calm() ? 'instant' : 'smooth' })
}

// The event does not bubble, but it can be captured, so one listener serves the whole page.
async function answer(event: CommandEvent) {
  const run = commands.get(event.command)
  if (!run) return
  const button = event.source as HTMLButtonElement | null
  try {
    await run(event.target as HTMLElement, button?.value ?? '', button)
    flash(button, 'done')
  } catch {
    flash(button, 'failed')
  }
}
if (first('press/command')) document.addEventListener('command', answer, true)

// + and − go on while they are held, as on any stepper.
attribute('command', (button, command, signal) => {
  if (!command.startsWith('--step-')) return
  let timer: ReturnType<typeof setInterval>
  const stop = () => clearInterval(timer)
  const start = () => {
    button.click()
    timer = setInterval(() => (button.matches(':disabled') ? stop() : button.click()), 90)
  }
  hold(button, { wait: 400, start, end: stop, cancel: stop }, signal)
  signal.addEventListener('abort', stop)
})

/** For two seconds the button says how it went, for CSS and for a `part="done"` inside it. */
function flash(button: HTMLButtonElement | null, state: 'done' | 'failed') {
  if (!button) return
  button.setAttribute('command-state', state)
  const said = button.querySelector(`[part~="${state}"]`)?.textContent
  if (said) document.ariaNotify?.(said)
  setTimeout(() => button.removeAttribute('command-state'), 2000)
}

declare global {
  interface DocumentEventMap {
    command: CommandEvent
  }
  interface Document {
    ariaNotify?(text: string): void
  }
}
