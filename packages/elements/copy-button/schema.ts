// <copy-button>: a capability element. Its button copies text to the clipboard inside the press,
// with a fallback, and reports the result where people can see and hear it.
import { defineElement } from '@ui/core'
import mechanics from './mechanics.css?inline'

export const CopyButton = defineElement({
  tag: 'copy-button',
  description: 'Copies the text of another element, or a value, from its button, falls back to selecting the text, and announces the result.',
  status: 'experimental',
  props: {
    /** The id of the element whose text is copied (a field copies its value). */
    for: { type: String, default: '' },
    /** Literal text to copy; wins over `for`. */
    value: { type: String, default: '' },
    /** How long the result shows, in milliseconds. */
    feedback: { type: Number, default: 2000 },
  },
  events: {
    copyresult: { detail: "{ text: string, outcome: 'copied' | 'selected' | 'failed' }", cancelable: false },
  },
  commands: { '--copy': 'Copies, as a press on the button does.' },
  states: {
    copied: 'The last copy reached the clipboard (for `feedback` ms).',
    failed: 'The last copy failed; the text may be left selected to copy by hand (for `feedback` ms).',
    unsupported: 'Neither the Clipboard API nor the selection fallback is available.',
  },
  parts: [],
  slots: [],
  timelines: [],
  cssVars: [],
  mechanics,
  template: ({ slot }) => [slot()],
  // Connected, so the press that copies runs the handler inside its own user activation (Safari).
  activate: 'connect',
  component: () => import('./behavior'),
  platform: ['async-clipboard', 'autonomous-custom-elements', 'state'],
  anatomy: [
    { part: 'trigger', selector: ':scope > button', required: true, description: 'Copies. Name it for what it copies when it shows only an icon.' },
    { part: 'status', selector: ':scope > [data-part="status"]', required: false, description: 'Shows "Copied" or the failure next to the button. Hidden from screen readers, which hear the announcement.' },
  ],
})
