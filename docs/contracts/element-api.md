# Element API contract

The single source of truth for how every custom element in this repository is defined, built, styled, tested and documented. Read `docs/plan.md` §3 for the reasoning. If this file and the plan disagree, this file wins.

## 1. Principles (non-negotiable)

- **Headless.** Elements ship behavior, accessibility, state and gesture mechanics only. No colors, borders, radii, shadows, fonts, spacing or layout opinions in element code. Visual design lives in `packages/css/src/skins/<tag>.css`.
- **Extended HTML.** Elements behave like built-ins: reflected attributes, properties, methods and events that mirror native cousins. They are invoked with `commandfor`/`command` and `interestfor`, take part in forms, and work in plain HTML without a build.
- **Enhance native, don't replace it.** If a native element exists (`<dialog>`, `[popover]`, `<select>`, `<input>`, `<ul>`), the author writes it and our element enhances it.
- **Plain UI names.** No brand names in identifiers, files, tokens, CSS layers, events or pattern ids. The only namespace word allowed is `ui` (for example `@layer ui.skins`).
- **Light DOM content belongs to the author.** Elements may write only ARIA states, `id`, `tabindex`, `hidden` and (for anchoring) `anchor-name` on author nodes. They never write `class` or `style` on author nodes and never re-parent author nodes. The documented exceptions are `sortable-list` in `mode="dom"` and `toast-region` moving itself into the topmost open modal.

## 2. Files per element

```
packages/elements/<tag>/
  schema.ts          defineElement(...) call; the schema is the single source of truth
  <Name>.ce.vue      behavior (renderless Vue SFC: <script setup lang="ts">, no visual template)
  mechanics.css      shadow-root mechanics only (imported with ?inline); may be empty
  index.ts           export { <Name> } from './schema'; export default <Name>
  define.ts          side-effect entry: <Name>.define()
  <tag>.test.ts      Vitest browser-mode tests (see §9)
  README.md          short maintainer notes (anatomy + decisions); user docs live on the website
packages/css/src/skins/<tag>.css        the default look (tokens only), in @layer ui.skins
apps/website/content/elements/<tag>.md  user docs with live demos
registry/patterns/<pattern-id>/         recipes that use the element (HTML + CSS + meta.json)
```

- `<Name>` is PascalCase of the tag, for example `sheet-view` → `SheetView`.
- Elements are **auto-discovered** by the build, the manifest generator, the autoloader and the website, so there is no shared list to edit.

## 3. `defineElement(schema)`

```ts
import { defineElement } from '@ui/core'

export const SheetView = defineElement({
  tag: 'sheet-view',
  description: 'Turns a parent <dialog> or [popover] into a draggable sheet with detents.',
  props: {
    detents: { type: String, default: 'medium large' },
    side:    { type: String, default: 'bottom' },      // attribute "side"
    detent:  { type: String, default: '', reflect: false },
  },
  events: {
    detentchange: { detail: '{ detent: string, index: number }', cancelable: false },
  },
  commands: ['--detent', '--expand', '--collapse'],
  states: ['open', 'dragging', 'snapped', 'instant'],
  parts: ['backdrop', 'track'],
  slots: [],                                            // named slots in the shadow template, besides the default slot
  timelines: ['--sheet'],
  cssVars: ['--detent-height', '--keyboard-inset'],
  mechanics,                                            // import mechanics from './mechanics.css?inline'
  documentMechanics: '',                                // CSS adopted once into document.adoptedStyleSheets (inside @layer ui.mechanics)
  template: ({ el, slot }) => [el('div', { part: 'backdrop' }), el('div', { part: 'track' }), slot()],
  role: undefined,                                      // default ARIA role through ElementInternals
  formAssociated: false,
  activate: 'connect',                                  // 'connect' | 'idle' | 'visible' | 'interest' | 'open'
  component: () => import('./SheetView.ce.vue'),
  platform: ['scroll-snap', 'scroll-driven-animations', 'dialog'],   // web-features ids for docs tier badges
  anatomy: [ { part: 'panel', selector: ':scope > :first-element-child', required: true } ],
})
```

### 3.1 Props

- `type`: `String | Number | Boolean | Object | Array`. Object and Array props are property-only (no attribute).
- The attribute name is the kebab-case of the prop name unless `attribute: 'name' | false`.
- `reflect` defaults to `true` for Boolean props (like `open`) and `false` otherwise. Value props follow input semantics: the `value` attribute is the default, the `value` property is the current value.
- Accessors are defined **on the prototype** when the class is created, so `'detents' in el` is true before upgrade and before connect. Frameworks such as React 19 then set properties, not attributes.
- Own properties set before upgrade are captured in the constructor, deleted, and replayed through the accessors.
- Props live in a per-instance `shallowReactive` store that the component reads through `useElement().props`.

