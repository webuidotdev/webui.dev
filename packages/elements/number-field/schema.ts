// <number-field>: a number typed in the reader's own notation, stepped with keys, buttons or a
// scrub, and submitted in canonical form.
import { defineElement } from '@ui/core'
import mechanics from './mechanics.css?inline'

export const NumberField = defineElement({
  tag: 'number-field',
  description: 'A spinbutton over a text input: parses and formats numbers for the page language, steps with keys, buttons and a scrub handle, and submits the canonical value.',
  status: 'experimental',
  formAssociated: true,
  props: {
    /** The value in canonical form (`1234.5`), or '' when empty. The `value` attribute is the default. */
    value: { type: String, default: '' },
    /** The name the value is submitted under. Put it here, not on the input, which shows the formatted text. */
    name: { type: String, default: '' },
    min: { type: Number, default: Number.NEGATIVE_INFINITY },
    max: { type: Number, default: Number.POSITIVE_INFINITY },
    /** The step of the arrows and buttons; values snap to it, counted from `min` (or 0). */
    step: { type: Number, default: 1 },
    /** Steps taken by Page Up, Page Down and Shift with the arrows. */
    largeStep: { type: Number, default: 10 },
    /** Intl.NumberFormat options as JSON, e.g. `{"style":"currency","currency":"EUR"}`. */
    format: { type: String, default: '' },
    required: { type: Boolean, default: false },
  },
  events: {},
  commands: {
    '--increment': 'Adds a step (`data-steps` on the invoker for several).',
    '--decrement': 'Subtracts a step (`data-steps` on the invoker for several).',
  },
  states: {
    'at-min': 'The value is at `min`: decrementing does nothing.',
    'at-max': 'The value is at `max`: incrementing does nothing.',
    scrubbing: 'A scrub drag is in progress.',
  },
  parts: [],
  slots: [],
  timelines: [],
  cssVars: [],
  mechanics,
  template: ({ slot }) => [slot()],
  activate: 'connect',
  component: () => import('./behavior'),
  platform: ['autonomous-custom-elements', 'form-associated-custom-elements', 'intl-number-format', 'state'],
  anatomy: [
    { part: 'input', selector: ':scope input', required: true, description: 'Where the number is typed; labelled by your <label for>. The element makes it a text spinbutton.' },
    { part: 'decrement', selector: ':scope [data-part="decrement"]', required: false, description: 'A button that subtracts a step; hold it to repeat.' },
    { part: 'increment', selector: ':scope [data-part="increment"]', required: false, description: 'A button that adds a step; hold it to repeat.' },
    { part: 'scrub', selector: ':scope [data-part="scrub"]', required: false, description: 'Drag it sideways to change the value, a step per few pixels.' },
  ],
})
