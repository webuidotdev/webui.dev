import { controller, css, element, module, pattern, platform } from '../refs.ts'
import type { Job } from '../types.ts'

export const inform = {
  id: 'inform',
  question: 'What happened, and what is the state?',
  dimensions: [
    { id: 'temporal', question: 'Is it something that happened, or how things are?', values: [{ id: 'event', label: 'Something that happened' }, { id: 'state', label: 'How things are' }] },
    { id: 'cause', question: 'Who caused it?', values: [{ id: 'person', label: 'The person' }, { id: 'system', label: 'The system' }] },
    { id: 'locality', question: 'What does it concern?', values: [{ id: 'field', label: 'One field' }, { id: 'item', label: 'One item' }, { id: 'region', label: 'A part of the page' }, { id: 'app', label: 'The whole app' }] },
    { id: 'severity', question: 'How serious is it?', values: [{ id: 'info', label: 'Information' }, { id: 'success', label: 'Success' }, { id: 'warning', label: 'Warning' }, { id: 'error', label: 'Error' }] },
    { id: 'actionable', question: 'Can people act on it?', values: [{ id: 'no', label: 'No' }, { id: 'yes', label: 'Yes' }] },
    { id: 'reversible', question: 'Can it be undone?', values: [{ id: 'no', label: 'No' }, { id: 'yes', label: 'Yes' }] },
  ],
  rules: [
    {
      id: 'inform.field-error',
      when: { locality: 'field', severity: 'error' },
      choose: [platform('constraint-validation'), platform('user-pseudos'), element('form-field')],
      surface: 'inline',
      because: 'An error in a field shows next to the field, after people leave it or submit, and is linked with `aria-errormessage`.',
      avoid: [{ entity: element('toast-region'), because: 'A toast disappears while the error stays relevant, and it is far from the field to fix.' }],
    },
    {
      id: 'inform.undoable',
      when: { temporal: 'event', cause: 'person', reversible: 'yes' },
      choose: [element('toast-region'), pattern('toast-stack')],
      surface: 'floating',
      because: 'Something the person just did and may regret gets a toast with Undo; the timer pauses while they hover or focus it.',
    },
    {
      id: 'inform.event-actionable',
      when: { temporal: 'event', actionable: 'yes' },
      choose: [element('toast-region')],
      surface: 'floating',
      because: 'An event with an action shows briefly with that action; the action must also be reachable elsewhere.',
    },
    {
      id: 'inform.gesture-done',
      when: { temporal: 'event', cause: 'person', locality: 'item' },
      choose: [platform('arianotify'), module('feedback')],
      because: 'A gesture that finished on an item (a drop, a full swipe, a toggle) shows its result in place; a short sound or vibration may reinforce it, never replace it, and only once people have turned sounds on.',
    },
    {
      id: 'inform.event',
      when: { temporal: 'event' },
      choose: [platform('arianotify'), controller('live-region')],
      because: 'An event with nothing to do is announced to assistive tech and reflected where it happened.',
    },
    {
      id: 'inform.item-state',
      when: { temporal: 'state', locality: 'item' },
      choose: [css('badge'), css('presence')],
      because: 'The state of one item (unread, online, live) sits on the item as a badge or dot, never in color alone.',
    },
    {
      id: 'inform.region-state',
      when: { temporal: 'state', severity: ['info', 'warning', 'error'] },
      choose: [css('callout')],
      surface: 'inline',
      because: 'A state that affects a part of the page is a callout at the top of that part.',
    },
    {
      id: 'inform.progress',
      when: { temporal: 'state' },
      choose: [platform('progress'), platform('meter'), css('progress-ring')],
      because: 'A level or completion is a meter or a progress bar, with its value in text.',
    },
  ],
} as const satisfies Job