### 3.2 Lifecycle

| Hook | Behavior |
|---|---|
| constructor | `attachShadow({ mode: 'open' })`, `attachInternals()`, apply `role`, capture pre-upgrade properties. Nothing expensive. |
| `connectedCallback` | build the static shadow template once (DOM APIs only, no `innerHTML`), adopt the shared mechanics sheet (one `CSSStyleSheet` per definition), adopt document mechanics once, then activate according to `activate` |
| activation | `createApp(component)`, `app.config.idPrefix = '<tag>-<n>-'`, `app.provide(ELEMENT, context)`, `app.mount(shadowRoot)`. The component is renderless or renders only mechanics nodes. Mount happens once per connection. |
| `disconnectedCallback` | schedule `app.unmount()` on the next microtask **if still disconnected**, so moves survive |
| `connectedMoveCallback` | no-op, so `moveBefore()` keeps state |
| `attributeChangedCallback` | parse the attribute into the props store (never re-render the host) |

The activation triggers are:
- **`connect`:** immediately.
- **`idle`:** `requestIdleCallback`, with a timeout of 200 ms.
- **`visible`:** an IntersectionObserver with `rootMargin: 200px`.
- **`interest`:** the first of `interest`, `pointerenter`, `focusin`, `command` or `beforetoggle` on the host, or any matching invoker.
- **`open`:** the first `command` or `beforetoggle` event, or `open` becoming true.

Commands and events that arrive before activation are **queued** and replayed after mount.

### 3.3 Context (`useElement()` inside the component)

```ts
interface ElementContext<P> {
  host: HTMLElement                    // the custom element
  root: ShadowRoot
  internals: ElementInternals
  props: P                             // shallowReactive store (read + write)
  part(name: string): HTMLElement      // shadow mechanics node by part name
  slotted(name?: string): Ref<Element[]>   // assigned elements of a slot (reactive via slotchange)
  state(name: string, on?: boolean): boolean    // CustomStateSet toggle/query (host :state(name))
  setVar(name: `--${string}`, value: string | null): void  // writes the per-instance :host rule (never the style attribute)
  dispatch<T>(type: string, init?: { detail?: T, cancelable?: boolean, bubbles?: boolean, composed?: boolean, event?: Event }): boolean
  onCommand(command: string, handler: (event: CommandEvent) => void): void
  onFormReset(fn: () => void): void
  onFormStateRestore(fn: (state: unknown, mode: 'restore' | 'autocomplete') => void): void
  setFormValue(value: FormData | string | File | null, state?: unknown): void
  setValidity(flags: ValidityStateFlags, message?: string, anchor?: HTMLElement): void
  warn(message: string): void          // dev-only console warning prefixed with the tag
}
```

- `dispatch` of a custom name creates a `CustomEvent` that bubbles and is composed. Native names (`toggle`, `beforetoggle`, `input`, `change`, `cancel`, `close`) must be dispatched with the native event class and native flags (pass `event`). **Never use Vue `emit`.**
- `setVar` writes into one per-instance constructable stylesheet (`:host { --x: … }`), created lazily. Only discrete values go here, **never per-frame values**: use named timelines or scrub a paused Web Animation instead.

### 3.4 Commands (spec-accurate)

- A `command` event reaches any element for custom commands (`--name`) and for `toggle-popover`, `show-popover` and `hide-popover`. The spec only dispatches `show-modal`, `close` and `request-close` to `<dialog>`.
- Popover-host elements (`popover` attribute on the host) get popover behavior natively and only observe `beforetoggle`/`toggle`.
- Element verbs are custom: `--detent`, `--expand`, `--collapse`, `--next`, `--prev`, `--go`, `--toast`, `--dismiss`, `--clear`, `--push`, `--back`, `--jump`, `--close`. Arguments come from `data-*` on `event.source`.
- Elements keep `aria-expanded`, `aria-current` and `aria-disabled` in sync on the invokers they know about.

### 3.5 Events

- Custom event names are lowercase with no separators (`detentchange`, `slidechange`, `reorder`, `select`, `search`, `toastclose`, `inviewchange`, `action`). They bubble and are composed.
- Intent events are cancelable and carry `detail.reason`: `escape`, `outside`, `swipe`, `command`, `timeout`.
- Native names follow native semantics exactly. `toggle` and `beforetoggle` are non-bubbling `ToggleEvent`s.
- Nothing fires per frame.
- Never re-dispatch native events that already bubble out of author controls.

