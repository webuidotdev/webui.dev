import { controller, element, pattern, planned } from '../refs.ts'
import type { Job } from '../types.ts'

export const manipulate = {
  id: 'manipulate',
  question: 'Let me move it myself.',
  dimensions: [
    {
      id: 'operation',
      question: 'What do people do with their hands?',
      values: [
        { id: 'reorder', label: 'Put items in order' },
        { id: 'reveal-actions', label: 'Reveal actions on an item' },
        { id: 'adjust', label: 'Adjust a value' },
        { id: 'zoom', label: 'Zoom and pan' },
        { id: 'refresh', label: 'Pull to refresh' },
        { id: 'resize', label: 'Resize panes' },
        { id: 'select', label: 'Select by dragging across' },
        { id: 'scrub', label: 'Scrub through progress' },
      ],
    },
  ],
  rules: [
    {
      id: 'manipulate.reorder',
      when: { operation: 'reorder' },
      choose: [element('sortable-list'), pattern('sortable'), pattern('kanban'), controller('sortable')],
      because: 'Reordering is a drag with a handle, plus a keyboard path (Space to lift, arrows to move) and announcements.',
    },
    {
      id: 'manipulate.reveal-actions',
      when: { operation: 'reveal-actions' },
      choose: [element('swipe-actions'), controller('gesture'), controller('pointer-drag'), controller('springs')],
      because: 'Swiping a row reveals its actions; focus reveals them too, so the keyboard reaches the same buttons.',
    },
    {
      id: 'manipulate.adjust',
      when: { operation: 'adjust' },
      choose: [element('range-slider'), controller('scrub')],
      because: 'Dragging a thumb along a track adjusts a value; arrow keys step it and Page keys jump.',
    },
    {
      id: 'manipulate.scrub',
      when: { operation: 'scrub' },
      choose: [element('scroll-scene'), controller('view-progress'), controller('reduced-motion')],
      because: 'Scroll position can drive progress directly, on the compositor, through a named scroll timeline.',
    },
    {
      id: 'manipulate.zoom',
      when: { operation: 'zoom' },
      choose: [planned('zoom-pan')],
      because: 'Pinch, double-tap and wheel zoom an image or map around the pointer, with buttons as the keyboard path.',
    },
    {
      id: 'manipulate.refresh',
      when: { operation: 'refresh' },
      choose: [planned('pull-refresh')],
      because: 'Pulling past the top of a feed reloads it; a Refresh button does the same for everyone else.',
    },
    {
      id: 'manipulate.resize',
      when: { operation: 'resize' },
      choose: [planned('split-view')],
      because: 'Dragging the divider between panes resizes them; arrow keys move a focused divider.',
    },
    {
      id: 'manipulate.select',
      when: { operation: 'select' },
      choose: [planned('drag-to-select')],
      because: 'Dragging across items selects them all at once; Shift and checkboxes do the same without dragging.',
    },
  ],
} as const satisfies Job
