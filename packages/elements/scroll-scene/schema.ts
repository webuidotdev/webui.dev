// The schema is the single source of truth: prototype accessors, observed attributes, commands,
// states, the Custom Elements Manifest, the types and the docs API tables are all generated
// from this object (docs/contracts/element-api.md §3).
// Import only `defineElement` (and types) from `@ui/core` here: the manifest generator loads
// this file in Node without the element runtime.
import { defineElement, type PropType } from '@ui/core'
import mechanics from './mechanics.css?inline'

/** Named ranges whose `--scene-range` the document mechanics set before the element upgrades. */
const KEYWORD_RANGES = ['cover', 'contain', 'entry', 'exit', 'entry-crossing', 'exit-crossing']

export const ScrollScene = defineElement({
  tag: 'scroll-scene',
  description:
    'Publishes a --scene view timeline for your own @keyframes, scrubs those same animations from the scroll position where scroll-driven animations are missing, and reports whether the scene is in view, before, inside or past its range.',
  status: 'experimental',
  props: {
    axis: {
      type: String as PropType<'block' | 'inline' | 'x' | 'y'>,
      default: 'block',
      // Reflects, so a property write still drives the mechanics' attribute selectors.
      reflect: true,
      description:
        'The scroll direction the timeline follows: `block` (default), `inline`, `x` or `y`, as in `view-timeline-axis`.',
    },
    range: {
      type: String,
      default: 'cover',
      // Reflects, so `--scene-range` from the mechanics' keyword rules always matches the property.
      reflect: true,
      description:
        'The part of the timeline the scene cares about, in `animation-range` syntax: `cover` (default), `contain`, `entry`, `exit`, `entry-crossing`, `exit-crossing`, or an explicit range such as `entry 0% cover 30%`. It drives `entered`, `before` and `after`, is published as `--scene-range`, and maps the scroll to your animations where scroll-driven animations are missing.',
    },
    once: {
      type: Boolean,
      description:
        'Plays the scene once: `entered` stays set once the range completes, and each of the scene’s scroll-bound animations holds its end state from the moment it gets there, even when you scroll back. Animations that start after the range completed (new content) start at their end.',
    },
    source: {
      type: String,
      description:
        'A selector for the scroll container, matched against the scene’s ancestors, when it isn’t the nearest one (a card with `overflow: hidden`, for example). Native view timelines always follow the nearest scroller, so with a different source the element scrubs the animations itself, in every engine.',
    },
    progressVar: {
      type: Boolean,
      description:
        'Also publishes the scene’s progress through its range as `--scene-progress`, a number from 0 to 1 on the scene itself (registered with `inherits: false`), for effects keyframes can’t express. It restyles the scene on every frame of scrolling: prefer keyframes on `--scene`.',
    },
  },
  events: {
    inviewchange: {
      detail: '{ inView: boolean }',
      description: 'Any part of the scene came into view (`inView: true`), inside its scroller and on screen, or the whole scene left it (`false`).',
    },
  },
  commands: [],
  states: ['inview', 'entered', 'before', 'after', 'reduced'],
  parts: [],
  slots: [],
  timelines: ['--scene'],
  cssVars: ['--scene-range', '--scene-progress'],
  mechanics,
  // Timeline names and keyframes are tree-scoped: a view timeline named in a shadow `:host` rule
  // isn't visible to light-DOM animations, so the timeline is declared by document-scoped rules.
  // The keyword ranges get their `--scene-range` here too, so effects written with
  // `animation-range: var(--scene-range)` are right from the first frame; an explicit range comes
  // from the element's own `:host` rule, which a keyword rule would otherwise beat.
  documentMechanics: `
    scroll-scene { view-timeline-name: --scene; view-timeline-axis: block; }
    scroll-scene[axis="inline"] { view-timeline-axis: inline; }
    scroll-scene[axis="x"] { view-timeline-axis: x; }
    scroll-scene[axis="y"] { view-timeline-axis: y; }
    scroll-scene:not([range]), scroll-scene[range=""] { --scene-range: cover 0% cover 100%; }
    ${KEYWORD_RANGES.map((name) => `scroll-scene[range="${name}"] { --scene-range: ${name} 0% ${name} 100%; }`).join('\n    ')}
    scroll-scene[progress-var] {
      animation: scroll-scene-progress linear both;
      animation-timeline: --scene;
      animation-range: var(--scene-range);
    }
    @keyframes scroll-scene-progress {
      from { --scene-progress: 0; }
      to { --scene-progress: 1; }
    }
  `,
  // Your content, as is: the scene adds no mechanics nodes.
  // explicit: `slot()` reads HTMLElementTagNameMap, which includes this class, so inference would loop
  template: ({ slot }): Node[] => [slot()],
  // No role: a scene is presentation. Its content keeps its own semantics.
  activate: 'connect',
  component: () => import('./ScrollScene.ce.vue'),
  platform: [
    'autonomous-custom-elements',
    'state',
    'scroll-driven-animations',
    'web-animations',
    'intersection-observer',
    'resize-observer',
    'registered-custom-properties',
    'prefers-reduced-motion',
  ],
  // Any content: the scene only times it.
  anatomy: [],
})
