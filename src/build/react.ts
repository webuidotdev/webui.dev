import type { DetailedHTMLProps, HTMLAttributes } from 'react'
import type { PinchZoom } from '../pinch/zoom.ts'
import type { SwipeActions } from '../swipe/actions.ts'
import type { SwipeSheet } from '../swipe/sheet.ts'
import type { SwipeTabs } from '../swipe/tabs.ts'
import type { SwipeToast } from '../swipe/toast.ts'

/** An element with its events: `ontabchange={…}` listens to `tabchange`. */
type Tag<Element, Props = object, Type extends keyof HTMLElementEventMap = never> = DetailedHTMLProps<
  HTMLAttributes<Element>,
  Element
> &
  Props & { [type in Type as `on${type}`]?: (event: HTMLElementEventMap[type]) => void }

declare module 'react' {
  // What HTML has and React's types don't know yet, and what the library adds. An attribute with a
  // hyphen, such as `drag-sort`, needs no type.
  interface HTMLAttributes<T> {
    focusgroup?: string
    interestfor?: string
    toolname?: string
    tooldescription?: string
  }
  interface ButtonHTMLAttributes<T> {
    command?: string
    commandfor?: string
  }
  interface FormHTMLAttributes<T> {
    async?: boolean
    optimistic?: 'remove'
    undo?: string
  }
  interface InputHTMLAttributes<T> {
    all?: string
    autosubmit?: string
    search?: 'includes' | 'startswith'
  }
  namespace JSX {
    interface IntrinsicElements {
      'pinch-zoom': Tag<PinchZoom, { zoom?: number; max?: number }, 'zoomchange'>
      'swipe-actions': Tag<SwipeActions>
      'swipe-sheet': Tag<SwipeSheet, object, 'detentchange'>
      'swipe-tabs': Tag<SwipeTabs, { selected?: number }, 'tabchange'>
      'swipe-toast': Tag<SwipeToast>
    }
  }
}
