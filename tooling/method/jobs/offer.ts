import { controller, css, element, module, pattern, planned, platform } from '../refs.ts'
import type { Job } from '../types.ts'

export const offer = {
  id: 'offer',
  question: 'What can I do now?',
  dimensions: [
    { id: 'action', question: 'Is it a common system action?', values: [{ id: 'generic', label: 'No, it is the app’s own' }, { id: 'copy', label: 'Copy' }, { id: 'share', label: 'Share' }] },
    { id: 'count', question: 'How many actions are there here?', values: [{ id: 'one', label: 'One' }, { id: 'few', label: 'Two or three' }, { id: 'many', label: 'Four or more' }] },
    { id: 'context', question: 'What do they act on?', values: [{ id: 'global', label: 'The whole view' }, { id: 'item', label: 'One item' }, { id: 'selection', label: 'The selected items' }] },
    { id: 'frequency', question: 'How often are they used?', values: [{ id: 'rare', label: 'Now and then' }, { id: 'frequent', label: 'Many times a session' }] },
    { id: 'toggle', question: 'Does the action stay on?', values: [{ id: 'one-shot', label: 'No, it runs once' }, { id: 'toggle', label: 'Yes, it turns on and off' }] },
    { id: 'availability', question: 'When is it available?', values: [{ id: 'always', label: 'Always' }, { id: 'contextual', label: 'In some states' }, { id: 'timed', label: 'For a moment (new items, skip)' }] },
  ],
  rules: [
    {
      id: 'offer.copy',
      when: { action: 'copy' },
      choose: [element('copy-button'), module('clipboard')],
      because: 'Copying needs the clipboard API inside a user gesture, a fallback, and a confirmation people can see and hear.',
    },
    {
      id: 'offer.share',
      when: { action: 'share' },
      choose: [element('share-button'), platform('share')],
      because: 'Sharing opens the system share sheet where there is one, and copies the link where there is none.',
    },
    {
      id: 'offer.toggle',
      when: { toggle: 'toggle' },
      choose: [css('button'), pattern('theme-reveal')],
      because: 'An action that stays on (follow, mute, bold) is a button with `aria-pressed`, not a checkbox: people start a process, they don’t answer a question.',
    },
    {
      id: 'offer.timed',
      when: { availability: 'timed' },
      choose: [planned('new-items-pill')],
      surface: 'floating',
      because: 'An action that only makes sense for a moment floats over the region it belongs to and goes away on its own.',
    },
    {
      id: 'offer.selection',
      when: { context: 'selection' },
      choose: [css('selection-bar')],
      because: 'Actions on selected items gather in one bar that appears with the selection and says how many are selected.',
    },
    {
      id: 'offer.item-touch',
      when: { context: 'item', frequency: 'frequent', input: 'coarse' },
      choose: [element('swipe-actions'), pattern('swipe-list')],
      because: 'A frequent action on a row is one swipe on touch; the same actions are buttons for keyboard and screen readers.',
      avoid: [{ entity: element('dropdown-menu'), because: 'A menu on every row adds two steps to an action people repeat all day.' }],
    },
    {
      id: 'offer.item',
      when: { context: 'item', count: ['few', 'many'] },
      choose: [element('dropdown-menu'), element('context-menu'), pattern('context-menu-preview'), pattern('dropdown-menu'), controller('long-press')],
      surface: 'anchored',
      because: 'Several actions on one item go in a menu from a visible button; a context menu is the shortcut, never the only path.',
      avoid: [{ entity: element('context-menu'), because: 'A context menu is hidden by design, so its actions must also be reachable another way.' }],
    },
    {
      id: 'offer.agent',
      when: { input: 'agent' },
      choose: [module('tools')],
      because: 'An agent acting for a person gets the page’s own forms and buttons as named tools, so it acts through controls the person can see and never guesses where to click.',
    },
    {
      id: 'offer.keyboard',
      when: { frequency: 'frequent', input: 'keyboard' },
      choose: [module('hotkeys'), css('kbd'), controller('hotkeys'), controller('modality')],
      because: 'Actions people repeat from the keyboard get shortcuts, shown next to the action with `kbd`.',
    },
    {
      id: 'offer.global-many',
      when: { context: 'global', count: 'many' },
      choose: [pattern('command-palette'), element('dropdown-menu')],
      because: 'Many app-wide actions are searched, not scanned: a command palette, with a menu for the most common.',
    },
    {
      id: 'offer.floating',
      when: { context: 'global', count: 'few', input: 'coarse' },
      choose: [pattern('fab-menu')],
      because: 'On a phone the main actions of a screen float within thumb reach, and a few related ones fan out from one button.',
    },
    {
      id: 'offer.toolbar',
      when: { context: 'global', count: 'few', frequency: 'frequent' },
      choose: [platform('focusgroup'), module('polyfills')],
      because: 'A group of related controls is one tab stop with arrow keys inside it: a toolbar, declared with `focusgroup="toolbar"` (polyfilled where engines lack it).',
    },
    {
      id: 'offer.split',
      when: { count: 'few', frequency: 'rare' },
      choose: [pattern('split-button')],
      because: 'One main action with rarer variants is a split button: the main action stays one click away.',
    },
    {
      id: 'offer.button',
      when: {},
      choose: [platform('invoker-commands'), css('button'), controller('press')],
      because: 'An action is a button; `commandfor` and `command` connect it to what it controls without script.',
    },
  ],
} as const satisfies Job
