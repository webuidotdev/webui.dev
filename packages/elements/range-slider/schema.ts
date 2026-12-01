// <range-slider>: one or more native range inputs on one track, for a single value or a range.
import { defineElement } from '@ui/core'
import mechanics from './mechanics.css?inline'

export const RangeSlider = defineElement({
  tag: 'range-slider',
  description: 'Native range inputs stacked on one track: a value or a range with thumbs that never cross, presses and drags anywhere on the track, vertical and right-to-left.',
  status: 'experimental',
  props: {
    min: { type: Number, default: 0 },
    max: { type: Number, default: 100 },
    step: { type: Number, default: 1 },
    /** The least distance between two thumbs, in value units. */
    gap: { type: Number, default: 0 },
    /** `horizontal` or `vertical` (minimum at the bottom). */
    orientation: { type: String, default: 'horizontal', reflect: true },
  },
  events: {},
  commands: {},
  states: {
    vertical: 'The slider runs bottom to top.',
    dragging: 'A pointer drag is moving a thumb.',
  },
  parts: [],
  slots: [],
  timelines: [],
  cssVars: ['--range-start', '--range-end'],
  mechanics,
  template: ({ slot }) => [slot()],
  activate: 'connect',
  component: () => import('./behavior'),
  platform: ['autonomous-custom-elements', 'input-range', 'state', 'writing-mode'],
  anatomy: [
    { part: 'thumb', selector: ':scope > input[type="range"]', required: true, description: 'One native range input per thumb: name and label each. They submit with the form as they are.' },
  ],
})
