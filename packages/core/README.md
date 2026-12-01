# @ui/core: element runtime

`defineElement()` turns a schema into a native custom element class. The class owns attributes, properties, states, commands, forms and a static shadow template. A Vue component (`<script setup>`, renderless) powers the behavior and mounts lazily into the shadow root when the element activates.

The contract lives in `docs/contracts/element-api.md` §3. This file is the reference for element authors.

## Quick start

```ts
// packages/elements/sheet-view/schema.ts
import { defineElement, type PropType } from '@ui/core'
import mechanics from './mechanics.css?inline'

export const SheetView = defineElement({
  tag: 'sheet-view',
  description: 'Turns a parent <dialog> or [popover] into a draggable sheet with detents.',
  props: {
    detents: { type: String, default: 'medium large' },
    side: { type: String as PropType<'top' | 'bottom' | 'start' | 'end'>, default: 'bottom' },
    detent: { type: String, default: '', reflect: true },
    dismissible: { type: Boolean, default: true },
  },
  events: { detentchange: { detail: '{ detent: string, index: number }' } },
  commands: ['--detent', '--expand', '--collapse'],
  states: ['open', 'dragging', 'snapped', 'instant', 'side-*'],
  parts: ['backdrop', 'track'],
  cssVars: ['--detent-height'],
  mechanics,
  template: ({ el, slot }) => [el('div', { part: 'backdrop' }), el('div', { part: 'track' }, slot())],
  activate: 'open',
  component: () => import('./behavior'),
})

declare global {
  interface HTMLElementTagNameMap {
    'sheet-view': InstanceType<typeof SheetView>
  }
}
```

```ts
// behavior.ts: the setup the element runs when it activates
import { useElement } from '@ui/core'
import type { SheetView } from './schema'

export default function setup() {
  const { props, dispatch, onCommand } = useElement<typeof SheetView>()

  onCommand('--expand', () => {
    props.detent = 'large' // coerces and reflects, like a property write
    dispatch('detentchange', { detail: { detent: 'large', index: 1 } })
  })
}
```

```ts
// index.ts
export { SheetView } from './schema'
export default SheetView
// define.ts
import { SheetView } from './schema'
SheetView.define()
```

## Schema

