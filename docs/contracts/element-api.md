# Element API contract

The single source of truth for how every custom element in this repository is defined, built, styled, tested and documented. Read `docs/plan.md` §3 for the reasoning. If this file and the plan disagree, this file wins. `packages/core/README.md` is the maintainer reference for the runtime behind §3.

## 1. Principles (non-negotiable)

- **Headless.** Elements ship behavior, accessibility, state and gesture mechanics only. No colors, borders, radii, shadows, fonts, spacing or layout opinions in element code. Visual design lives in `packages/css/src/skins/<tag>.css`.
- **Extended HTML.** Elements behave like built-ins: reflected attributes, properties, methods and events that mirror native cousins. They are invoked with `commandfor`/`command` and `interestfor`, take part in forms, and work in plain HTML without a build.
- **Enhance native, don't replace it.** If a native element exists (`<dialog>`, `[popover]`, `<select>`, `<input>`, `<ul>`), the author writes it and our element enhances it.
- **Plain UI names.** No brand names in identifiers, files, tokens, CSS layers, events or pattern ids. The only namespace word allowed is `ui` (for example `@layer ui.skins`).
- **Light DOM content belongs to the author.** Elements write on author nodes only what §1.1 allows: never `class`, no `style` beyond an inline `anchor-name`, and no re-parenting, except for the documented exceptions listed there.

### 1.1 Writes on author nodes

| Allowed write | On | Notes |
|---|---|---|
| ARIA states and properties, `id`, `tabindex`, `hidden` | the parts the element manages | missing names, roles and ids are filled in (§7) |
| `data-highlighted` | the active option of a listbox (`useListbox`) | a part state (§3.6) |
| inline `anchor-name` | the anchor, only when implicit anchoring is unavailable (`useAnchor`) | unique and ref-counted; names the author set are kept (§3.10) |

`focusgroup` is never written: `useRovingFocus` hands keys and the tab stop to native `focusgroup` only when the engine supports it and the author already set the attribute. No shipped engine supports it yet, so that path is untested.

Documented exceptions:

