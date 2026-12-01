import { css, element, pattern, planned, platform } from '../refs.ts'
import type { Job } from '../types.ts'

export const orient = {
  id: 'orient',
  question: 'Where am I, and where can I go?',
  dimensions: [
    {
      id: 'relationship',
      question: 'How do the places relate?',
      values: [
        { id: 'stack', label: 'Deeper and back (a stack)' },
        { id: 'peers', label: 'Side by side on one page (peers)' },
        { id: 'destinations', label: 'Top-level sections' },
        { id: 'in-page', label: 'Parts of one long page' },
        { id: 'master-detail', label: 'A list and the item it opens' },
        { id: 'hierarchy', label: 'A place inside a hierarchy' },
        { id: 'sequence', label: 'Pages of a sequence' },
      ],
    },
    { id: 'shareable', question: 'Would someone share or bookmark this state?', values: [{ id: 'yes', label: 'Yes' }, { id: 'no', label: 'No' }] },
  ],
  rules: [
    {
      id: 'orient.master-detail-wide',
      when: { relationship: 'master-detail', viewport: 'wide' },
      choose: [planned('split-view')],
      because: 'With room for both, the list stays visible next to the open item.',
    },
    {
      id: 'orient.master-detail',
      when: { relationship: 'master-detail' },
      choose: [element('view-stack'), pattern('navigation-stack')],
      surface: 'route',
      because: 'Without room for both, the item pushes over the list and Back returns to it, keeping the scroll position.',
      avoid: [{ entity: platform('dialog'), because: 'An item people open, read and share is a destination with a URL, not a modal.' }],
    },
    {
      id: 'orient.stack',
      when: { relationship: 'stack' },
      choose: [platform('navigation'), element('view-stack'), pattern('page-transitions'), pattern('sticky-header')],
      surface: 'route',
      because: 'Going deeper is navigation: every level has a URL, and Back works in the browser, the gesture and the button.',
    },
    {
      id: 'orient.peers',
      when: { relationship: 'peers' },
      choose: [element('tab-group'), pattern('tabs')],
      surface: 'flow',
      because: 'Peers on one page switch in place; add `sync="hash"` when the open tab should be shareable.',
      unless: [{ when: { input: 'coarse' }, choose: [element('tab-group'), pattern('paged-tabs')], because: 'On touch, the panels also swipe sideways, like pages.' }],
      avoid: [{ entity: element('tab-group'), because: 'Tabs that load other pages break Back and promise an in-place switch they don’t deliver; use links.' }],
    },
    {
      id: 'orient.destinations-compact',
      when: { relationship: 'destinations', viewport: 'compact' },
      choose: [pattern('minimizing-tab-bar'), pattern('drawer')],
      because: 'On a phone, top-level sections are a tab bar within thumb reach, or a drawer when there are more than five.',
    },
    {
      id: 'orient.destinations',
      when: { relationship: 'destinations' },
      choose: [platform('nav'), pattern('sidebar'), pattern('navigation-menu'), css('navbar'), pattern('app-shell')],
      because: 'Top-level sections are links in a `nav`, with `aria-current` on the current one.',
    },
    {
      id: 'orient.in-page',
      when: { relationship: 'in-page' },
      choose: [planned('scrollspy'), pattern('reading-progress')],
      because: 'A long page gets a table of contents that marks the section in view.',
    },
    {
      id: 'orient.hierarchy',
      when: { relationship: 'hierarchy' },
      choose: [css('breadcrumbs')],
      because: 'A place deep in a hierarchy shows the path back up.',
    },
    {
      id: 'orient.sequence',
      when: { relationship: 'sequence' },
      choose: [css('pagination')],
      because: 'Numbered pages let people jump and keep their place in the URL.',
    },
  ],
} as const satisfies Job
