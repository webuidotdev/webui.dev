// The schema is the single source of truth: accessors, observed attributes, commands, states,
// the Custom Elements Manifest, the types and the docs API tables come from it
// (docs/contracts/element-api.md §3). Only `defineElement` is imported from @ui/core: the
// manifest generator loads this file in Node without the element runtime.
import { defineElement, type PropType } from '@ui/core'
import mechanics from './mechanics.css?inline'

export const ComboBox = defineElement({
  tag: 'combo-box',
  description:
    'Turns a native <input> and a list of options into an APG combobox: filtering with keywords and ranking, async search, a popup anchored to the field or an always-visible list for command palettes, and a form value.',
  status: 'experimental',
  props: {
    value: {
      type: String,
      default: '',
      description:
        'The committed value: the chosen option’s data-value (or its label), or the typed text with free. The attribute is the default value, restored on form reset.',
    },
    filter: {
      type: String as PropType<'contains' | 'startswith' | 'fuzzy' | 'none'>,
      default: 'contains',
      description:
        'How typing narrows the options: contains, startswith, fuzzy (characters in order), or none when you filter them yourself (a server).',
    },
    inline: {
      type: Boolean,
      default: false,
      description: 'Keep the list always visible, below the field, instead of a popup. For command palettes.',
    },
    strict: {
      type: Boolean,
      default: true,
      description:
        'The value must be one of the options: text that matches none is reverted when the field commits. strict="false" is the same as free.',
    },
    free: {
      type: Boolean,
      default: false,
      description: 'Accept any text as the value; the options are suggestions.',
    },
    required: {
      type: Boolean,
      default: false,
      description: 'The form can’t be submitted while the value is empty.',
    },
    loading: {
      type: Boolean,
      default: false,
      description:
        'Results are on their way: sets :state(loading) and aria-busy on the list, shows [data-part=loading] and holds back the empty message.',
    },
    placement: {
      type: String,
      default: 'block-end span-inline-end',
      description: 'Where the popup opens around the field, as position-area keywords. It flips when there is no room.',
    },
    debounce: {
      type: Number,
      default: 150,
      description: 'Milliseconds of quiet typing before the search event fires.',
    },
    open: {
      type: Boolean,
      default: false,
      description:
        'Whether the popup is showing. It shows only while it has something to show: options, or an empty or loading message inside it.',
    },
  },
  events: {
    search: {
      detail: '{ query: string, signal: AbortSignal }',
      description:
        'The typed query changed and typing paused (debounce). Load results for it, replace the options, and pass signal to fetch(): the next search aborts it.',
    },
    select: {
      detail: '{ option: Element, value: string }',
      cancelable: true,
      description:
        'An option was chosen (Enter, a click, Tab after arrowing to it). Cancel it to keep the field and the value as they are, for example to run a command.',
    },
    change: {
      description: 'Native Event. The committed value changed: after a choice, or when free text or a cleared field commits.',
    },
  },
  commands: {
    '--open': 'Opens the popup, with the chosen option highlighted.',
    '--close': 'Closes the popup.',
    '--clear': 'Closes the popup and clears the text and the value; from a button inside the element, focus goes back to the field.',
  },
  states: {
    open: 'The popup is showing (always on for `inline` lists).',
    loading: 'Results are on the way (`loading`, or a `search` handler still running).',
    empty: 'No option matches the text.',
    inline: 'The list sits in flow and stays visible (`inline`, for command palettes).',
    'has-value': 'The field has a committed value.',
    instant: 'This open or close must not animate: keyboard-initiated, or open at load.',
    fallback: 'No anchor positioning: the popup stays in flow below the field.',
    'side-*': 'The side of the field the popup ended up on, after flips: `side-top`, `side-bottom`.',
    'anchor-*': 'Internal: keys the document rule that places the popup.',
  },
  parts: [],
  slots: [],
  timelines: [],
  cssVars: ['--list-height', '--transform-origin', '--anchor-width', '--available-height'],
  mechanics,
  template: ({ slot }) => [slot()],
  role: undefined,
  formAssociated: true,
  // Form-associated: the value must reach the form as soon as the element connects.
  activate: 'connect',
  component: () => import('./ComboBox.ce.vue'),
  platform: [
    'popover',
    'anchor-positioning',
    'form-associated-custom-elements',
    'invoker-commands',
    'state',
    'starting-style',
    'transition-behavior',
    'overlay',
    'closewatcher',
    'aria-attribute-reflection',
    'datalist',
  ],
  anatomy: [
    {
      part: 'input',
      selector: ':scope input:not([type="hidden"])',
      required: true,
      multiple: false,
      description: 'The native text field. It gets role="combobox" and keeps focus; label it with <label for>.',
    },
    {
      part: 'listbox',
      selector: ':scope [data-part~="listbox"]',
      multiple: false,
      description: 'The list: [role=option] children, optionally in [role=group]s. It becomes the popup unless a popup part wraps it. Leave it out to use a <datalist>.',
    },
    {
      part: 'popup',
      selector: ':scope [data-part~="popup"]',
      multiple: false,
      description: 'Optional. A surface around the listbox, for a header, a footer or messages next to the options.',
    },
    {
      part: 'field',
      selector: ':scope [data-part~="field"]',
      multiple: false,
      description: 'Optional. A box around the input (icons, a clear button) that the popup anchors to and matches in width.',
    },
    {
      part: 'trigger',
      selector: ':scope [data-part~="trigger"]',
      multiple: false,
      description: 'Optional. A button that toggles the popup without taking focus from the input.',
    },
    {
      part: 'empty',
      selector: ':scope [data-part~="empty"]',
      multiple: false,
      description: 'Shown when a query matches nothing, and announced.',
    },
    {
      part: 'loading',
      selector: ':scope [data-part~="loading"]',
      multiple: false,
      description: 'Optional. Shown while loading is set.',
    },
  ],
})
