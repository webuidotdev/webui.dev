/**
 * Overlay and focus controllers: presence, dismissal, anchoring, adaptive presentation, roving focus,
 * typeahead, listbox state, live announcements, shortcuts, long-press, input modality, invokers,
 * document-scoped rules, the popover host lifecycle and the shared menu behavior.
 *
 * Controllers are plain functions for `<script setup>`. They take explicit elements (or refs, or
 * getters), use Vue reactivity and clean up with the calling scope.
 */
export { usePresence, type PresenceOptions, type PresenceState } from './presence'
export { useDismiss, type DismissOptions } from './dismiss'
export {
  addLayer,
  isInsideLayer,
  nativeLayerAbove,
  openLayers,
  stackingOrder,
  topLayer,
  type DismissLayer,
  type DismissReason,
} from './layers'
export { mirror as mirrorPlacement, useAnchor, type AnchorAlign, type AnchorOptions, type AnchorSide } from './anchor'
export { useAdaptive } from './adaptive'
export { useRovingFocus, type RovingFocusOptions, type RovingOrientation } from './roving-focus'
export { useTypeahead, type TypeaheadOptions } from './typeahead'
export { matchScore, normalizeQuery, useListbox, type ListboxFilter, type ListboxOptions } from './listbox'
export { useLiveRegion, type LiveRegionOptions, type Politeness } from './live-region'
export { findMatches, useHighlight } from './highlight'
export { usePress, type PressDetail, type PressOptions, type PressSource } from './press'
export { useScrollLock } from './scroll-lock'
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
export {
  capturePress,
  createLongPress,
  useLongPress,
  type LongPress,
  type LongPressCoreOptions,
  type LongPressOptions,
} from './long-press'
export { keyboardInitiated, lastPointer, modality, trackModality, useModality, type Modality } from './modality'
export { firstInvoker, invokersOf, kindOf, watchInvokers, type InvokerKind } from './invokers'
export { setDocumentRule, type DocumentRuleOptions } from './document-rules'
export {
  setOpeningSource,
  usePopoverHost,
  type PopoverHostContext,
  type PopoverHostOptions,
  type PopoverToggle,
} from './popover-host'
export { intents, menus, openers, type MenuIntent } from './menu-registry'
export {
  applyIntent,
  closeMenu,
  focusItem,
  itemsOf,
  openMenu,
  ownerMenu,
  rootOf,
  submenuOf,
  useMenu,
  type MenuContext,
  type MenuOptions,
} from './menu'
