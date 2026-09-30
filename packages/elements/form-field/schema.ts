// The schema is the single source of truth: prototype accessors, observed attributes, states,
// the Custom Elements Manifest, the types and the docs API tables come from this object
// (docs/contracts/element-api.md §3). Import only `defineElement` (and types) from `@ui/core`:
// the manifest generator loads this file in Node without the element runtime.
//
// The builds ship this object, descriptions included, so they stay short: the docs page explains.
import { defineElement, type PropType } from '@ui/core'
import mechanics from './mechanics.css?inline'

const message = (flag: string) => ({ type: String, description: `Message for \`${flag}\`.` })

export const FormField = defineElement({
  tag: 'form-field',
  description: 'Wires a label, hints, an error and a counter to a native control, and shows messages after interaction.',
  status: 'experimental',
  props: {
    validateOn: {
      type: String as PropType<'blur' | 'input' | 'submit'>,
      default: 'blur',
      description: 'When a message first shows: `blur` (after an edit), `input` or `submit`.',
    },
    messageValueMissing: message('valueMissing'),
    messageTypeMismatch: message('typeMismatch'),
    messagePatternMismatch: message('patternMismatch'),
    messageTooShort: message('tooShort'),
    messageTooLong: message('tooLong'),
    messageRangeUnderflow: message('rangeUnderflow'),
    messageRangeOverflow: message('rangeOverflow'),
    messageStepMismatch: message('stepMismatch'),
    messageBadInput: message('badInput'),
    labelCounter: {
      type: String,
      default: '{count} of {max}',
      description: 'Counter text: `{count}`, `{max}`, `{remaining}` (ICU).',
    },
    labelRemaining: {
      type: String,
      default: '{remaining, plural, one {# character left} other {# characters left}}',
      description: 'Announced near and at `maxlength` (ICU).',
    },
  },
  events: {
    validate: {
      detail: '{ control: HTMLElement, validity: ValidityState | undefined, setMessage(message: string): void }',
      cancelable: true,
      description: 'Fires on every check. `setMessage()` sets an error that blocks the submit.',
    },
  },
  methods: {
    checkValidity: { returns: 'boolean', description: 'Checks again; updates a shown message.' },
    reportValidity: { returns: 'boolean', description: 'Checks and shows the message.' },
  },
  commands: [],
  // Host states, styled with `form-field:state(invalid)`. No attribute mirroring.
  states: {
    invalid: 'A message shows: the control is invalid and the person has used it (or tried to submit).',
    valid: 'Revealed and valid, like `:user-valid`.',
    touched: 'Focus has left the field at least once.',
    required: 'The control is required.',
    disabled: 'The control is disabled (its own attribute, or a disabled fieldset).',
    'near-limit': 'The text is close to `maxlength`.',
    'at-limit': 'The text reached `maxlength`.',
    ready: 'On from two frames after start: animate messages only in a ready field, so a message already on the page never animates in.',
  },
  parts: [],
  slots: [],
  timelines: [],
  cssVars: [],
  mechanics,
  template: ({ slot }) => [slot()],
  activate: 'connect',
  component: () => import('./FormField.ce.vue'),
  platform: ['autonomous-custom-elements', 'state', 'constraint-validation', 'user-pseudos', 'has', 'intl-plural-rules', 'starting-style'],
  anatomy: [
    { part: 'label', selector: ':scope label', description: 'Names the control.' },
    {
      part: 'control',
      selector: ':scope :is(input:not([type="hidden"]), select, textarea)',
      description: 'The first form control inside.',
    },
    { part: 'hint', selector: ':scope [data-part="hint"]', description: 'Any number.' },
    {
      part: 'error',
      selector: ':scope [data-part="error"]',
      required: true,
      multiple: false,
      description: 'Gets the message.',
    },
    { part: 'counter', selector: ':scope [data-part="counter"]', multiple: false, description: 'Needs `maxlength`.' },
  ],
})
