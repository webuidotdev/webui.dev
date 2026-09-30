// The schema is the single source of truth: prototype accessors, observed attributes, states,
// the Custom Elements Manifest, the types and the docs API tables come from it
// (docs/contracts/element-api.md §3). Only `defineElement` comes from @ui/core here: the manifest
// generator loads this file in Node without the element runtime.
import { defineElement, type PropType } from '@ui/core'
import mechanics from './mechanics.css?inline'

// The floating card gets `tabindex="0"` (no grabber), and document rules such as the base's
// `[tabindex] { touch-action: manipulation }` beat the shadow root's :host rules. This one sits in
// the document's mechanics layer, above the design system's, so a touch drags the card instead of
// panning the page (which cancels the pointer before the drag locks).
const documentMechanics = 'mini-player:state(floating) { touch-action: none; }'

/** Where the content is: in the page, in a floating card, or in a picture-in-picture window. */
export type MiniPlayerMode = 'inline' | 'floating' | 'window'

/** The floating card's corner, `<block>-<inline>`: `end-end` is the bottom right in a left-to-right page. */
export type MiniPlayerCorner = 'start-start' | 'start-end' | 'end-start' | 'end-end'

/** `detail` of `popchange`. */
export interface PopChangeDetail {
  mode: MiniPlayerMode
}

/** `detail` of `cornerchange`. */
export interface CornerChangeDetail {
  corner: MiniPlayerCorner
}

export interface PopOutOptions {
  /** `window` (the default) tries a picture-in-picture window first; `floating` goes straight to the card. */
  mode?: 'window' | 'floating'
  /**
   * Morph between the page and the corner with a view transition. By default only changes a person
   * started (a click, a tap) morph; pass `false` for changes they didn't, such as floating on scroll.
   */
  morph?: boolean
}

export interface PopInOptions {
  /** Morph back into the page with a view transition; see `PopOutOptions.morph`. */
  morph?: boolean
}

const Definition = defineElement({
  tag: 'mini-player',
  description:
    'Pops its content out into an always-on-top picture-in-picture window, or into a floating card you can throw between the corners where that window is unavailable.',
  status: 'experimental',
  props: {
    width: {
      type: Number,
      default: 0,
      description:
        'Width in CSS pixels of the window, and of the floating card. `0` uses the current width for the window and the skin’s width for the card.',
    },
    height: {
      type: Number,
      default: 0,
      description: 'Height in CSS pixels of the window, and of the floating card. `0` keeps the content’s proportions.',
    },
    corner: {
      type: String as PropType<MiniPlayerCorner>,
      default: 'end-end',
      reflect: true,
      description:
        'The floating card’s corner as `<block>-<inline>`: `start-start`, `start-end`, `end-start` or `end-end`. It follows the writing direction and changes when you drag the card.',
    },
    prefer: {
      type: String as PropType<'window' | 'floating'>,
      default: 'window',
      description: '`window` opens a picture-in-picture window where the browser can; `floating` always uses the in-page card.',
    },
    label: {
      type: String,
      default: 'Mini player',
      description: 'The accessible name of the floating card, used when the element has no `aria-label`.',
    },
  },
  events: {
    popchange: {
      detail: "{ mode: 'inline' | 'floating' | 'window' }",
      cancelable: false,
      description: 'The content moved: into a window, into the floating card, or back into the page (also when the window is closed). Fires once per change.',
    },
    cornerchange: {
      detail: "{ corner: 'start-start' | 'start-end' | 'end-start' | 'end-end' }",
      cancelable: false,
      description: 'The floating card settled in another corner after a drag, an arrow key or `--corner`.',
    },
  },
  methods: {
    popOut: {
      params: "(options?: { mode?: 'window' | 'floating', morph?: boolean })",
      returns: "Promise<'inline' | 'floating' | 'window'>",
      description:
        'Pops the content out and resolves with the mode it got. A window needs a user gesture; without one, or where windows are unavailable, the floating card opens. `morph: false` skips the morph (it defaults to whether a person started the change). Calls made while a change runs wait for it.',
    },
    popIn: {
      params: '(options?: { morph?: boolean })',
      returns: 'Promise<void>',
      description: 'Brings the content back into the page and closes the window. Resolves once it is back. A pop-out still under way is called off.',
    },
    toggle: {
      returns: "Promise<'inline' | 'floating' | 'window'>",
      description: 'Pops the content out when it is in the page or on its way back, otherwise brings it back.',
    },
  },
  commands: ['--pop-out', '--pop-in', '--toggle', '--corner'],
  states: ['inline', 'floating', 'window', 'dragging', 'instant', 'starting', 'ending', 'corner-*'],
  parts: [],
  slots: ['placeholder'],
  timelines: [],
  cssVars: ['--player-width', '--player-height'],
  mechanics,
  documentMechanics,
  template: ({ slot }) => [slot(), slot('placeholder')],
  // Mounts on the first hover or focus of an invoker (or the player), so the first click already has it.
  activate: 'interest',
  component: () => import('./MiniPlayer.ce.vue'),
  platform: [
    'document-picture-in-picture',
    'popover',
    'invoker-commands',
    'view-transitions',
    'web-animations',
    'state',
  ],
  anatomy: [
    {
      part: 'content',
      selector: ':scope > :not([slot], [data-part])',
      required: true,
      description: 'Your content: a video, a timer, a chat. It moves into the window and back, and floats with the card.',
    },
    {
      part: 'handle',
      selector: ':scope [data-part="handle"]',
      multiple: false,
      description:
        'Optional. Where the floating card is dragged from; without it, anywhere but a control. A `<button>` handle is a grabber: it moves the card to the next corner and is hidden unless the card floats. A grabber without a name gets "Move to the next corner".',
    },
    {
      part: 'placeholder',
      selector: ':scope > [slot="placeholder"]',
      multiple: false,
      description: 'Optional. Shown in the page while the content is in the window, for example with a button that brings it back.',
    },
  ],
})

/** The methods the component exposes, typed. */
interface Methods {
  popOut(options?: PopOutOptions): Promise<MiniPlayerMode>
  popIn(options?: PopInOptions): Promise<void>
  toggle(): Promise<MiniPlayerMode>
}

// explicit: the base type gains the exposed methods with their precise signatures
const Base = Definition as unknown as Omit<typeof Definition, 'prototype'> &
  (new () => Omit<InstanceType<typeof Definition>, keyof Methods> & Methods)

export class MiniPlayer extends Base {
  /** Where the content is right now. Read-only; change it with `popOut()`, `popIn()` or the commands. */
  get mode(): MiniPlayerMode {
    if (this.matches(':state(window)')) return 'window'
    return this.matches(':state(floating)') ? 'floating' : 'inline'
  }
}
