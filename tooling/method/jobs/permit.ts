import { element, pattern, planned, platform } from '../refs.ts'
import type { Job } from '../types.ts'

export const permit = {
  id: 'permit',
  question: 'May I? Are you sure? Who are you?',
  dimensions: [
    {
      id: 'stakes',
      question: 'What is at stake?',
      values: [
        { id: 'reversible', label: 'Nothing that can’t be undone' },
        { id: 'unsaved', label: 'Unsaved work' },
        { id: 'irreversible', label: 'Something that can’t be undone' },
        { id: 'privacy', label: 'Personal data or a device' },
        { id: 'money', label: 'Money' },
      ],
    },
    { id: 'gate', question: 'What kind of gate is it?', values: [{ id: 'intent', label: 'Confirming intent' }, { id: 'permission', label: 'A browser permission' }, { id: 'auth', label: 'Signing in' }, { id: 'law', label: 'Legal consent' }] },
  ],
  rules: [
    {
      id: 'permit.permission',
      when: { gate: 'permission' },
      choose: [platform('user-activation')],
      because: 'Ask for a permission at the moment the feature is used, from the feature’s own button, and keep a fallback when it is denied.',
    },
    {
      id: 'permit.auth',
      when: { gate: 'auth' },
      choose: [planned('passkey-sign-in')],
      because: 'Signing in offers passkeys first through the browser’s own autofill, with a password and a one-time code as fallbacks.',
    },
    {
      id: 'permit.law',
      when: { gate: 'law' },
      choose: [planned('consent')],
      because: 'Consent is asked once, with refusing as easy as accepting, and can be changed later.',
    },
    {
      id: 'permit.money',
      when: { stakes: 'money' },
      choose: [planned('payment-checkout')],
      because: 'Paying uses the browser’s payment sheet where there is one, then shows a summary before the final step.',
    },
    {
      id: 'permit.unsaved',
      when: { stakes: 'unsaved' },
      choose: [planned('unsaved-changes-guard')],
      because: 'Unsaved work is autosaved where possible and guarded on leave where not; iOS never fires `beforeunload`.',
    },
    {
      id: 'permit.reversible',
      when: { stakes: 'reversible' },
      choose: [element('toast-region')],
      because: 'If it can be undone, do it and offer Undo; no question is needed.',
      avoid: [{ entity: pattern('alert-dialog'), because: 'A confirm dialog for a reversible action costs everyone a step to protect a few; Undo protects everyone.' }],
    },
    {
      id: 'permit.irreversible-touch',
      when: { stakes: 'irreversible', input: 'coarse' },
      choose: [planned('hold-to-confirm')],
      because: 'On touch, holding the button while a ring fills confirms on purpose without a dialog.',
    },
    {
      id: 'permit.irreversible',
      when: { stakes: 'irreversible' },
      choose: [pattern('alert-dialog'), planned('confirm-dialog')],
      surface: 'modal',
      because: 'Something that can’t be undone asks once, names the consequence, and makes the safe choice the default.',
    },
  ],
} as const satisfies Job
