import { controller, css, element, pattern, planned, platform } from '../refs.ts'
import type { Job } from '../types.ts'

export const present = {
  id: 'present',
  question: 'What is this?',
  dimensions: [
    { id: 'content', question: 'What kind of content is it?', values: [{ id: 'text', label: 'Text' }, { id: 'media', label: 'Images or video' }, { id: 'data', label: 'Structured data' }] },
    { id: 'quantity', question: 'How many items?', values: [{ id: 'one', label: 'One' }, { id: 'few', label: 'A few' }, { id: 'many', label: 'Many' }, { id: 'infinite', label: 'Endless (a feed)' }] },
    { id: 'priority', question: 'Must everyone see all of it?', values: [{ id: 'essential', label: 'Yes, it is essential' }, { id: 'optional', label: 'No, it is there to browse' }] },
    { id: 'reading', question: 'How do people read it?', values: [{ id: 'scan', label: 'Scan for one item' }, { id: 'read', label: 'Read through' }, { id: 'compare', label: 'Compare values across items' }] },
    { id: 'selection', question: 'Can people select items?', values: [{ id: 'none', label: 'No' }, { id: 'single', label: 'One current item' }, { id: 'multi', label: 'Several items' }, { id: 'range', label: 'A range' }] },
  ],
  rules: [
    {
      id: 'present.compare',
      when: { content: 'data', reading: 'compare' },
      choose: [platform('table'), css('table')],
      surface: 'flow',
      because: 'Comparing values across items needs aligned columns and headers that assistive tech can announce; only a table gives both.',
      avoid: [{ entity: css('card'), because: 'Cards break the columns apart, so values can no longer be compared at a glance.' }],
    },
    {
      id: 'present.selection',
      when: { selection: ['multi', 'range'] },
      choose: [controller('listbox'), planned('selection-bar')],
      because: 'Several selected items need a selection model and a bar that offers what can be done with them.',
    },
    {
      id: 'present.feed',
      when: { quantity: 'infinite' },
      choose: [planned('virtual-list')],
      surface: 'flow',
      because: 'An endless list must keep memory and layout work flat as it grows, keep its scroll position when items arrive, and stay reachable by keyboard.',
    },
    {
      id: 'present.browse-media',
      when: { content: 'media', priority: 'optional' },
      choose: [platform('scroll-snap'), element('scroll-carousel'), pattern('shelf'), pattern('carousel')],
      surface: 'flow',
      because: 'Optional media can sit in a scroller that people browse at will; scroll snap gives the native momentum and resting points.',
      avoid: [{ entity: element('scroll-carousel'), because: 'Content everyone needs must not hide behind a swipe: most people never move past the first slide.' }],
    },
    {
      id: 'present.media-grid',
      when: { content: 'media', quantity: ['few', 'many'] },
      choose: [platform('grid-lanes'), css('layout-lanes'), css('card')],
      surface: 'flow',
      because: 'Images of different heights pack best in lanes (masonry), which keeps reading order in the DOM.',
    },
    {
      id: 'present.scan',
      when: { reading: 'scan', quantity: ['few', 'many'] },
      choose: [planned('list-rows')],
      surface: 'flow',
      because: 'Rows with a fixed slot for each part (icon, title, detail, accessory) make a long list quick to scan.',
    },
    {
      id: 'present.one',
      when: { quantity: 'one' },
      choose: [css('card')],
      surface: 'flow',
      because: 'One self-contained item reads as a card: a surface that groups its title, content and actions.',
    },
    {
      id: 'present.read',
      when: {},
      choose: [platform('headings'), platform('p')],
      surface: 'flow',
      because: 'Text people read through is prose: headings to navigate it, paragraphs to read it. No component is needed.',
    },
  ],
} as const satisfies Job
