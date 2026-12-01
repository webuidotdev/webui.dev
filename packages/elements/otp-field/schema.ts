// <otp-field>: a one-time code typed, pasted or filled from an SMS into one native input, drawn
// as cells by the skin.
import { defineElement } from '@ui/core'
import mechanics from './mechanics.css?inline'

export const OtpField = defineElement({
  tag: 'otp-field',
  description: 'A one-time code in one native input: autofill, paste and SMS (WebOTP) fill it, it keeps only the characters a code has, and it reports when the code is complete.',
  status: 'experimental',
  props: {
    /** How many characters the code has. */
    length: { type: Number, default: 6 },
    /** `numeric` (digits only, the number pad) or `alphanumeric` (letters and digits, upper case). */
    characters: { type: String, default: 'numeric' },
    /** Submit the form as soon as the code is complete. */
    autosubmit: { type: Boolean, default: false },
  },
  events: {
    complete: { detail: '{ code: string }', cancelable: false },
  },
  commands: {},
  states: {
    complete: 'The code has all its characters.',
    filling: 'An SMS code is awaited through WebOTP.',
  },
  parts: [],
  slots: [],
  timelines: [],
  cssVars: ['--otp-length', '--otp-filled'],
  mechanics,
  template: ({ slot }) => [slot()],
  activate: 'connect',
  component: () => import('./behavior'),
  platform: ['autonomous-custom-elements', 'inputmode', 'web-otp', 'state'],
  anatomy: [
    { part: 'input', selector: ':scope > input', required: true, description: 'The one field; label it, and give it the name the form submits.' },
  ],
})
