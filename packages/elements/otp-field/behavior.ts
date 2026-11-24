import { onScopeDispose, useElement, watch } from '@ui/core'
import type { OtpField } from './schema'

type OtpCredentials = CredentialsContainer & { get(options: CredentialRequestOptions & { otp: { transport: string[] } }): Promise<(Credential & { code?: string }) | null> }

/**
 * One native input carries the code, so autofill, paste, IME and assistive technology work as for
 * any field. The element keeps only the characters a code has, limits its length, reports when it
 * is complete, and fills it from an SMS where WebOTP exists.
 */
export default function behavior() {
  const { host, props, state, setVar, dispatch, on, warn } = useElement<typeof OtpField>()
  const input = () => host.querySelector<HTMLInputElement>(':scope > input')
  const numeric = () => props.characters !== 'alphanumeric'
  const length = () => Math.max(1, Math.floor(props.length) || 6)

  /** Only the characters a code has: digits, or letters and digits in upper case. */
  const clean = (text: string) =>
    (numeric() ? text.replace(/\D/g, '') : text.replace(/[^\p{L}\p{N}]/gu, '').toUpperCase()).slice(0, length())

  let reported = ''
  let sms: AbortController | undefined

  watch(
    () => [input(), length(), numeric()] as const,
    ([field, size, digits]) => {
      if (!field) return
      if (!field.hasAttribute('autocomplete')) field.setAttribute('autocomplete', 'one-time-code')
      field.inputMode = digits ? 'numeric' : 'text'
      field.maxLength = size
      field.pattern = digits ? `\\d{${size}}` : `[\\p{L}\\p{N}]{${size}}`
      field.spellcheck = false
      field.setAttribute('autocapitalize', digits ? 'off' : 'characters')
      if (!field.hasAttribute('enterkeyhint')) field.enterKeyHint = 'done'
      // Codes read left to right in every language.
      if (!field.hasAttribute('dir')) field.dir = 'ltr'
      if (!field.name) warn('the input has no name, so the form submits no code')
      setVar('--otp-length', String(size))
      sync(field)
    },
    { immediate: true },
  )

  function sync(field: HTMLInputElement) {
    const code = clean(field.value)
    if (code !== field.value) {
      const caret = field.selectionStart ?? code.length
      field.value = code
      field.setSelectionRange(Math.min(caret, code.length), Math.min(caret, code.length))
    }
    setVar('--otp-filled', String(code.length))
    const complete = code.length === length()
    state('complete', complete)
    if (!complete) reported = ''
    else if (code !== reported) {
      reported = code
      dispatch('complete', { detail: { code } })
      if (props.autosubmit) field.form?.requestSubmit()
    }
  }

  // Typing, pasting and autofill all arrive as input events; spaces and dashes in a pasted code go.
  on('input', (event) => {
    const field = input()
    if (event.target === field && field) {
      sms?.abort()
      sync(field)
    }
  })

  // WebOTP: the code from an SMS bound to this origin (Chrome on Android), until the person types.
  const credentials = navigator.credentials as OtpCredentials | undefined
  if (typeof window !== 'undefined' && 'OTPCredential' in window && credentials && !input()?.value) {
    sms = new AbortController()
    state('filling', true)
    credentials
      .get({ otp: { transport: ['sms'] }, signal: sms.signal })
      .then((credential) => {
        const field = input()
        if (!credential?.code || !field) return
        field.value = credential.code
        field.dispatchEvent(new Event('input', { bubbles: true }))
        field.dispatchEvent(new Event('change', { bubbles: true }))
      })
      .catch(() => {
        // Aborted, refused or no SMS: typing still works.
      })
      .finally(() => state('filling', false))
  }
  onScopeDispose(() => sms?.abort())
}
