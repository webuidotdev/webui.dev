import type { DetailedHTMLProps, HTMLAttributes } from 'react'
import type { ZoomView } from '../pinch/zoom.ts'
import type { SwipeActions } from '../swipe/actions.ts'
import type { ToastRegion } from '../swipe/toast.ts'

/** An element with its events: `onzoomchange={…}` listens to `zoomchange`. */
type Tag<Element, Props = object, Type extends keyof HTMLElementEventMap = never> = DetailedHTMLProps<
  HTMLAttributes<Element>,
  Element
> &
  Props & { [type in Type as `on${type}`]?: (event: HTMLElementEventMap[type]) => void }

declare module 'react' {
  // What HTML has and React's types don't know yet, and what the library adds. With `data-` it needs
  // no type.
  interface HTMLAttributes<T> {
    focusgroup?: string
    interestfor?: string
    toolname?: string
    // `''` and not `boolean`: React drops `sortable={true}` on a native tag.
    sortable?: ''
    selectable?: ''
    tooldescription?: string
  }
  interface ButtonHTMLAttributes<T> {
    command?: string
    commandfor?: string
    confirm?: '' | 'hold' | 'twice'
  }
  interface FormHTMLAttributes<T> {
    async?: boolean
    optimistic?: 'remove'
    undo?: string
  }
  interface InputHTMLAttributes<T> {
    all?: string
    autosubmit?: ''
    search?: 'includes' | 'startswith'
  }
  namespace JSX {
    interface IntrinsicElements {
      'zoom-view': Tag<ZoomView, { zoom?: number; max?: number }, 'zoomchange'>
      'swipe-actions': Tag<SwipeActions>
      'toast-region': Tag<ToastRegion>
    }
  }
}
