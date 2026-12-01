// The situation: asked once per screen, before any job. Any rule may use these dimensions.
import type { Dimension } from './types.ts'

export const situation = [
  {
    id: 'input',
    question: 'How do people reach this screen?',
    values: [
      { id: 'fine', label: 'Fine pointer (mouse, trackpad, stylus)' },
      { id: 'coarse', label: 'Coarse pointer (touch)' },
      { id: 'keyboard', label: 'Keyboard only' },
      { id: 'dpad', label: 'D-pad or remote' },
      { id: 'assistive', label: 'Assistive technology' },
      { id: 'agent', label: 'An AI agent acting for them' },
    ],
  },
  {
    id: 'viewport',
    question: 'How much room is there?',
    values: [
      { id: 'compact', label: 'Compact (phone)' },
      { id: 'regular', label: 'Regular (tablet, small window)' },
      { id: 'wide', label: 'Wide (desktop)' },
    ],
  },
  {
    id: 'connectivity',
    question: 'How reliable is the network?',
    values: [
      { id: 'online', label: 'Online' },
      { id: 'flaky', label: 'Flaky' },
      { id: 'offline', label: 'Offline' },
    ],
  },
  {
    id: 'direction',
    question: 'Which way does text run?',
    values: [
      { id: 'ltr', label: 'Left to right' },
      { id: 'rtl', label: 'Right to left' },
    ],
  },
] as const satisfies readonly Dimension[]