| Who | What it does, and why |
|---|---|
| `sortable-list` in `mode="dom"` | Reorders author nodes (opt-in). During a drag, dnd-kit moves nodes with a plain insert, so a dragged item's focus or playing media is not kept mid-drag. `moveBefore()` is used only for the controller's own moves: a drop into an empty list, restoring DOM order after a drop, and the `mode="event"` revert. |
| `sortable-list`, through dnd-kit | During a drag, the Feedback plugin writes temporary inline styles and a `popover` attribute on the dragged item. The Accessibility plugin writes `aria-roledescription`, `aria-describedby` and `tabindex` on handles, plus `role="button"` when a handle isn't a `<button>`. The plan requires `@dnd-kit/dom`, so this can't be avoided. |
| `toast-region` | Moves itself into the topmost open modal, because toasts under a modal would be inert (whatwg/html#10811). |
| live region (`useLiveRegion`) | Moves its own hidden region into the focused modal `<dialog>`, because content outside a modal is inert and never announced. |
| `mini-player` | Moves its children into a Document Picture-in-Picture window and back. |
| `context-menu` | Clones a preview of its target into its own `[data-part=preview]`. |
| `interestfor` polyfill (`webui.dev/polyfills`) | Loaded only where interest invokers are missing. The library adds `interest-source`/`interest-target` classes, an inline `anchor-name`/`position-anchor` pair when none is set, `aria-expanded`, `aria-details` or `aria-describedby` on the invoker, and `role="tooltip"` on the target. |

## 2. Files per element

```
packages/elements/<tag>/
  schema.ts          defineElement(...) call; the schema is the single source of truth
  <Name>.ce.vue      behavior (renderless Vue SFC: <script setup lang="ts">, no visual template)
  mechanics.css      shadow-root mechanics only (imported with ?inline); may be empty
  index.ts           export { <Name> } from './schema'; export default <Name>; the HTMLElementTagNameMap entry
  define.ts          side-effect entry: <Name>.define()
  <tag>.test.ts      Vitest browser-mode tests (see §9)
  README.md          short maintainer notes (anatomy + decisions); user docs live on the website
  playground.html    the element's playground page, a body fragment served at /elements/<tag>/
packages/css/src/skins/<tag>.css        the default look (tokens only), in @layer ui.skins
apps/website/content/elements/<tag>.md  user docs with live demos
registry/items/<id>/                    patterns that use the element: meta.json + HTML + CSS (+ optional JS)
```

- `<Name>` is PascalCase of the tag, for example `sheet-view` → `SheetView`.
- Start an element with `pnpm new:element <tag>`, which copies `packages/elements/_template`. Folders starting with `_` are never built, published or listed.
- Elements are **auto-discovered** by the build, the manifest generator, the autoloader, the playground and the website, so there is no shared list to edit.
- Skins are discovered by the CSS build. Run `node packages/css/scripts/build.mjs` after adding one: it rewrites the generated skins section of `packages/css/src/index.css`, which the playground loads from source.
- The registry build (`node registry/scripts/build.mjs`) publishes patterns as `<id>`, skins as `<tag>-skin`, themes as `<name>-theme` and starters as `<template>-<flavor>`.

## 3. `defineElement(schema)`

```ts
import { defineElement } from '@ui/core'

export const SheetView = defineElement({
  tag: 'sheet-view',
  description: 'Turns a parent <dialog> or [popover] into a draggable sheet with detents.',
  status: 'experimental',                               // 'experimental' | 'stable' (manifest and docs)
  props: {
    detents: { type: String, default: 'medium large' },
    side:    { type: String, default: 'bottom' },      // attribute "side"
    detent:  { type: String, default: '', reflect: false },
  },
  events: {
    detentchange: { detail: '{ detent: string, index: number }', cancelable: false },
  },
  methods: {},                                          // imperative API: { name: { params?, returns?, description? } }, implemented with expose()
  commands: ['--detent', '--expand', '--collapse'],
  states: ['open', 'dragging', 'snapped', 'instant', 'side-*'],   // a trailing * declares a family
  parts: ['backdrop', 'track'],
  slots: [],                                            // named slots in the shadow template, besides the default slot
  timelines: ['--sheet'],
  cssVars: ['--detent-height', '--keyboard-inset'],
  mechanics,                                            // import mechanics from './mechanics.css?inline'
  documentMechanics: '',                                // CSS adopted once per root node (document or shadow root), inside @layer ui.mechanics
  template: ({ el, slot }) => [el('div', { part: 'backdrop' }), el('div', { part: 'track' }), slot()],
  role: undefined,                                      // default ARIA role through ElementInternals
  formAssociated: false,
  activate: 'connect',                                  // 'connect' | 'idle' | 'visible' | 'interest' | 'open'
  component: () => import('./SheetView.ce.vue'),        // any function is treated as a lazy loader
  platform: ['scroll-snap', 'scroll-driven-animations', 'dialog'],   // web-features ids for docs tier badges
  anatomy: [ { part: 'panel', selector: ':scope > :first-element-child', required: true } ],   // also multiple?, description?
})
```

### 3.1 Props

- `type`: `String | Number | Boolean | Object | Array`. Object and Array props are property-only (no attribute).
- The attribute name is the kebab-case of the prop name unless `attribute: 'name' | false`.
- `reflect` defaults to `true` for Boolean props (like `open`) and `false` otherwise.
- **Boolean props** follow boolean-attribute semantics (`open="false"` is still true). The exception is a Boolean prop with `default: true`: it reads `attr="false"` as false and reflects false as `attr="false"` (`dismissible="false"`).
- **Value props** follow input semantics: the `value` attribute is the default and the `value` property is the current value. The element also gets a `defaultValue` property that reflects the `value` attribute, and form reset restores the value from it.
- Accessors are defined **on the prototype** when the class is created, so `'detents' in el` is true before upgrade and before connect. Frameworks such as React 19 then set properties, not attributes.
- Own properties set before upgrade are captured in the constructor, deleted, and replayed through the accessors. A captured property wins over the attribute the element was upgraded with.
- Only prop attributes are observed: `style`, `class`, `data-*`, ARIA and `popover` writes never reach the props.
- Props live in a per-instance `shallowReactive` store that the component reads through `useElement().props`. Writes from the component go through the accessors, so they coerce and reflect.

### 3.2 Lifecycle

| Hook | Behavior |
|---|---|
| constructor | `attachShadow({ mode: 'open' })`, `attachInternals()`, apply `role`, capture pre-upgrade properties. Nothing expensive. |
| `connectedCallback` | build the static shadow template once (DOM APIs only, no `innerHTML`), adopt the shared mechanics sheet (one `CSSStyleSheet` per definition), adopt document mechanics once per root node, then activate according to `activate` |
| activation | `createApp(component)`, `app.config.idPrefix = '<tag>-<n>'`, `app.config.errorHandler` (logs with the tag), `app.provide(ELEMENT_KEY, context)`, `app.mount(shadowRoot)`. Vue inserts the dash after the prefix, so `useId()` returns `<tag>-<n>-<i>`, with `n` unique per instance and stable across remounts. The component is renderless or renders only mechanics nodes. Mount happens once per connection. |
| `disconnectedCallback` | schedule `app.unmount()` on the next microtask **if still disconnected**, so moves survive; host states and host styles are cleared on unmount |
| `connectedMoveCallback` | no-op, so `moveBefore()` keeps state |
| `attributeChangedCallback` | parse the attribute into the props store (never re-render the host) |

The activation triggers are:
- **`connect`:** immediately; synchronously when the component isn't a lazy import.
- **`idle`:** `requestIdleCallback`, with a timeout of 200 ms. Where it's missing, a macrotask with a 10 ms budget.
- **`visible`:** an IntersectionObserver with `rootMargin: 200px`. It needs a rendered box: a closed popover host never intersects, so overlays use `interest` or `open`.
- **`interest`:** the first of `interest`, `pointerenter`, `focusin`, `command` or `beforetoggle` on the host, or pointer or focus on any invoker that targets it (`commandfor`, `interestfor`, `popovertarget`).
- **`open`:** the first `command` or `beforetoggle` event, or `open` becoming true (or already true at connect).

**Queue and replay.** Until the component mounts, the element queues `command`, `beforetoggle`, `toggle`, `interest` and `loseinterest` events (up to 64), form resets and restores, and method calls. After mount it replays them in order to the handlers registered with `onCommand()`, `on()`, `onFormReset()`, `onFormStateRestore()` and `expose()`.
- **Replays after a lazy import can't be canceled.** They arrive after their dispatch ended, so `preventDefault()` has no effect. Components read the current state on mount (for example `host.matches(':popover-open')`) instead of relying on the replayed event.
- A direct (non-lazy) component mounts synchronously and gets the triggering event while it is still dispatching, so `preventDefault()` works there.

**Dev checks** (behind `import.meta.env.DEV`) run when the class is created (schema) and after the component mounts and the document has parsed (anatomy), not at connect. An element that stays dormant never warns.

### 3.3 Context (`useElement()` inside the component)

```ts
interface ElementContext<P> {
  host: HTMLElement                    // the custom element
  root: ShadowRoot
  internals: ElementInternals
  props: P                             // shallowReactive store (read + write)
  part(name: string): HTMLElement      // shadow mechanics node by part name; throws if the template has none
  slotted(name?: string): Ref<Element[]>   // assigned elements of a slot (reactive via slotchange)
  state(name: string, on?: boolean): boolean    // CustomStateSet toggle/query (host :state(name))
  setVar(name: `--${string}`, value: string | null): void  // a custom property in the per-instance :host rule
  hostStyle(property: string, value: string | null): void  // any property in the same :host rule (anchoring uses it)
  dispatch<T>(type: string, init?: { detail?: T, cancelable?: boolean, bubbles?: boolean, composed?: boolean, event?: Event }): boolean
  on(type: string, handler: (event: Event) => void): () => void      // host listener; also gets queued events
  onCommand(command: string, handler: (event: CommandEvent) => void): () => void
  onFormReset(fn: () => void): () => void
  onFormStateRestore(fn: (state: unknown, mode: 'restore' | 'autocomplete') => void): () => void
  setFormValue(value: FormData | string | File | null, state?: unknown): void
  setValidity(flags: ValidityStateFlags, message?: string, anchor?: HTMLElement): void
  expose(methods: Record<string, (...args: any[]) => unknown>): void  // implements schema.methods
  warn(message: string): void          // dev-only console warning prefixed with the tag
}
```

- `dispatch` of a custom name creates a `CustomEvent` that bubbles and is composed. Native names (`toggle`, `beforetoggle`, `input`, `change`, `cancel`, `close`) must be dispatched with the native event class and native flags (pass `event`); without it `dispatch` throws a `TypeError`. **Never use Vue `emit`.**
- `setVar` and `hostStyle` write into one per-instance constructable stylesheet with a single `:host` rule, created lazily and cleared on unmount. Author styles on the element still win. Only discrete values go here, **never per-frame values**: use named timelines or scrub a paused Web Animation instead. How the rule is written is in §3.9.
- `on(type, fn)` listens on the host until unmount. For `command`, `beforetoggle`, `toggle`, `interest` and `loseinterest` it also receives the events queued before activation (§3.2), which makes it the only way to handle queued events other than commands.
- `expose(methods)` implements the methods declared in `schema.methods` while the component is mounted. A call on a dormant element activates it. It returns the implementation's result when the component is mounted (or mounts synchronously) and a promise while a lazy import loads. A call on a disconnected element throws `InvalidStateError`.
- Handlers registered inside a component are removed when it unmounts. `on`, `onCommand` and the form handlers also return a remover.

### 3.4 Commands (spec-accurate)

- A `command` event reaches any element for custom commands (`--name`) and for `toggle-popover`, `show-popover` and `hide-popover`. The spec only dispatches `show-modal`, `close` and `request-close` to `<dialog>`.
- Popover-host elements (`popover` attribute on the host) get popover behavior natively and only observe `beforetoggle`/`toggle`.
- Element verbs are custom: `--detent`, `--expand`, `--collapse`, `--next`, `--prev`, `--go`, `--toast`, `--dismiss`, `--clear`, `--push`, `--back`, `--jump`, `--close`. Arguments come from `data-*` on `event.source`.
- Elements keep `aria-expanded`, `aria-current` and `aria-disabled` in sync on the invokers they know about.

### 3.5 Events

- Custom event names are lowercase with no separators (`detentchange`, `slidechange`, `reorder`, `select`, `search`, `toastclose`, `inviewchange`, `action`). They bubble and are composed.
- Intent events are cancelable and carry `detail.reason`: `escape`, `outside`, `focus` (focus left the element, from `useDismiss` with `focusOut`), `swipe`, `command`, `timeout`.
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

- `static tag`, `static schema`, `static observedAttributes`, `static formAssociated`, and `static define(tag = schema.tag, registry = customElements)`, guarded with `registry.get(tag)`. Defining the same class under a second tag registers a subclass, because a constructor can be registered only once per registry.
- **Form-associated classes** (`formAssociated: true`) get native-like members unless a prop already uses the name: `form`, `labels`, `validity`, `validationMessage`, `willValidate`, `type` (the tag), `name` (reflects the attribute), `checkValidity()` and `reportValidity()`. The `disabled` attribute and disabled fieldsets work natively.
- A `value` prop adds `defaultValue` (§3.1); declared `methods` become prototype methods (§3.3).
- For precise method types, extend the class: `export class ToastRegion extends defineElement({…}) { … }`. **A subclass must not declare class fields named like props:** a field becomes an own property that hides the reactive prototype accessor. The runtime can't detect this.
- Every element class exports a `HTMLElementTagNameMap` augmentation from `index.ts`.

### 3.9 Style writes

- **Never change a value in place inside an adopted constructed stylesheet.** WebKit (26.6) doesn't restyle when an existing property of a rule in an adopted sheet changes value through `rule.style.setProperty()` or `cssText`; adding or removing a property does restyle.
- So every discrete write rebuilds the sheet text with `replaceSync()`. `setVar` and `hostStyle` do this (they validate the value through a detached declaration first). Any other adopted sheet an element or controller mutates, such as a document-scoped anchoring rule (§3.10), must do the same.
- CSS reaches the page only through constructable stylesheets: no `<style>` elements, no `style` attribute and no `cssText` writes, so a strict `style-src` needs no exemption. Single-property CSSOM writes, such as the inline `anchor-name` (`style.setProperty()`), are allowed by CSP.

### 3.10 Anchoring

Anchor names are tree-scoped. A named `position-anchor` written into a shadow `:host` rule never resolves an `anchor-name` on a light-DOM node; Chromium 153, Firefox 155 and WebKit 26.6 agree.

1. **Prefer implicit anchoring.** Open the element with `showPopover({ source: anchor })` when opening it programmatically, or through a declared invoker. `useAnchor` then writes `position-anchor: auto`, which works from `:host`.
2. **Explicit names** go through a document-scoped rule: a document-level adopted sheet with a rule keyed by a unique `:state()` of the host, for example `:state(anchor-3) { position-anchor: --anchor-3 }` (declare the family in `states`, e.g. `'anchor-*'`). `hostStyle()` doesn't do this for you; it always writes the `:host` rule.
3. The anchor's own name is the inline `anchor-name` from §1.1.

`packages/core/test/controllers/overlay/anchor.test.ts` shows both patterns.

## 4. Shared controllers (`@ui/core`)

Controllers are plain functions used inside `<script setup>`. They take explicit elements, refs or getters, use Vue reactivity, and clean up with `onScopeDispose`. They never reach into another element's internals.

| Controller | Signature (abridged) | Purpose |
|---|---|---|
| `usePresence(el, open, { onState })` | `{ present, state }` | enter via `@starting-style`: `starting` lasts exactly one rendered frame; exit waits for the finite running animations in the subtree (none: immediate); interruptible; nothing animates when open at setup |
| `useDismiss(el, { onDismiss(reason, event), escape, outside, closeWatcher, focusOut, ignore })` | `{ isTopmost() }` | Esc, outside press, CloseWatcher, focus leaving (opt-in); only the topmost layer that handles it; touch outside-presses wait for `pointerup`, so scrolling doesn't dismiss; invokers count as inside. Reasons: `escape`, `outside`, `focus` |
| layer stack | `openLayers`, `topLayer()`, `addLayer()`, `isInsideLayer()` | read-only helpers behind `useDismiss` |
| `useAnchor(floating, anchor, { setStyle, placement, offset, flip, matchWidth, implicit, onSide })` | `{ side, align, supported, update() }` | placement → `position-area`, flip fallbacks and the facing margin; `matchWidth` → `anchor-size(inline)`; writes `--transform-origin` (frozen while the box animates), `--anchor-width` and `--available-height` through `setStyle`; implicit anchors, otherwise a unique `anchor-name` (§3.10); `supported` is false without anchor positioning |
| `useAdaptive(query)` | `Ref<boolean>` | `matchMedia` as a ref |
| `useRovingFocus(container, items, { orientation, loop, rtl, homeEnd, skip, onFocusChange })` | `{ active, focus(i) }` | arrows, Home/End, wrap, orientation, RTL; native `focusgroup` only as §1.1 describes |
| `useTypeahead(items, getLabel, { timeout })` | `{ onKey(e), reset() }` | type-to-select with a 500 ms buffer |
| `useListbox({ items, getValue, getLabel, filter, multiple, … })` | `{ query, filtered, active, selected, move, highlight, select, toggle, clear, bindActiveDescendant, … }` | active descendant (`data-highlighted`), selection, filtering (`contains`, `startswith`, `fuzzy`) and ranking |
| `useLiveRegion()` | `{ announce(msg, politeness), clear() }` | one polite `status` and one `alert` region per document; a burst speaks only its last message; follows focus into a modal (§1.1) |
| `useHotkeys(map, opts)` | — | shortcut registry; also used by `webui.dev/hotkeys` (`aria-keyshortcuts`) |
| `useLongPress(el, { onLongPress, delay, tolerance })` | `{ pressing }` | touch long-press (500 ms, 10 px tolerance); suppresses callout and selection |
| `useSnapEngine(scroller, { targets, axis, onChange, resnapOnResize })` | `{ index, snapTo(i, { instant }), sync, indexAt, positions, velocity, stop }` | the resting target is read from geometry when scrolling settles (`scrollend`, or a debounce); `scrollsnapchange` is trusted only when it matches; re-snaps on resize; `snapTo` is instant under reduced motion |
| `usePointerDrag(el, { axis, filter, threshold, scroll, onStart, onMove, onEnd })` | `{ dragging, cancel, stop }` | a 10 px direction lock, then pointer capture; one pointer; release velocity and projection; suppresses the click after a drag and text selection outside editable fields; `scroll` makes a scroller follow the mouse 1:1 (mouse only by default) |
| `createScrub(el, keyframes, opts)` | `{ animation, value, progress(p), release({ to, velocity, spring }), cancel() }` | scrubs a paused Web Animation (never the style attribute); the release plays a spring `linear()` that starts at the release velocity and can be grabbed mid-flight; instant under reduced motion |
| `useScrollState(scroller, { start, end, axis, threshold })` | `{ atStart, atEnd, overflow, direction, scrolling, stop }` | edges from IntersectionObserver sentinels (shadow nodes work); direction flips after 8 px |
| `useScrollScrub(el, { source, axis, timeline, subtree, filter })` | `{ active, refresh(), stop }` | does nothing where scroll-driven animations exist; elsewhere scrubs the element's own CSS animations from Motion `scroll()` |
| `useKeyboardInset()` | `Ref<number>` | VirtualKeyboard geometry only when the app opted into `overlaysContent`, otherwise `visualViewport` (pinch zoom ignored) |
| `useViewTransition()` | `{ run(update, { scope, types, morph }), running }` | element-scoped → document → instant; instant under reduced motion; restores focus |
| `useReducedMotion()` | `Ref<boolean>` | `matchMedia('(prefers-reduced-motion: reduce)')` |
| `useSortable(list, { items, handle, group, mode, onReorder, announcements })` | `{ stop }` | `@dnd-kit/dom`: pointer, touch and keyboard; one manager per group (empty lists receive items); position announcements; `mode: 'event'` puts the DOM back and only reports the order |
| gesture maths (`controllers/gesture.ts`) | `VelocityTracker`, `velocity()`, `project(v, d = 0.998)`, `rubberband(o, dim, c = 0.55)`, `resist()`, `directionLock()`, `isFlick()`, `shouldCommit()`, `nearest()`, `restingIndex()` | shared maths: a flick over 0.11 px/ms decides by its direction, a slow release by distance |

### 4.1 Gesture and scroll rules

- **Mouse drag on a snap scroller** (`usePointerDrag` with `scroll`): turn scroll snapping off while dragging, through a `dragging` state and mechanics CSS. Browsers re-snap on every `scrollTop` write otherwise.
  - Release: `snapTo(indexAt(position − projection))`, then clear `dragging` on `scrollend`.
  - Rubber-banding past the edges can't go through `scrollTop`: use `resist()` with `createScrub`.
- **Springs:** `createScrub` releases with `SPRING_DEFAULT` (`{ duration: 0.4, bounce: 0 }`); the caller passes `SPRING_RELEASE` (`{ duration: 0.5, bounce: 0.2 }`) only after a flick. Durations are perceptual, as in the CSS spring tokens (DESIGN.md).
- **Writing modes:** the snap engine and scroll state support right-to-left inline axes, not vertical writing modes.
- **Scroll-scrub fallback:**
  - a nested `source` needs a non-static `position` for view progress (Motion measures offsets);
  - scroll-bound CSS animations declare a fill mode (`both`): without scroll timelines `animation-duration: auto` resolves to 0, and an unfilled animation finishes before the fallback can find it.
- **Heavy libraries:** elements load `motion` and `@dnd-kit/dom` lazily (§11).

## 5. Modules exported from the package

- `webui.dev/transitions`: `transition(update, { scope?, types?, morph?: [from, to] })` and `morph(from, to, update, options?)`, where `to` may be a function that runs after the update. Both return `{ updateCallbackDone, ready, finished, skipTransition() }`. Element-scoped → document → instant; types are feature-detected; focus the update dropped is restored. It doesn't import Vue.
- `webui.dev/hotkeys`: `init({ root?, apple? })` (idempotent, returns a destroy function), `destroy()`, `formatShortcut`, `parseShortcut(s)`, `matchesShortcut`, `isApplePlatform`. It activates any element with `aria-keyshortcuts` on that shortcut and skips disabled, hidden and inert elements and anything outside the focused modal. `Meta` maps to Ctrl off Apple platforms; the display is platform-aware (⌘ on Apple).
- `webui.dev/polyfills`: each polyfill is a lazy chunk loaded only where the feature is missing:
  - `interestfor`;
  - `dialog-closedby-polyfill`;
  - `invokers-polyfill` (only when `commandForElement` is missing);
  - `CloseWatcherShim`: Escape only (DESIGN.md).

  `ready` starts loading on import and resolves with a `native | polyfill | error` report per polyfill; it never rejects. `loadPolyfills()` and `missing()` are exported too.

## 6. Motion rules for skins and components

The values come from `DESIGN.md`:
- Curves: `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`, `--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)`, `--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1)`. Never `ease-in`.
- Durations: hover color 150 ms, press 160 ms, tooltip 125 ms, menu/popover 200 ms, modal 250 ms, sheet 500 ms, toast 400 ms. Exit is faster than enter.
- Springs: `--spring-default` and `--spring-release` are `linear()` curves; always pair each with its `--spring-*-duration` (750 and 900 ms, settle included).
- Enter from `scale(0.95)` plus opacity, never `scale(0)`. Popovers use `transform-origin: var(--transform-origin)`; modals stay centered.
- Transitions, not keyframes, for anything that can be re-triggered.
- No animation for keyboard-initiated actions or for UI used 100+ times a day (for example the command palette).
- All motion is authored under `@media (prefers-reduced-motion: no-preference)`. Under `reduce`, use crossfades; focus and press feedback stay.
- Hover motion is gated by `@media (hover: hover) and (pointer: fine)`.
- Nothing animates on first paint (`:state(instant)` for elements that are open at load).

## 7. Accessibility baseline

- Follow the APG pattern named in the element's README.
- Visible focus, target sizes (24 px minimum, 44 px on touch via a hit-area pseudo-element in the skin), no pointer-only paths, and WCAG 2.5.7 alternatives for every drag.
- Names: elements fill in missing `aria-*` and `id`s and warn in dev about invalid anatomy (§3.2).
- Live regions: one stable region, polite by default.
- Across the shadow boundary, use ARIA element reflection (`ariaLabelledByElements`, `ariaDescribedByElements`), never IDREFs into the shadow root.

## 8. Skins (`packages/css/src/skins/<tag>.css`)

- `@layer ui.skins { … }`, selectors on the tag, `:state()`, ARIA and `::part()`, with `:where()` where specificity must stay low. The build fails on a style rule outside the layer.
- Tokens only (see `docs/contracts/tokens.md`); no raw colors except `transparent` and `currentColor`, and system colors only inside `@media (forced-colors: active)`. Pair each solid fill with its own text token (`--color-text-on-danger` on `--color-danger-solid`).
- Keyframes are named after the tag (`sheet-view-…`).
- Cover every state: rest, hover (gated), active, focus-visible, disabled, invalid, loading, open, starting, ending, dragging, reduced motion, forced colors, dark, RTL.
- Forced colors: state cues use text or border tokens or system colors, never the solid tokens (DESIGN.md); surfaces add a real border because shadows vanish.
- Top-layer exits (`display` and `overlay` with `allow-discrete`) go under `@supports (overlay: auto)`.
- Add `:not(:defined)` placeholder rules that approximate the final layout. They must be scoped to the tag.

## 9. Tests (`<tag>.test.ts`, Vitest browser mode)

- Import `../<tag>/define` and render fixture HTML with `render()` from `@ui/test/fixture` (containers are removed after each test). Use `page`/`userEvent` from `vitest/browser` and `expect.element` locators.
- Each test file runs in two projects, `elements (native)` and `elements (polyfill)` (native APIs removed, `webui.dev/polyfills` loaded), on Chromium, Firefox and WebKit.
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
  - axe via `@ui/test/axe` (`await expectNoA11yViolations(container)`).
- **Gestures.** Vitest 5's `vitest/browser` has no `page.mouse`. Drive real input with `@ui/test/gestures` (`drag`, `swipe` with CDP touch on Chromium, `wheel`, `longPress`), with `userEvent.dragAndDrop(el, el, { sourcePosition, targetPosition, steps })`, or with dispatched pointer events.
- **Firefox and real input.** Firefox drops some real Playwright input to test pages that run in parallel, so it runs one file at a time (`fileParallelism: false` in `tooling/test/config.ts`). Prefer dispatched events when a test doesn't need trusted input; keep trusted input (for example CloseWatcher close requests) with `retry: 2`.
- **Snap assertions** wait for `scrollend` (`scrollEnd()` from `@ui/test/gestures`, or `expect.poll`), never a fixed timeout.
- **Reduced motion and other media.** JS paths stub `matchMedia`. CSS paths use an `emulateMedia` server command: Chromium through CDP (the only engine that also emulates a coarse pointer and reduced transparency), the others through Playwright's `emulateMedia()`. Playwright's Firefox doesn't restyle a live page after it, so re-adopt fresh stylesheets.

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

## 11. Budgets (gzip, CDN build)

`pnpm size` enforces them: `.size-limit.json` for shared chunks and modules, `tooling/scripts/size.mjs` per element. The module budgets were set during the foundation; M0 confirms all of them.

| Item | Budget |
|---|---|
| Vue runtime chunk | ≤ 27 kB |
| element runtime chunk (`@ui/core`) | ≤ 8 kB |
| autoloader | ≤ 1 kB |
| polyfill loader, before any polyfill loads | ≤ 2 kB |
| `webui.dev/transitions` | ≤ 2 kB |
| `webui.dev/hotkeys` | ≤ 3 kB |
| motion chunk | ≤ 20 kB |
| drag and drop chunk (`sortable-list` extra) | ≤ 40 kB |
| element code | ≤ 5 kB, or ≤ 12 kB for complex elements (listed in `tooling/scripts/size.mjs`, since the schema has no field for it) |
| first element on a page, all-in | ≤ 35 kB (`sortable-list`: 75 kB with its drag and drop chunk) |
| 1,000 dormant `interest` elements | ≤ 50 ms to connect at 4× CPU throttle |

The template element already costs 33.6 kB of the 35 kB first-element budget, so an element that needs `motion` or `@dnd-kit/dom` must load them lazily.
