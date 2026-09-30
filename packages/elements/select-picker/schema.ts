// The schema is the single source of truth: accessors, observed attributes, commands, states,
// the Custom Elements Manifest, the types and the docs API tables come from it
// (docs/contracts/element-api.md §3). Only `defineElement` is imported from @ui/core: the
// manifest generator loads this file in Node without the element runtime.
import { defineElement } from '@ui/core'
import mechanics from './mechanics.css?inline'

export const SelectPicker = defineElement({
  tag: 'select-picker',
  description:
    'Makes a native <select> a customizable picker everywhere: the browser’s own where it supports appearance: base-select, an accessible fallback picker built from the same options elsewhere. The select stays the form control.',
  status: 'experimental',
  props: {
    nativeOnTouch: {
      type: Boolean,
      default: true,
      description:
        'Keep the operating system’s picker on touch screens (coarse pointers). native-on-touch="false" uses the customizable picker there too.',
    },
    loading: {
      type: Boolean,
      default: false,
      description: 'Options are loading: sets :state(loading) and aria-busy on the select until it turns off.',
    },
    placement: {
      type: String,
      default: 'block-end span-inline-end',
      description: 'Where the fallback picker opens, as position-area keywords. It flips when there is no room.',
    },
  },
  // Only the select's own input and change events: the element never dispatches or re-dispatches any.
  events: {},
  commands: {
    '--open': 'Opens the picker (the native one, or the fallback).',
    '--close': 'Closes the picker.',
    '--clear': 'Closes the picker and selects the option with an empty value (the placeholder), or nothing when there is none.',
  },
  states: {
    open: 'The picker is showing.',
    native: 'The browser draws the customizable select (`appearance: base-select`).',
    fallback: 'The element draws an accessible picker from the same options (engines without `base-select`).',
    loading: 'Options are on the way (`loading`).',
    empty: 'No option to choose from.',
    instant: 'This open or close must not animate: keyboard-initiated.',
    above: 'The picker flipped above the field, so the skin grows it from the field\'s top edge.',
  },
  // Fallback path only. State names combine with `option`: ::part(option selected).
  parts: [
    'trigger',
    'value',
    'picker-icon',
    'listbox',
    'option',
    'group',
    'group-label',
    'separator',
    'selected',
    'highlighted',
    'disabled',
  ],
  slots: [],
  timelines: [],
  cssVars: ['--transform-origin'],
  mechanics,
  // The fallback picker: an APG select-only combobox. Hidden by the mechanics unless
  // :state(fallback) is on; ids are scoped to this shadow root. `popovertarget` makes the
  // trigger the listbox's invoker, so pressing it never counts as a light dismiss; the element
  // cancels its native toggle and opens the listbox itself.
  template: ({ el, slot }) => [
    el(
      'button',
      {
        part: 'trigger',
        type: 'button',
        role: 'combobox',
        popovertarget: 'listbox',
        'aria-haspopup': 'listbox',
        'aria-expanded': 'false',
        'aria-controls': 'listbox',
      },
      el('span', { part: 'value', 'aria-hidden': 'true' }),
      el('span', { 'data-value-text': true }),
      el('span', { part: 'picker-icon', 'aria-hidden': 'true' }),
    ),
    el('div', { part: 'listbox', id: 'listbox', role: 'listbox', popover: 'auto', tabindex: '-1' }),
    slot(),
  ],
  activate: 'connect',
  component: () => import('./SelectPicker.ce.vue'),
  platform: ['customizable-select', 'popover', 'anchor-positioning', 'invoker-commands', 'state', 'open-pseudo', 'user-pseudos'],
  anatomy: [
    {
      part: 'select',
      selector: ':scope > select',
      required: true,
      multiple: false,
      description: 'The native select: its options, its value and the form data. Label it with <label for>.',
    },
    {
      part: 'button',
      selector: ':scope > select > button:first-child',
      description: 'The customizable select’s trigger, with <selectedcontent> inside. Added when missing.',
    },
  ],
})
