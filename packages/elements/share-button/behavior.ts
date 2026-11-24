import { copy } from '@ui/core/clipboard'
import { shallowRef, useElement, useLiveRegion, useStrings, watch } from '@ui/core'
import * as enCopy from '@ui/core/strings/en/copy-button'
import * as en from '@ui/core/strings/en/share-button'
import type { ShareButton } from './schema'

type Outcome = 'shared' | 'copied' | 'canceled' | 'failed'

/** Shares on a press of its button; copies the link where there is no share sheet. */
export default function behavior() {
  const { host, props, state, dispatch, on, onCommand, slotted, warn } = useElement<typeof ShareButton>()
  const t = useStrings({ share: en.share, linkCopied: en.linkCopied, copyFailed: enCopy.copyFailed })
  const live = useLiveRegion()
  const children = slotted()

  const button = () => children.value.find((node): node is HTMLButtonElement => node instanceof HTMLButtonElement)
  const status = () => children.value.find((node): node is HTMLElement => node instanceof HTMLElement && node.dataset.part === 'status')

  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'
  state('unsupported', !canShare)

  let named: HTMLButtonElement | undefined
  watch(
    () => [button(), status(), t('share')] as const,
    ([trigger, bubble, name]) => {
      const unnamed = trigger && !trigger.textContent?.trim() && !trigger.hasAttribute('aria-labelledby') && (trigger === named || !trigger.hasAttribute('aria-label'))
      if (trigger && unnamed) {
        if (trigger !== named) warn(`the button has no accessible name; it was named "${name}".`)
        trigger.setAttribute('aria-label', name)
        named = trigger
      }
      bubble?.setAttribute('aria-hidden', 'true')
    },
    { immediate: true },
  )

  /** The copied or failed result on show: its words follow the language as the pack arrives. */
  const shown = shallowRef<'copied' | 'failed' | null>(null)
  watch(
    () => [status(), shown.value && (shown.value === 'copied' ? t('linkCopied') : t('copyFailed'))] as const,
    ([bubble, message]) => {
      if (bubble) bubble.textContent = message || ''
    },
    { immediate: true },
  )

  let timer = 0
  function report(outcome: Outcome, url: string) {
    dispatch('shareresult', { detail: { outcome, url } })
    // The share sheet speaks for itself, and a canceled share needs no word.
    if (outcome === 'shared' || outcome === 'canceled') return
    window.clearTimeout(timer)
    state('copied', outcome === 'copied')
    state('failed', outcome === 'failed')
    shown.value = outcome
    void live.announce(outcome === 'copied' ? t('linkCopied') : t('copyFailed'), outcome === 'copied' ? 'polite' : 'assertive')
    timer = window.setTimeout(() => {
      state('copied', false)
      state('failed', false)
      shown.value = null
    }, Math.max(props.feedback, 0))
  }

  function payload(): ShareData {
    let url: string
    try {
      url = new URL(props.url || host.ownerDocument.location.href, host.ownerDocument.baseURI).href
    } catch {
      warn(`url="${props.url}" is not a URL; the page's URL is shared instead`)
      url = host.ownerDocument.location.href
    }
    return { url, title: props.shareTitle || host.ownerDocument.title || undefined, text: props.text || undefined }
  }

  async function run() {
    const data = payload()
    const url = data.url!
    if (canShare && (typeof navigator.canShare !== 'function' || navigator.canShare(data))) {
      try {
        await navigator.share(data)
        return report('shared', url)
      } catch (error) {
        // The person closed the sheet: nothing to report. Anything else falls back to the link.
        if ((error as DOMException | null)?.name === 'AbortError') return report('canceled', url)
      }
    }
    report((await copy(url)) === 'copied' ? 'copied' : 'failed', url)
  }

  on('click', (event) => {
    if (event.target instanceof Element && event.target.closest('button') === button()) void run()
  })
  onCommand('--share', () => void run())
}
