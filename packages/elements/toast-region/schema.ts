// The schema is the single source of truth: prototype accessors, observed attributes, commands,
// states, the Custom Elements Manifest, the types and the docs API tables come from this object
// (docs/contracts/element-api.md §3). Only `defineElement` is imported from `@ui/core`: the
// manifest generator loads this file in Node without the element runtime.
import { defineElement, type PropType } from '@ui/core'
import mechanics from './mechanics.css?inline'

/** Where the stack sits in the viewport. `start` and `end` follow the writing direction. */
export type ToastPosition = 'top-start' | 'top-center' | 'top-end' | 'bottom-start' | 'bottom-center' | 'bottom-end'

/** The kind of message: the skin draws an icon for each; `loading` is a promise that hasn't settled. */
export type ToastType = 'default' | 'success' | 'error' | 'info' | 'warning' | 'loading'

/** Why a toast closed (`toastclose`). */
export type ToastCloseReason = 'timeout' | 'swipe' | 'dismiss' | 'action'

/** A button in the toast. Clicking it runs `onClick`, then dismisses the toast unless the handler called `preventDefault()`. */
export interface ToastAction {
  label: string
  onClick?: (event: MouseEvent) => void
}

/** What a promise settled into: a title, or a full set of options (`type` defaults to success or error). */
export type ToastOutcome<T> = string | ToastOptions | ((value: T) => string | ToastOptions)

export interface ToastOptions {
  /** Your own id. Showing an id that is already on screen updates that toast instead. */
  id?: string
  title?: string
  description?: string
  /** Default `default`. Errors stay until dismissed. */
  type?: ToastType
  /** A button, such as Undo. Toasts with an action stay until dismissed. */
  action?: ToastAction
  /** Milliseconds on screen, at least 5000. `Infinity` keeps the toast until it is dismissed. Default: the region's `duration`. */
  duration?: number
  /** Announce with `role="alert"` (interrupting) instead of politely. Only for errors that need attention now. */
  urgent?: boolean
  /** Your own element to show instead of a clone of the template. It is moved into the region and removed when the toast closes. */
  element?: HTMLElement
  /** A promise: the toast shows `loading` until it settles, then `success` or `error`, in the same toast. */
  promise?: Promise<unknown>
  loading?: string
  success?: ToastOutcome<unknown>
  error?: ToastOutcome<unknown>
}

/** `detail` of `toastshow`. */
export interface ToastShowDetail {
  id: string
}

/** `detail` of `toastclose`. */
export interface ToastCloseDetail {
  id: string
  reason: ToastCloseReason
}

/** Shortest time a timed toast stays on screen: long enough to read (WCAG 2.2.1). */
export const MIN_DURATION = 5000

