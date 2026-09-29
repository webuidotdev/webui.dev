/**
 * Overlay and focus controllers: presence, dismissal, anchoring, adaptive presentation, roving focus,
 * typeahead, listbox state, live announcements, shortcuts and long-press.
 *
 * Controllers are plain functions for `<script setup>`. They take explicit elements (or refs, or
 * getters), use Vue reactivity and clean up with the calling scope.
 */
export { usePresence, type PresenceOptions, type PresenceState } from './presence'
export { useDismiss, type DismissOptions } from './dismiss'
export {
  addLayer,
  isInsideLayer,
  openLayers,
  topLayer,
  type DismissLayer,
  type DismissReason,
} from './layers'
export { useAnchor, type AnchorAlign, type AnchorOptions, type AnchorSide } from './anchor'
export { useAdaptive } from './adaptive'
export { useRovingFocus, type RovingFocusOptions, type RovingOrientation } from './roving-focus'
export { useTypeahead, type TypeaheadOptions } from './typeahead'
export { matchScore, normalizeQuery, useListbox, type ListboxFilter, type ListboxOptions } from './listbox'
export { useLiveRegion, type Politeness } from './live-region'
export {
  formatShortcut,
  isApplePlatform,
  isEditableTarget,
  matchesShortcut,
  parseShortcut,
  parseShortcuts,
  useHotkeys,
  type HotkeyMap,
  type HotkeysOptions,
  type KeyShortcut,
  type ShortcutPlatform,
} from './hotkeys'
export { useLongPress, type LongPressOptions } from './long-press'
