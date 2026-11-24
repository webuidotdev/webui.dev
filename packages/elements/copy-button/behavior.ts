import { copy, textOf, type CopyOutcome } from '@ui/core/clipboard'
import { shallowRef, useElement, useLiveRegion, useStrings, watch } from '@ui/core'
import * as en from '@ui/core/strings/en/copy-button'
import type { CopyButton } from './schema'

/** Copies on a press of its button, announces the outcome and shows it for `feedback` ms. */
export default function behavior() {
  const { host, props, state, dispatch, on, onCommand, slotted, warn } = useElement<typeof CopyButton>()
  const t = useStrings({ copy: en.copy, copied: en.copied, copyFailed: en.copyFailed })
  const live = useLiveRegion()
  const children = slotted()

  const button = () => children.value.find((node): node is HTMLButtonElement => node instanceof HTMLButtonElement)
  const status = () => children.value.find((node): node is HTMLElement => node instanceof HTMLElement && node.dataset.part === 'status')

  // Clipboard API or the selection fallback (execCommand): one of them is almost always there.
  const supported = (typeof navigator !== 'undefined' && !!navigator.clipboard) || typeof document.execCommand === 'function'
  state('unsupported', !supported)

  // An icon-only button gets a name in the page's language (kept in step with it); the visible
  // status is not read twice.
  let named: HTMLButtonElement | undefined
  watch(
    () => [button(), status(), t('copy')] as const,
    ([trigger, bubble, name]) => {
      const unnamed = trigger && !trigger.textContent?.trim() && !trigger.hasAttribute('aria-labelledby') && (trigger === named || !trigger.hasAttribute('aria-label'))
      if (trigger && unnamed) {
        if (trigger !== named) warn(`the button has no accessible name; it was named "${name}". Say what it copies: aria-label="Copy the install command".`)
        trigger.setAttribute('aria-label', name)
        named = trigger
      }
      if (trigger && trigger.type === 'submit' && !trigger.hasAttribute('type')) trigger.type = 'button'
      bubble?.setAttribute('aria-hidden', 'true')
    },
    { immediate: true },
  )

  /** The result on show, or null: the bubble's words follow the language as its pack arrives. */
  const shown = shallowRef<CopyOutcome | null>(null)
  watch(
    () => [status(), shown.value && (shown.value === 'copied' ? t('copied') : t('copyFailed'))] as const,
    ([bubble, message]) => {
      if (bubble) bubble.textContent = message || ''
    },
    { immediate: true },
  )

  let timer = 0
  function report(outcome: CopyOutcome, text: string) {
    window.clearTimeout(timer)
    state('copied', outcome === 'copied')
    state('failed', outcome !== 'copied')
    shown.value = outcome
    void live.announce(outcome === 'copied' ? t('copied') : t('copyFailed'), outcome === 'copied' ? 'polite' : 'assertive')
    dispatch('copyresult', { detail: { text, outcome } })
    timer = window.setTimeout(() => {
      state('copied', false)
      state('failed', false)
      shown.value = null
    }, Math.max(props.feedback, 0))
  }

  async function run() {
    const target = props.for ? host.ownerDocument.getElementById(props.for) : null
    if (!props.value && props.for && !target) warn(`for="${props.for}" names no element in the document`)
    const source = props.value || target
    if (!source) return
    const text = typeof source === 'string' ? source : textOf(source)
    report(await copy(source), text)
  }

  // A press of the button: the clipboard needs this user activation.
  on('click', (event) => {
    if (event.target instanceof Element && event.target.closest('button') === button()) void run()
  })
  onCommand('--copy', () => void run())
}
