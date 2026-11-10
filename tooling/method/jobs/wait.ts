import { css, element, module, planned, platform } from '../refs.ts'
import type { Job } from '../types.ts'

export const wait = {
  id: 'wait',
  question: 'Is it working?',
  dimensions: [
    { id: 'duration', question: 'How long will it take?', values: [{ id: 'instant', label: 'Under a second' }, { id: 'short', label: 'A few seconds' }, { id: 'long', label: 'Longer than ten seconds' }] },
    { id: 'shape', question: 'Is the shape of the result known?', values: [{ id: 'known', label: 'Yes' }, { id: 'unknown', label: 'No' }] },
    { id: 'where', question: 'Where does the work happen?', values: [{ id: 'network', label: 'Over the network' }, { id: 'device', label: 'On the device: a long computation or a big render' }] },
    { id: 'strategy', question: 'Can the result be shown before it is confirmed?', values: [{ id: 'pessimistic', label: 'No, wait for the server' }, { id: 'optimistic', label: 'Yes, show it and confirm later' }] },
  ],
  rules: [
    {
      id: 'wait.offline',
      when: { connectivity: 'offline' },
      choose: [planned('offline-indicator')],
      because: 'Offline is a state of the whole app: say so once, keep what works working, and queue the rest.',
    },
    {
      id: 'wait.device',
      when: { where: 'device' },
      choose: [module('scheduling'), platform('progress')],
      because: 'Work on the device that runs longer than 50 ms delays the next tap or key; split it into pieces that yield, and show progress when it lasts more than a second.',
    },
    {
      id: 'wait.instant',
      when: { duration: 'instant' },
      choose: [],
      because: 'Under a second, an indicator only flickers; show nothing.',
    },
    {
      id: 'wait.optimistic',
      when: { strategy: 'optimistic' },
      choose: [element('toast-region')],
      because: 'Show the result at once, mark it pending, and if the server refuses, roll back with a toast that offers Retry.',
    },
    {
      id: 'wait.long',
      when: { duration: 'long' },
      choose: [platform('progress'), css('button')],
      because: 'Long work shows real progress and can be cancelled.',
    },
    {
      id: 'wait.known-shape',
      when: { shape: 'known' },
      choose: [css('skeleton')],
      because: 'When the shape is known, a skeleton shows what is coming and keeps the layout from shifting.',
    },
    {
      id: 'wait.indicator',
      when: {},
      choose: [css('spinner')],
      because: 'For a few seconds with no known shape, a spinner says the work has started.',
    },
  ],
} as const satisfies Job
