// <share-button>: a capability element. Its button opens the system share sheet with the page (or
// the URL, text and title you give it), and copies the link where the platform has no share sheet.
import { defineElement } from '@ui/core'
import mechanics from './mechanics.css?inline'

export const ShareButton = defineElement({
  tag: 'share-button',
  description: 'Opens the system share sheet from its button, falls back to copying the link, and announces the result.',
  status: 'experimental',
  props: {
    /** The URL to share, resolved against the page; the page's own URL by default. */
    url: { type: String, default: '' },
    /** Text that goes with the link. */
    text: { type: String, default: '' },
    /** The title of what is shared; the document's title by default. (`title` stays the tooltip.) */
    shareTitle: { type: String, default: '' },
    /** How long a copied or failed result shows, in milliseconds. */
    feedback: { type: Number, default: 2000 },
  },
  events: {
    shareresult: { detail: "{ outcome: 'shared' | 'copied' | 'canceled' | 'failed', url: string }", cancelable: false },
  },
  commands: { '--share': 'Shares, as a press on the button does.' },
  states: {
    copied: 'The share sheet was missing, so the link was copied (for `feedback` ms).',
    failed: 'Neither sharing nor copying worked (for `feedback` ms).',
    unsupported: 'The platform has no share sheet: a press copies the link.',
  },
  parts: [],
  slots: [],
  timelines: [],
  cssVars: [],
  mechanics,
  template: ({ slot }) => [slot()],
  // Connected, so the press that shares runs the handler inside its own user activation.
  activate: 'connect',
  component: () => import('./behavior'),
  platform: ['share', 'async-clipboard', 'autonomous-custom-elements', 'state'],
  anatomy: [
    { part: 'trigger', selector: ':scope > button', required: true, description: 'Shares. An icon-only button gets "Share" in the page\'s language.' },
    { part: 'status', selector: ':scope > [data-part="status"]', required: false, description: 'Shows "Link copied" when the link was copied instead. Hidden from screen readers, which hear the announcement.' },
  ],
})