| Field | Type | Notes |
|---|---|---|
| `tag` | `` `${string}-${string}` `` | Default tag for `define()`. |
| `description`, `status` | `string`, `'experimental' \| 'stable'` | Manifest and docs. |
| `props` | `Record<string, PropDefinition>` | See [Props](#props). |
| `events` | `Record<string, { detail?, cancelable?, bubbles?, description? }>` | `detail` is TypeScript source text for the manifest. |
| `methods` | `Record<string, { description?, params?, returns? }>` | Generated prototype methods; see [Methods](#methods). |
| `commands` | `string[]` | Custom commands (`--name`) the element handles. |
| `states` | `string[]` | Host `:state()` names. `side-*` declares a family. |
| `parts`, `slots` | `string[]` | Shadow mechanics nodes and named slots. |
| `timelines`, `cssVars` | `` `--${string}`[] `` | Named timelines and discrete CSS variables. |
| `mechanics` | `string` | Shadow mechanics CSS, usually `import mechanics from './mechanics.css?inline'`. One constructable sheet per definition. |
| `documentMechanics` | `string` | CSS adopted once per document (or shadow root) inside `@layer ui.mechanics`. |
| `template` | `({ el, slot }) => Node \| Node[]` | Static shadow template. Defaults to `[slot()]`. |
| `role` | `string` | Default ARIA role through `ElementInternals`. |
| `formAssociated` | `boolean` | Makes the element a form control. See [Forms](#forms). |
| `activate` | `'connect' \| 'idle' \| 'visible' \| 'interest' \| 'open'` | When the component mounts. Defaults to `'connect'`. |
| `component` | `() => import('./behavior')` (or a renderless SFC not yet migrated) | A function is always treated as a lazy loader. |
| `platform` | `string[]` | web-features ids for the docs tier badges. |
| `anatomy` | `{ part, selector, required?, multiple?, description? }[]` | Dev-only checks of the author's light DOM. |

### Template helpers

- `el(tag, attributes?, ...children)` creates an element with `setAttribute` and appends children; strings become text nodes. `true` sets an empty attribute; `false`, `null` and `undefined` skip it. Inline event handler attributes (`onclick`) throw.
- `slot(name?, attributes?)` creates the default slot or a named one.

The template is built once per definition and cloned into every instance on first connect. It never uses `innerHTML`.

## Props

```ts
props: {
  open: { type: Boolean },                                     // attribute "open", reflects
  dismissible: { type: Boolean, default: true },               // dismissible="false" turns it off
  detents: { type: String, default: 'medium large' },          // attribute "detents", no reflection
  matchWidth: { type: Boolean, reflect: false },               // attribute "match-width"
  closeLabel: { type: String, attribute: 'label-close' },      // custom attribute name
  secret: { type: String, attribute: false },                  // property only
  index: { type: Number, default: 0 },                         // invalid numbers fall back to the default
  items: { type: Array, default: () => [] },                   // property only, per-instance default
  config: { type: Object as PropType<Config> },                // property only, null by default
}
```

- **Accessors live on the prototype**, created with the class, so `'open' in el` is true before connect, and frameworks (React 19, Vue, Svelte) set properties.
- **Attribute names** are the kebab-case prop name unless `attribute` says otherwise. Object and Array props have no attribute.
- **Reflection** defaults to `true` for Boolean props and `false` otherwise. Setting a reflecting String or Number prop to `null` removes the attribute.
- **Boolean props** follow boolean-attribute semantics (`open="false"` is still true). A Boolean prop with `default: true` reads `attr="false"` as false and reflects `false` as `attr="false"`.
- **Defaults** when omitted: `''`, `0`, `false`, and `null` for Object and Array props.
- **Value props** follow input semantics: a prop named `value` (with an attribute, not reflecting) takes its default from the `value` attribute until the value is set by property or by the component. The element also gets a `defaultValue` property that reflects the `value` attribute, and form reset restores the value from it.
- **Before upgrade:** own properties set on the element before its definition loaded are captured in the constructor, deleted and replayed through the accessors. A captured property wins over the attribute the element was upgraded with. Attribute reflection of replayed props waits until the upgrade finishes.
- **The store** is a per-instance `shallowReactive` object. Components read it through `useElement().props`. Writes from the component go through the accessors, so they coerce, reflect and mark the value dirty. Mutating an array in place does not trigger updates: assign a new array.
- Only prop attributes are observed: `style`, `class`, `data-*`, ARIA and `popover` writes never reach the props or re-run setup.

## Lifecycle

| Step | Behavior |
|---|---|
| constructor | `attachShadow({ mode: 'open' })`, `attachInternals()`, the schema `role`, the props store, pre-upgrade capture. |
| first `connectedCallback` | Clones the static template, adopts the shared mechanics sheet, adds the host listeners that route and queue events. |
| every `connectedCallback` | Adopts `documentMechanics` into the root node (once per root), then schedules activation. |
| activation | Runs the behavior's setup in a detached effect scope with the element context current (no Vue app, no renderer). Setup errors are logged as `[tag] setup function`. Queued work is replayed right after mount. |
| `disconnectedCallback` | Cancels pending activation and calls `hostDisconnected` on controllers. On the next microtask, if still disconnected, stops the behavior's scope and clears host states and host styles. Removing and inserting in the same task keeps the behavior. |
| `connectedMoveCallback` | Keeps the behavior, adopts the document mechanics in the new root and runs `onReconnect('move')`, so `moveBefore()` preserves state. |
| `attributeChangedCallback` | Parses the attribute into the store. It never re-renders the host. |

`useId()` (from `@ui/core`) inside a setup returns `<tag>-<n>-<i>`: `n` is unique per instance and stable across remounts, and `i` restarts each mount.

A renderless SFC that isn't migrated yet runs the same way: its compiled `setup()` is called without a component instance. Vue's component APIs (`onMounted`, `inject`, Vue's own `useId`) are therefore unavailable; use `onScopeDispose`, `useElement()` and `useId()` from `@ui/core`.

## Activation

| Policy | Mounts on |
|---|---|
| `connect` | Connect, synchronously when the component is not a lazy import. |
| `idle` | `requestIdleCallback` with a 200 ms timeout. Without it (WebKit), a macrotask with a 10 ms budget. |
| `visible` | One shared `IntersectionObserver` with `rootMargin: 200px`. |
| `interest` | `interest` on the host, pointer or focus entering the host, or pointer or focus on an invoker that targets it (`commandfor`, `interestfor`, `popovertarget`). One delegated document listener serves every dormant element. |
| `open` | The `open` prop becoming true (or already true at connect). |

For every lazy policy, `command` and `beforetoggle` on the host also activate the element. `visible` needs a rendered box: a closed popover host (`display: none`) never intersects, so use `interest` or `open` for overlays.

**Queue and replay.** Until the component has mounted, the element queues `command`, `beforetoggle`, `toggle`, `interest` and `loseinterest` events (up to 64), form resets and restores, and method calls. After mount it replays them in order to the handlers registered with `onCommand()`, `on()`, `onFormReset()`, `onFormStateRestore()` and `expose()`. When the mount is synchronous (a direct component), the triggering event is delivered while it is still dispatching, so `preventDefault()` works. Replays after a lazy import arrive after dispatch, so `preventDefault()` has no effect there: read the current state on mount instead (for example `host.matches(':popover-open')`).

## Context: `useElement()`

```ts
const context = useElement<typeof SheetView>() // or useElement<{ open: boolean }>()
```

| Member | Behavior |
|---|---|
| `host`, `root`, `internals` | The element, its open shadow root and its `ElementInternals`. |
| `props` | The props store. Reads are reactive; writes coerce and reflect. |
| `part(name)` | A shadow mechanics node by `part` name. Throws if the template has none. |
| `slotted(name?)` | `Ref<Element[]>` of a slot's assigned elements (flattened), updated on `slotchange`. No name means the default slot. |
| `state(name, on?)` | Reads, or sets when `on` is given, the host `:state(name)` via `CustomStateSet`. States are never mirrored to attributes. |
| `setVar(name, value)` | Writes a `--custom-property` into the per-instance `:host` rule. `null` removes it. Discrete values only, never per frame. |
| `hostStyle(property, value)` | Writes any property into the same `:host` rule (anchoring uses it for `position-anchor`, `position-area`). Author styles on the element still win. |
| `dispatch(type, init?)` | Custom names become `CustomEvent`s that bubble and are composed (`cancelable` is opt-in). Returns `false` if canceled. Native names (`toggle`, `beforetoggle`, `input`, `change`, `cancel`, `close`, …) throw unless you pass the native event: `dispatch('toggle', { event: new ToggleEvent('toggle', { oldState, newState }) })`. Never use Vue `emit`. |
| `on(type, handler)` | Listens on the host until unmount. For `command`, `beforetoggle`, `toggle`, `interest` and `loseinterest`, it also receives the events queued before activation. Returns a remover. |
| `onCommand(command, handler)` | Handles one command (`--name`, or `toggle-popover` / `show-popover` / `hide-popover` on popover hosts). Arguments come from `data-*` on `event.source`. Returns a remover. |
| `onFormReset(fn)`, `onFormStateRestore(fn)` | Form callbacks. `state` is decoded (see [Forms](#forms)). |
| `setFormValue(value, state?)`, `setValidity(flags, message?, anchor?)` | `ElementInternals` pass-throughs for form-associated elements. |
| `expose(methods)` | Implements the methods declared in `schema.methods` for this mount. |
| `warn(message)` | Dev-only `console.warn` prefixed with `[tag]`. |

Handlers registered inside a component are removed when it unmounts. A throwing handler is reported with `reportError()` and the other handlers still run.

## Commands and events

- A real `<button commandfor="id" command="--expand">` dispatches `command` on the host (invoker commands are Baseline in all three engines). Declare the verbs in `commands`.
- Custom event names are lowercase with no separators. Intent events are cancelable and carry `detail.reason`.
- Never re-dispatch native events that already bubble out of author controls.

## Styling hooks

- **Mechanics** (`schema.mechanics`) is one constructable sheet per definition, adopted by every shadow root. Any outer author rule beats `:host` rules.
- **Host styles** (`setVar`, `hostStyle`) go into one lazily created per-instance sheet with a single `:host` rule. Values are validated through a detached CSSOM declaration, then the rule is replaced, because WebKit does not restyle when a value changes in place inside an adopted sheet. They are cleared on unmount.
- **States**: `:state(open)` from outside, `:host(:state(open))` in mechanics.

## Forms

With `formAssociated: true` the class gets `static formAssociated = true` and native-like members unless a prop already uses the name: `form`, `labels`, `validity`, `validationMessage`, `willValidate`, `type` (the tag), `name` (reflects the attribute), `checkValidity()` and `reportValidity()`. The `disabled` attribute and disabled fieldsets work natively (`:disabled`, excluded from form data).

- `setFormValue(value, state)` stores `File | string | FormData | null` state as is. Any other state is stored as tagged JSON and decoded before `onFormStateRestore` handlers see it.
- Form reset restores a `value` prop from its attribute, clears the dirty flag, then runs `onFormReset` handlers.

## Methods

Elements with an imperative API declare it in the schema and implement it in the component:

```ts
methods: { show: { params: '(options: ToastOptions)', returns: 'string' } }
// in the component
expose({ show: (options) => queue.add(options) })
```

A call activates a dormant element. It returns the implementation's result when the component is mounted (or mounts synchronously), and a promise when a lazy import is still loading. A disconnected element throws `InvalidStateError`. For precise types, or for methods that need no component, extend the class: `export class ToastRegion extends defineElement({…}) { … }`. A subclass must not declare class fields named like props: a field becomes an own property that hides the reactive accessor.

## Static members

- `tag`, `schema`, `observedAttributes`, `formAssociated`.
- `define(tag = schema.tag, registry = customElements)`: defines once, guarded by `registry.get(tag)`. Defining the same class under a second name registers a subclass, because a constructor can be registered only once per registry.

## Types

- `PropType<T>` narrows a prop: `side: { type: String as PropType<'top' | 'bottom'>, default: 'bottom' }`.
- `PropsOf<typeof SheetView>` is the props type; `InstanceType<typeof SheetView>` is the element type with typed props, `defaultValue` for value props, form members and declared methods.
- `useElement<typeof SheetView>()` types `context.props` from the schema.
- Export the tag map augmentation from each element's `index.ts` or `schema.ts`:

```ts
declare global {
  interface HTMLElementTagNameMap {
    'sheet-view': InstanceType<typeof SheetView>
  }
}
```

## Dev checks

Behind `import.meta.env.DEV` (dropped from production builds):

- schema checks when the class is created: tag name, props that shadow native `HTMLElement` members, event names, command names, CSS variable names;
- anatomy: after the component mounts and the document has parsed, each `anatomy` entry is queried against the host (`:scope` is the host); missing required parts and duplicates of `multiple: false` parts are reported;
- one warning per definition for undeclared states, events, commands and methods used through the context.

`defineElement()` touches no DOM API and no `import.meta.env` without a DOM, so tools and SSR can import schemas in Node.

## Tests

```sh
pnpm exec vitest run --config packages/core/vitest.config.ts packages/core/test/runtime
pnpm exec vue-tsc --noEmit -p packages/core/tsconfig.json
```

Browser mode with Playwright on Chromium, Firefox and WebKit. `test/runtime/` is the contract suite for the runtime; fixture components live in `test/runtime/fixtures/`.