const Definition = defineElement({
  tag: 'toast-region',
  description:
    'A stack of toasts in the top layer: shown from script or from any button, announced to screen readers, paused while you read them, and dismissed with a swipe.',
  status: 'experimental',
  props: {
    position: {
      type: String as PropType<ToastPosition>,
      default: 'bottom-end',
      description:
        'Where the stack sits: `top-start`, `top-center`, `top-end`, `bottom-start`, `bottom-center` or `bottom-end`. Toasts enter from that edge and swipe away toward it.',
    },
    max: {
      type: Number,
      default: 3,
      description: 'How many toasts are visible at once. Older ones wait, paused, until a newer one closes.',
    },
    duration: {
      type: Number,
      default: MIN_DURATION,
      description:
        'Milliseconds a toast stays, at least 5000. Timers pause while the pointer or focus is on the stack, while the page is hidden and while another window is in front. Toasts with an action and errors stay until dismissed.',
    },
    label: {
      type: String,
      default: 'Notifications',
      description: 'The accessible name of the region. The hotkey is announced with it.',
    },
    hotkey: {
      type: String,
      default: 'Alt+T',
      description: 'Moves focus to the stack, in `aria-keyshortcuts` syntax. An empty value turns it off.',
    },
    expand: {
      type: Boolean,
      description: 'Keeps the stack expanded instead of expanding it on hover and focus.',
    },
  },
  events: {
    toastshow: {
      detail: '{ id: string }',
      cancelable: false,
      description: 'A toast appeared in the stack.',
    },
    toastclose: {
      detail: "{ id: string, reason: 'timeout' | 'swipe' | 'dismiss' | 'action' }",
      cancelable: false,
      description: 'A toast started to leave: its time ran out, it was swiped away, dismissed (a button, Escape, `dismiss()`), or its action ran.',
    },
  },
  methods: {
    show: {
      params: '(options: ToastOptions)',
      returns: 'string',
      description: 'Shows a toast and returns its id. With `promise`, the same toast goes from `loading` to `success` or `error`.',
    },
    dismiss: {
      params: '(id?: string)',
      returns: 'void',
      description: 'Dismisses one toast, or every toast (queued ones included) without an id.',
    },
    update: {
      params: '(id: string, options: ToastOptions)',
      returns: 'void',
      description: 'Changes a toast that is on screen or waiting, and restarts its timer.',
    },
  },
  commands: ['--toast', '--dismiss', '--expand'],
  // `expanded`: the stack is spread out (hover, focus, a tap, --expand or `expand`).
  // `swiping`: a toast follows the pointer. `paused`: timers are stopped. `empty`: no toast.
  // `instant`: the region moved (into a modal and back) and nothing should animate.
  // `side-*` and `align-*`: the position, as top|bottom and start|center|end.
  states: ['expanded', 'swiping', 'paused', 'empty', 'instant', 'side-*', 'align-*'],
  parts: [],
  slots: [],
  timelines: [],
  // On the region: the visible count, the front toast's height and the sum of all heights.
  // On each toast: its place from the front, the heights in front of it, and its own height.
  cssVars: ['--toast-count', '--front-height', '--stack-height', '--toast-index', '--toast-offset', '--toast-height'],
  mechanics,
  template: ({ slot }) => [slot()],
  role: 'region',
  // The stack does nothing until a toast is shown, a command arrives or the page is idle.
  activate: 'idle',
  component: () => import('./behavior'),
  platform: ['popover', 'invoker-commands', 'starting-style', 'move-before', 'state', 'web-animations', 'aria-attribute-reflection'],
  anatomy: [
    {
      part: 'template',
      selector: ':scope > template',
      multiple: false,
      description:
        'Optional. The markup of one toast. Fields are filled by `data-field` (`title`, `description`, `action`) with text only; a `command="--dismiss"` button closes its toast. Without it the region builds a default toast.',
    },
  ],
})

/** Custom element callbacks the runtime class implements; lib.dom doesn't declare them on HTMLElement. */
interface Lifecycle {
  connectedCallback(): void
}

/** The methods the component exposes, typed. */
interface Methods {
  show(options?: ToastOptions): string | Promise<string>
  dismiss(id?: string): void | Promise<void>
  update(id: string, options: ToastOptions): void | Promise<void>
}

// explicit: the base type gains the lifecycle callbacks and the exposed methods
const Base = Definition as unknown as Omit<typeof Definition, 'prototype'> &
  (new () => Omit<InstanceType<typeof Definition>, keyof Methods> & Lifecycle & Methods)

let toastCount = 0

/** A document-unique toast id, available before the behavior has loaded. */
export function nextToastId() {
  toastCount += 1
  return `toast-region-toast-${toastCount}`
}

export class ToastRegion extends Base {
  override connectedCallback() {
    super.connectedCallback()
    // A manual popover: no light dismiss, and toasts never close each other.
    if (this.getAttribute('popover') !== 'manual') this.setAttribute('popover', 'manual')
  }

  /**
   * Shows a toast and returns its id at once, also while the behavior is still loading (the call
   * is queued and replayed then).
   */
  override show(options: ToastOptions = {}): string {
    const id = options.id || nextToastId()
    const result = super.show({ ...options, id })
    if (result instanceof Promise) result.catch((error: unknown) => reportError(error))
    return id
  }
}
