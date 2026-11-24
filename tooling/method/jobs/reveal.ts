import { planned, platform } from '../refs.ts'
import type { Job } from '../types.ts'

export const reveal = {
  id: 'reveal',
  question: 'Show me more, here.',
  dimensions: [
    { id: 'exclusive', question: 'Can several sections be open at once?', values: [{ id: 'many', label: 'Yes' }, { id: 'one', label: 'No, one at a time' }] },
    { id: 'findable', question: 'Must find-in-page reach the hidden text?', values: [{ id: 'yes', label: 'Yes' }, { id: 'no', label: 'No' }] },
    { id: 'kind', question: 'What is hidden?', values: [{ id: 'sections', label: 'Whole sections' }, { id: 'rest', label: 'The rest of a long text' }] },
  ],
  rules: [
    {
      id: 'reveal.rest',
      when: { kind: 'rest' },
      choose: [planned('read-more')],
      surface: 'inline',
      because: 'A long text shows its start and expands in place; find-in-page still reaches the rest.',
    },
    {
      id: 'reveal.findable',
      when: { findable: 'yes' },
      choose: [platform('hidden-until-found'), platform('details')],
      surface: 'inline',
      because: '`hidden="until-found"` keeps collapsed text searchable: find-in-page opens it.',
    },
    {
      id: 'reveal.exclusive',
      when: { exclusive: 'one' },
      choose: [platform('details-name'), platform('details-content')],
      surface: 'inline',
      because: '`<details name>` makes an exclusive accordion with no script; `::details-content` animates it.',
    },
    {
      id: 'reveal.details',
      when: {},
      choose: [platform('details')],
      surface: 'inline',
      because: 'A disclosure is `<details>`: keyboard, state and semantics come built in.',
    },
  ],
} as const satisfies Job