### 3.6 States and styling hooks

- Host states use `:state(name)` only, with no attribute mirroring. Common names:
  - lifecycle: `open`, `starting`, `ending`, `instant`;
  - interaction: `dragging`, `snapped`, `covered`, `expanded`, `swiping`, `loading`, `inview`;
  - presentation: `sheet`, `inline`;
  - placement: `side-top|right|bottom|left`, `align-start|center|end`.
- Part states on author elements use ARIA first (`aria-selected`, `aria-current`, `aria-checked`, `aria-expanded`, `aria-invalid`, `aria-disabled`), then `data-highlighted`, `data-active`, `data-snapped` and `data-swiping`.
- `part` names exist only on shadow mechanics nodes.
- Continuous values go through **named timelines** (for example `scroll-timeline-name: --sheet` on the scroller) or through a paused Web Animation that is scrubbed. Never per-frame custom properties.

### 3.7 Mechanics CSS

- `mechanics.css` holds only what behavior needs: display mode, positioning mode, overflow/snap, `touch-action`, `overscroll-behavior`, and a reset of UA popover/dialog chrome (`inset: auto; margin: 0; border: 0; padding: 0; background: none; color: inherit` for popover hosts).
- Authors override it freely, because outer author styles beat `:host` rules.
- No colors, shadows, fonts, radii or spacing.

### 3.8 Static members

- `static tag`, `static schema`, `static define(tag = schema.tag, registry = customElements)`, guarded with `registry.get(tag)`.
- Every element class exports a `HTMLElementTagNameMap` augmentation from `index.ts`.

## 4. Shared controllers (`@ui/core`)

Controllers are plain functions used inside `<script setup>`. They take explicit elements and refs, use Vue reactivity, and clean up with `onScopeDispose`. They never reach into another element's internals.

| Controller | Signature (abridged) | Purpose |
|---|---|---|
| `usePresence(el, open: Ref<boolean>, opts)` | returns `{ present, state }` | enter via `@starting-style`; exit waits `el.getAnimations()`; toggles `starting`/`ending` states through a setter callback |
| `useDismiss(el, opts)` | `{ onDismiss(reason) }` | Esc, outside pointer, CloseWatcher (when present), focus leave |
| `useAnchor(floating, anchor, opts)` | `{ side, align }` | placement → `position-area` + `position-try-fallbacks`; implicit anchors from invokers, otherwise a unique `anchor-name` on the invoker; `--transform-origin`; `@supports` fallback |
| `useAdaptive(query: string)` | `Ref<boolean>` | `matchMedia` as a ref |
| `useRovingFocus(container, items: Ref<HTMLElement[]>, opts)` | `{ active, focus(i) }` | arrows, Home/End, wrap, orientation, RTL; defers to native `focusgroup` when present |
| `useTypeahead(items, getLabel)` | `{ onKey(e) }` | type-to-select with a 500 ms buffer |
| `useListbox(opts)` | `{ active, selected, filter }` | active descendant, selection, filtering and ranking |
| `useLiveRegion(opts)` | `{ announce(msg, politeness) }` | one stable live region per document |
| `useHotkeys(map)` | — | shortcut registry; also used by `webui.dev/hotkeys` (`aria-keyshortcuts`) |
| `useLongPress(el, opts)` | `{ pressing }` | touch long-press with movement tolerance; suppresses callout and selection |
| `useSnapEngine(scroller, opts)` | `{ index, snapTo(i, {instant}) }` | snap-point tracking: `scrollsnapchange` → IntersectionObserver fallback, `scrollend`, re-snap on resize, velocity |
| `usePointerDrag(el, opts)` | `{ dragging }` | pointer capture, a 10 px direction lock, velocity, projection, rubber-banding, multi-touch guard; drives a paused Web Animation or `scrollTop` |
| `useScrollState(scroller)` | `{ atStart, atEnd, overflow, direction }` | IntersectionObserver sentinels + scroll direction |
| `useScrollScrub(el, scroller)` | — | fallback that scrubs the element's own CSS animations by scroll progress (Motion `scroll()`) where `animation-timeline` is unsupported |
| `useKeyboardInset()` | `Ref<number>` | VirtualKeyboard API or a `visualViewport` fallback |
| `useViewTransition()` | `{ run(update, {scope, types}) }` | element-scoped → document → instant; skips under reduced motion; restores focus |
| `useReducedMotion()` | `Ref<boolean>` | `matchMedia('(prefers-reduced-motion: reduce)')` |
| `useSortable(list, opts)` | — | `@dnd-kit/dom` wiring |
| gesture maths (`core/gesture.ts`) | `velocity()`, `project(v, d = 0.998)`, `rubberband(o, dim, c = 0.55)` | shared maths |

