// Gesture, scroll and motion controllers. Plain functions for `<script setup>`: they take
// explicit elements, refs and callbacks and clean up with the owning effect scope.

export {
  COMMIT_VELOCITY,
  DECELERATION,
  LOCK_THRESHOLD,
  RUBBERBAND,
  VELOCITY_WINDOW,
  VelocityTracker,
  directionLock,
  isFlick,
  nearest,
  project,
  resist,
  restingIndex,
  rubberband,
  shouldCommit,
  velocity,
  type DragAxis,
  type Point,
  type VelocitySample,
} from './gesture'
export { useSnapEngine, type SnapAxis, type SnapEngineOptions, type SnapToOptions } from './snap-engine'
export { usePointerDrag, type DragEndInfo, type DragInfo, type PointerDragOptions } from './pointer-drag'
export {
  SPRING_DEFAULT,
  SPRING_RELEASE,
  createScrub,
  type ReleaseOptions,
  type Scrub,
  type ScrubOptions,
  type SpringConfig,
} from './scrub'
export { useScrollState, type ScrollDirection, type ScrollStateOptions } from './scroll-state'
export { supportsScrollTimelines, useScrollScrub, type ScrollScrubOptions } from './scroll-scrub'
export { readKeyboardInset, useKeyboardInset } from './keyboard-inset'
export { useViewTransition, type MorphTarget, type TransitionOptions, type TransitionResult } from './view-transition'
export { prefersReducedMotion, useReducedMotion } from './reduced-motion'
export {
  moveNode,
  useSortable,
  type SortableAnnouncements,
  type SortableOptions,
  type SortableReorder,
} from './sortable'
