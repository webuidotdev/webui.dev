// The schema is the single source of truth: prototype accessors, observed attributes,
// commands, states, the Custom Elements Manifest, the types and the docs API tables
// are all generated from this object (docs/contracts/element-api.md §3).
// Import only `defineElement` (and types) from `@ui/core` here: the manifest generator
// loads this file in Node without the element runtime.
import { defineElement, type PropType } from '@ui/core'
import mechanics from './mechanics.css?inline'

export const ScrollCarousel = defineElement({
  tag: 'scroll-carousel',
  description:
    'Turns a scroll-snap row of slides into a carousel: prev, next and marker buttons through invoker commands, the active slide, keyboard, mouse drag and autoplay with a pause button.',
  status: 'experimental',
  props: {
    index: {
      type: Number,
      default: 0,
      description: 'The active slide, from 0. Setting it scrolls to that slide, and scrolling updates it. The attribute sets the slide shown first.',
    },
    loop: {
      type: Boolean,
      default: false,
      description: 'Next on the last slide goes to the first, and previous on the first goes to the last. No slides are cloned.',
    },
    autoplay: {
      type: String,
      default: '',
      description:
        'Advances on its own at this interval, a CSS time such as "6s" (a bare number is milliseconds; an empty attribute means 6s). Pauses on hover, a hidden page or an off-screen carousel; keyboard focus inside stops it until the pause button starts it again, and it starts stopped under reduced motion.',
    },
    snapAlign: {
      type: String as PropType<'start' | 'center'>,
      default: 'start',
      reflect: true,
      description:
        'Where slides snap: "start" or "center". (Not `align`: Chromium and WebKit read an align attribute on any element as a hint that centers its text.)',
    },
    nativeControls: {
      type: Boolean,
      default: false,
      description: 'Lets the skin draw the controls with ::scroll-button() and ::scroll-marker where the browser supports them; the element then leaves invoker buttons alone.',
    },
    slideLabel: {
      type: String,
      attribute: 'label-slide',
      default: '',
      description: 'The label template for slides without a name, with {index} and {count}. Defaults to the page language ("{index} of {count}").',
    },
  },
  events: {
    slidechange: {
      detail: '{ index: number, previous: number }',
      cancelable: false,
      description: 'The carousel came to rest on another slide, whatever moved it. Never fires mid-scroll.',
    },
  },
  commands: ['--prev', '--next', '--go', '--toggle-autoplay'],
  states: ['at-start', 'at-end', 'overflow', 'controls', 'dragging', 'playing'],
  parts: [],
  slots: [],
  timelines: ['--carousel'],
  cssVars: [],
  mechanics,
  // Timeline names are tree-scoped: declared in the shadow :host rule, WebKit never resolves them
  // for light-DOM `animation-timeline`, so the name comes from the document scope instead.
  documentMechanics: 'scroll-carousel { scroll-timeline: --carousel x; }',
  template: ({ slot }) => [slot()],
  role: 'region',
  // Idle, not visible: a dormant carousel has no slide roles or labels and, with no focusable
  // content, no tab stop, so a carousel below the fold would be unlabeled for screen readers and
  // unreachable by Tab where scrollers aren't focusable (WebKit). Commands sent earlier are queued.
  activate: 'idle',
  component: () => import('./behavior'),
  platform: [
    'scroll-snap',
    'scrollend',
    'scroll-snap-events',
    'scroll-driven-animations',
    'invoker-commands',
    'scroll-buttons',
    'scroll-markers',
  ],
  anatomy: [
    {
      part: 'slide',
      selector: ':scope > :not(template, script, style)',
      required: true,
      description:
        'Every element child is a slide, with data-active while it is the active one. A plain container slide (div, section, a figure without a caption) also gets role group, a slide role description and an "n of N" label when it has no name; links, images and articles keep their own role.',
    },
  ],
})