## 5. Modules exported from the package

- `webui.dev/transitions`: `transition(update, { scope?, types?, morph?: [from, to] })` and `morph(from, to, update)`.
- `webui.dev/hotkeys`: activates any element with `aria-keyshortcuts` on that shortcut. Platform-aware display (⌘ on Apple).
- `webui.dev/polyfills`: conditional:
  - `interestfor`;
  - `dialog-closedby-polyfill`;
  - `invokers-polyfill` (only when `commandForElement` is missing);
  - a CloseWatcher shim (keydown Escape + Android back via history is NOT used).

## 6. Motion rules for skins and components

The values come from `DESIGN.md`:
- Curves: `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`, `--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)`, `--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1)`. Never `ease-in`.
- Durations: press 160 ms, tooltip 125 ms, menu/popover 200 ms, modal 250 ms, sheet 500 ms, toast 400 ms. Exit is faster than enter.
- Enter from `scale(0.95)` plus opacity, never `scale(0)`. Popovers use `transform-origin: var(--transform-origin)`; modals stay centered.
- Transitions, not keyframes, for anything that can be re-triggered.
- No animation for keyboard-initiated actions or for UI used 100+ times a day (for example the command palette).
- All motion is authored under `@media (prefers-reduced-motion: no-preference)`. Under `reduce`, use crossfades; focus and press feedback stay.
- Hover motion is gated by `@media (hover: hover) and (pointer: fine)`.
- Nothing animates on first paint (`:state(instant)` for elements that are open at load).

## 7. Accessibility baseline

- Follow the APG pattern named in the element's README.
- Visible focus, target sizes (24 px minimum, 44 px on touch via a hit-area pseudo-element in the skin), no pointer-only paths, and WCAG 2.5.7 alternatives for every drag.
- Names: elements fill in missing `aria-*` and `id`s and warn in dev about invalid anatomy.
- Live regions: one stable region, polite by default.
- Across the shadow boundary, use ARIA element reflection (`ariaLabelledByElements`, `ariaDescribedByElements`), never IDREFs into the shadow root.

## 8. Skins (`packages/css/src/skins/<tag>.css`)

- `@layer ui.skins { … }`, selectors on the tag, `:state()`, ARIA and `::part()`, with `:where()` where specificity must stay low.
- Tokens only (see `docs/contracts/tokens.md`); no raw colors except `transparent` and `currentColor`.
- Cover every state: rest, hover (gated), active, focus-visible, disabled, invalid, loading, open, starting, ending, dragging, reduced motion, forced colors, dark, RTL.
- Add `:not(:defined)` placeholder rules that approximate the final layout. They must be scoped to the tag.

## 9. Tests (`<tag>.test.ts`, Vitest browser mode)

- Import `../<tag>/define` and render fixture HTML into `document.body`. Use `page`/`userEvent` from `vitest/browser` and `expect.element` locators.
- Cover at least:
  - properties set before upgrade;
  - attribute ↔ property;
  - every command;
  - every event (bubbles, cancelable, reason);
  - keyboard map;
  - ARIA names/roles/states (`toHaveAccessibleName`, `toHaveRole`);
  - form participation (value-bearing elements);
  - detach/reattach;
  - no-CSS behavior (tests never import skins);
  - axe via `tooling/test/axe.ts` (`await expectNoA11yViolations(container)`).
- Gesture tests drive `page.mouse` or `userEvent` with steps. Snap assertions wait for `scrollend` via `expect.poll`.

## 10. Docs page (`apps/website/content/elements/<tag>.md`)

The front-matter holds `title`, `description`, `tag`, `category`, `wave`, `status` and `apg`. The body has these sections, in order:
1. **Overview.** One paragraph, then the primary live demo (`::demo` block).
2. **Anatomy.** Annotated HTML.
3. **Examples.** 3–6 demos: variants, adaptive behavior, form usage, framework usage.
4. **API.** `::api{tag="..."}`, generated from the manifest.
5. **Styling.** States, parts, timelines, CSS variables and skin tokens.
6. **Accessibility.** Keyboard map, screen-reader notes, APG link.
7. **Platform.** `::tiers{tag="..."}`.
8. **Patterns.** Links to the patterns that use the element.

The writing rules come from `better-writing`: sentence case, buttons start with a verb, no marketing fluff, and plain UI names.
