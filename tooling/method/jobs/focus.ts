import { controller, css, element, module, pattern, platform } from '../refs.ts'
import type { Job } from '../types.ts'

export const focus = {
  id: 'focus',
  question: 'Put this in front, for now.',
  dimensions: [
    { id: 'initiator', question: 'Who brings it up?', values: [{ id: 'person', label: 'The person' }, { id: 'system', label: 'The system' }] },
    { id: 'anchoring', question: 'Does it belong to something on the page?', values: [{ id: 'anchored', label: 'Yes, to its trigger' }, { id: 'free', label: 'No' }] },
    { id: 'size', question: 'How much does it hold?', values: [{ id: 'glance', label: 'A label or hint' }, { id: 'short', label: 'A few controls' }, { id: 'long', label: 'A task or long content' }] },
    { id: 'content', question: 'What is it?', values: [{ id: 'controls', label: 'Controls or a form' }, { id: 'preview', label: 'A preview of something linked' }, { id: 'media', label: 'Media to look at' }] },
    { id: 'interactive', question: 'Can people interact with what’s inside?', values: [{ id: 'no', label: 'No' }, { id: 'yes', label: 'Yes' }] },
    { id: 'decision', question: 'Must the page wait for an answer?', values: [{ id: 'none', label: 'No' }, { id: 'required', label: 'Yes' }] },
    { id: 'persistence', question: 'How long does it stay?', values: [{ id: 'view', label: 'Until dismissed' }, { id: 'routes', label: 'Across pages (it keeps playing or holds a draft)' }] },
  ],
  rules: [
    {
      id: 'focus.system',
      when: { initiator: 'system', decision: 'none' },
      choose: [css('callout'), element('toast-region')],
      because: 'If the system raises it and nothing must be decided, it is information, not an interruption.',
      avoid: [{ entity: platform('dialog'), because: 'A modal the person didn’t ask for takes their place for nothing they need to decide.' }],
    },
    {
      id: 'focus.panel',
      when: { persistence: 'routes' },
      choose: [element('mini-player'), pattern('mini-player')],
      surface: 'panel',
      because: 'Something that keeps running while people move around docks as a panel that survives navigation.',
    },
    {
      id: 'focus.hint',
      when: { anchoring: 'anchored', size: 'glance', interactive: 'no' },
      choose: [platform('popover-hint'), platform('interest-invokers'), element('hint-popover'), pattern('tooltip')],
      surface: 'anchored',
      because: 'A label for a control shows on hover and focus and holds nothing interactive.',
      avoid: [{ entity: element('hint-popover'), because: 'A hint closes when the pointer leaves, so a link or button inside it is unreachable; use a popover.' }],
    },
    {
      id: 'focus.preview',
      when: { anchoring: 'anchored', content: 'preview' },
      choose: [pattern('hover-card'), element('pop-over')],
      surface: 'anchored',
      because: 'A preview of a linked thing opens on interest and stays open while people move into it.',
    },
    {
      id: 'focus.media',
      when: { content: 'media' },
      choose: [pattern('lightbox'), platform('dialog')],
      surface: 'modal',
      because: 'Looking at media takes the whole screen, grows out of the thumbnail and shrinks back into it.',
    },
    {
      id: 'focus.decision',
      when: { decision: 'required' },
      choose: [platform('dialog'), pattern('alert-dialog'), controller('layers'), controller('scroll-lock')],
      surface: 'modal',
      because: 'Only when the page must wait for an answer does it become modal.',
      unless: [{ when: { input: 'coarse', viewport: 'compact' }, choose: [element('sheet-view'), pattern('action-sheet')], because: 'On a phone the same decision rises from the bottom, within thumb reach.' }],
    },
    {
      id: 'focus.anchored',
      when: { anchoring: 'anchored' },
      choose: [platform('popover'), platform('anchor-positioning'), element('pop-over'), pattern('morph-popover'), controller('anchor'), controller('dismiss'), controller('presence'), controller('adaptive'), module('transitions'), controller('view-transition')],
      surface: 'anchored',
      because: 'Controls that belong to a trigger open next to it and close with Escape or a click outside.',
      unless: [{ when: { input: 'coarse' }, choose: [element('pop-over'), pattern('action-sheet')], because: 'On touch, the anchored layer becomes a sheet: `pop-over` `adaptive` does it with the same markup.' }],
    },
    {
      id: 'focus.long-compact',
      when: { size: 'long', viewport: 'compact' },
      choose: [element('sheet-view'), pattern('sheet'), pattern('page-sheet'), pattern('sheet-stack'), controller('keyboard-inset')],
      surface: 'sheet',
      because: 'A task on a phone slides up as a sheet with detents, dismissed by dragging it down.',
    },
    {
      id: 'focus.long',
      when: { size: 'long' },
      choose: [platform('dialog'), pattern('drawer'), pattern('floating-sheet')],
      surface: 'sheet',
      because: 'A task on a large screen opens beside or above the page, which stays visible behind it.',
    },
  ],
} as const satisfies Job
