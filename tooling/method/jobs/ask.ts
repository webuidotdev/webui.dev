import { controller, css, element, pattern, planned, platform } from '../refs.ts'
import type { Job } from '../types.ts'

export const ask = {
  id: 'ask',
  question: 'What do you need from me?',
  dimensions: [
    {
      id: 'data',
      question: 'What kind of value is it?',
      values: [
        { id: 'text', label: 'Text' },
        { id: 'boolean', label: 'On or off' },
        { id: 'choice', label: 'A choice from a set' },
        { id: 'number', label: 'A number' },
        { id: 'date', label: 'A date or time' },
        { id: 'color', label: 'A color' },
        { id: 'file', label: 'A file' },
        { id: 'code', label: 'A one-time code' },
        { id: 'rich-text', label: 'Formatted text' },
      ],
    },
    { id: 'cardinality', question: 'How many values, out of how many?', values: [{ id: 'one-of-few', label: 'One of 2–5' }, { id: 'one-of-many', label: 'One of many' }, { id: 'many-of-few', label: 'Several of a few' }, { id: 'many-of-many', label: 'Several of many' }] },
    { id: 'set', question: 'Is the set of options known?', values: [{ id: 'known', label: 'Known and short' }, { id: 'searchable', label: 'Known but long: people search it' }, { id: 'free', label: 'Open: people can add their own' }] },
    { id: 'precision', question: 'How exact must a number be?', values: [{ id: 'coarse', label: 'Roughly (a level, a volume)' }, { id: 'exact', label: 'Exactly (a quantity, a price)' }] },
    { id: 'shape', question: 'How much is asked at once?', values: [{ id: 'field', label: 'One field' }, { id: 'form', label: 'A form' }, { id: 'flow', label: 'Several steps' }] },
    { id: 'commitment', question: 'When does the value take effect?', values: [{ id: 'instant', label: 'Immediately' }, { id: 'explicit', label: 'On submit' }, { id: 'draft', label: 'Saved as a draft' }] },
  ],
  rules: [
    {
      id: 'ask.code',
      when: { data: 'code' },
      choose: [element('otp-field')],
      because: 'One-time codes need `autocomplete="one-time-code"`, paste that spreads across boxes, and WebOTP where available.',
    },
    {
      id: 'ask.setting',
      when: { data: 'boolean', commitment: 'instant' },
      choose: [platform('switch-control'), css('switch'), pattern('settings-list')],
      because: 'A setting that applies immediately is a switch: its state is the value, with nothing to submit.',
    },
    {
      id: 'ask.boolean',
      when: { data: 'boolean' },
      choose: [platform('input-checkbox')],
      because: 'A yes/no answer that is submitted with a form is a checkbox.',
    },
    {
      id: 'ask.number-coarse',
      when: { data: 'number', precision: 'coarse' },
      choose: [element('range-slider')],
      because: 'An approximate value inside known bounds is quicker to drag than to type; two thumbs pick a range.',
    },
    {
      id: 'ask.number',
      when: { data: 'number' },
      choose: [element('number-field'), pattern('quantity-stepper')],
      because: 'An exact number needs typing, stepping and locale-aware parsing (`1.234,5` in German).',
    },
    {
      id: 'ask.date',
      when: { data: 'date' },
      choose: [planned('date-picker')],
      because: 'Dates need a calendar for browsing and a field for typing, both in the person’s locale and calendar.',
    },
    {
      id: 'ask.color',
      when: { data: 'color' },
      choose: [planned('color-field')],
      because: 'Colors need a wide-gamut picker that shows when a value is outside the screen’s gamut.',
    },
    {
      id: 'ask.file',
      when: { data: 'file' },
      choose: [planned('file-drop')],
      because: 'Files arrive by picker, drag and drop or paste; all three need one target with progress per file.',
    },
    {
      id: 'ask.rich-text',
      when: { data: 'rich-text' },
      choose: [planned('rich-text')],
      because: 'Formatted text needs an editing surface with a toolbar and sanitized paste.',
    },
    {
      id: 'ask.one-of-few',
      when: { data: 'choice', cardinality: 'one-of-few' },
      choose: [platform('input-radio'), css('segmented-control'), pattern('segmented-control')],
      because: 'With five options or fewer, show them all: radios in a form, a segmented control for a view setting.',
      avoid: [{ entity: element('select-picker'), because: 'Hiding two to five options behind a select costs a click and hides the choice.' }],
    },
    {
      id: 'ask.one-of-many-searchable',
      when: { data: 'choice', cardinality: 'one-of-many', set: ['searchable', 'free'] },
      choose: [element('combo-box'), pattern('autocomplete'), pattern('searchable-select'), controller('highlight'), pattern('async-search')],
      because: 'A long list people search is typed into, then picked from: a combobox.',
    },
    {
      id: 'ask.one-of-many',
      when: { data: 'choice', cardinality: 'one-of-many' },
      choose: [platform('select'), platform('customizable-select'), element('select-picker'), pattern('rich-select')],
      because: 'One of a known list is a select; customizable select styles its picker natively (rich options with icons and descriptions), and select-picker fills in where it is missing.',
    },
    {
      id: 'ask.many-of-few',
      when: { data: 'choice', cardinality: 'many-of-few' },
      choose: [platform('input-checkbox'), css('chips')],
      because: 'Several of a few options are checkboxes, or filter chips when they narrow a view.',
    },
    {
      id: 'ask.many-of-many',
      when: { data: 'choice', cardinality: 'many-of-many' },
      choose: [planned('tags-input')],
      because: 'Several values out of a long or open set are entered as tokens in one field.',
    },
    {
      id: 'ask.flow',
      when: { shape: 'flow' },
      choose: [css('steps'), planned('multi-step-form')],
      because: 'A long task split into steps needs per-step validation, a visible position, and a Back that keeps what was entered.',
    },
    {
      id: 'ask.form',
      when: { shape: 'form' },
      choose: [platform('form'), platform('constraint-validation'), element('form-field'), pattern('validated-form'), css('field')],
      because: 'A form is the native unit of asking: one submit, one place for errors, and validation the browser already knows.',
    },
    {
      id: 'ask.text',
      when: {},
      choose: [platform('input'), platform('textarea'), element('form-field')],
      because: 'Text is an input or a textarea; form-field wires its label, hint, error and counter.',
    },
  ],
} as const satisfies Job
