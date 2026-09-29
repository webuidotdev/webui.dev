// What ships next (docs/plan.md §5). Planned entries disappear from the index pages as soon as
// their own page exists.

export interface PlannedElement {
  tag: string
  category: string
  release: string
  description: string
}

export const releases = [
  { id: '0.2', title: '0.2: elements preview' },
  { id: '0.3', title: '0.3' },
  { id: '0.4', title: '0.4' },
  { id: 'lab', title: 'Soon lab' },
]

export const plannedElements: PlannedElement[] = [
  { tag: 'sheet-view', category: 'Overlays', release: '0.2', description: 'Turns a native dialog or popover into a draggable sheet with detents: bottom sheets, drawers, detached and stacked sheets.' },
  { tag: 'pop-over', category: 'Overlays', release: '0.2', description: 'An anchored popover, opened by a click or on hover, that becomes a sheet on phones.' },
  { tag: 'hint-popover', category: 'Overlays', release: '0.2', description: 'Accessible tooltips on interest invokers, with delay groups and shortcut hints.' },
  { tag: 'select-picker', category: 'Forms', release: '0.2', description: 'The native customizable select in every browser, with a matching list where it is missing.' },
  { tag: 'form-field', category: 'Forms', release: '0.2', description: 'Connects a label, hint and error to a native control, and times validation well.' },
  { tag: 'scroll-carousel', category: 'Scroll', release: '0.2', description: 'A scroll-snap carousel with command buttons, markers and autoplay that pauses.' },
  { tag: 'scroll-area', category: 'Scroll', release: '0.2', description: 'Overflow, edge and scroll-direction states for any scroller, and stick-to-bottom for chat.' },
  { tag: 'dropdown-menu', category: 'Overlays', release: '0.3', description: 'An accessible menu with typeahead, submenus and checkable items.' },
  { tag: 'context-menu', category: 'Overlays', release: '0.3', description: 'Right-click and long-press menus, with a lifted preview on touch.' },
  { tag: 'toast-region', category: 'Feedback', release: '0.3', description: 'Stacked toasts that expand on hover, swipe away and stay usable over modals.' },
  { tag: 'combo-box', category: 'Forms', release: '0.3', description: 'Autocomplete, async search and command palettes on a native input.' },
  { tag: 'tab-group', category: 'Navigation', release: '0.3', description: 'Tabs with a sliding indicator and optional swipeable pages.' },
  { tag: 'scroll-scene', category: 'Scroll', release: '0.4', description: 'Your keyframes on scroll progress, natively where supported and scrubbed elsewhere.' },
  { tag: 'sortable-list', category: 'Collections', release: '0.4', description: 'Drag to reorder with pointer, touch or keyboard; the order submits with its form.' },
  { tag: 'swipe-actions', category: 'Gestures', release: '0.4', description: 'Row swipe actions with a full swipe to commit.' },
  { tag: 'view-stack', category: 'Lab', release: 'lab', description: 'A navigation stack: push, swipe back, and large titles that collapse.' },
  { tag: 'mini-player', category: 'Lab', release: 'lab', description: 'Picture-in-picture for any content, with an in-page floating fallback.' },
]

export interface PlannedPattern {
  name: string
  title: string
  description: string
}

export const plannedPatterns: PlannedPattern[] = [
  { name: 'sheet', title: 'Sheet', description: 'A bottom sheet with detents, a grabber and keyboard avoidance.' },
  { name: 'sheet-stack', title: 'Sheet stack', description: 'Sheets over sheets, with the page behind them indented.' },
  { name: 'morph-popover', title: 'Morph popover', description: 'A popover that grows out of its button: anchored on desktop, a sheet on phones.' },
  { name: 'tooltip', title: 'Tooltip', description: 'Tooltips with a delay group and shortcut hints.' },
  { name: 'minimizing-tab-bar', title: 'Minimizing tab bar', description: 'A glass tab bar that shrinks while you scroll.' },
  { name: 'lightbox', title: 'Lightbox', description: 'Photos that zoom out of their thumbnail; swipe between them, drag down to close.' },
  { name: 'command-palette', title: 'Command palette', description: 'Search and run commands from ⌘K, with groups and nested pages.' },
  { name: 'toast-stack', title: 'Toast stack', description: 'Stacked notifications with promise and undo toasts.' },
  { name: 'swipe-list', title: 'Swipe list', description: 'Rows with swipe actions and a full swipe to delete.' },
  { name: 'kanban', title: 'Kanban', description: 'Cards you drag between columns.' },
]
