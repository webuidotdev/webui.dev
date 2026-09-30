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
  unrubberband,
  velocity,
  type DragAxis,
  type Point,
  type VelocitySample,
} from './gesture'
export {
  useSnapEngine,
  type ScrollSource,
  type SnapAxis,
  type SnapChangeInfo,
  type SnapEngineOptions,
  type SnapPendingInfo,
  type SnapToOptions,
} from './snap-engine'
export { usePointerDrag, type DragEndInfo, type DragInfo, type PointerDragOptions } from './pointer-drag'
export {
  physics,
  settleSpring,
  springCurve,
  SPRING_DEFAULT,
  SPRING_RELEASE,
  type Settle,
  type SettleOptions,
  type SpringConfig,
} from './springs'
export {
  createScrub,
  createTranslateTrack,
  type ReleaseOptions,
  type Scrub,
  type ScrubOptions,
  type TranslateTrack,
} from './scrub'
export { useScrollState, type ScrollDirection, type ScrollStateOptions } from './scroll-state'
export { useScrollScrub, type ScrollScrubOptions } from './scroll-scrub'
export { supportsScrollTimelines } from './scroll-support'
export { claimScrub, releaseScrub, scrubOwner } from './scroll-claims'
export { stopScroll } from './stop-scroll'
export {
  COVER_RANGE,
  RANGE_NAMES,
  bodyScrolls,
  closestFlat,
  describePort,
  documentScroller,
  flatParent,
  formatRange,
  measureView,
  parseRange,
  rangeBounds,
  rangeProgress,
  scrollOffset,
  scrollParent,
  viewProgress,
  type RangeName,
  type RangeOffset,
  type RangePoint,
  type ScrollPort,
  type ViewMeasure,
  type ViewRange,
} from './view-progress'
export { readKeyboardInset, useKeyboardInset } from './keyboard-inset'
export {
  useViewTransition,
  type MorphTarget,
  type TransitionOptions,
  type TransitionResult,
} from './view-transition'
export { prefersReducedMotion, useReducedMotion } from './reduced-motion'
export {
  moveNode,
  useSortable,
  type SortableAnnouncementContext,
  type SortableAnnouncements,
  type SortableDragState,
  type SortableOptions,
  type SortableReorder,
} from './sortable'
export { authored, fill, unfill } from './authored'
