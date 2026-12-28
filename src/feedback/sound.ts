import { first, shared } from '../build/polyfill.ts'

const player = () => shared('feedback/sound', () => import('./sound/player.ts'))

/**
 * Plays `--sound-<name>` of the element at the volume of its `--sound`, from 0 to 1. The default is 0,
 * so a page is silent until its CSS says otherwise.
 */
export const play = async (name: string, element: Element = document.documentElement) =>
  (await player()).play(name, element)

/** Gets the recordings ready before the press. A page without sound downloads nothing. */
async function prepare(element: Element | null | undefined) {
  if (!element) return
  const style = getComputedStyle(element)
  if (Number(style.getPropertyValue('--sound')) || Number(style.getPropertyValue('--haptics')))
    (await player()).prepare(style)
}

if (first('feedback/sound/prepare')) {
  const near = ({ target }: Event) => prepare((target as Element).closest?.('button, a, summary, select, label, input'))
  for (const type of ['pointerover', 'focusin']) document.addEventListener(type, near, { capture: true, passive: true })
  // A finger comes without a warning.
  if (document.readyState === 'complete') void prepare(document.body)
  else addEventListener('load', () => prepare(document.body))
}
