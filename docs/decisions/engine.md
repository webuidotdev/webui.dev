# Decision: the element engine

**Status:** decided 2026-11-10 (`docs/plan.md` §3.4); spike done the same day.
**Decision:**
- Keep our own `defineElement` class.
- Drop Vue's renderer: behaviors run in an effect scope the element owns, with no Vue app.
- Keep `@vue/reactivity`.
- Make Lit's `ReactiveController` protocol the public behavior contract.

## Why the renderer had to go

No element rendered anything:
- all 18 `*.ce.vue` files were `<script setup>` with no `<template>`;
- the schema gave them a no-op render function.

What behaviors took from Vue was reactivity (`ref`, `computed`, `watch`, effect scopes) plus four component-level APIs: `inject` (the element context), `useId`, `getCurrentInstance` (one check in `listbox`) and `nextTick`.

Yet `define-element.ts` imported `createApp`, so every element shipped Vue's whole runtime on its eager path, before anyone interacted with it.

## What changed

- **`packages/core/src/reactivity.ts`** re-exports `@vue/reactivity` and adds the two things a renderer used to provide:
  - Vue's `flush` timing for `watch`: `pre` (the default) and `post` callbacks run in a microtask, `pre` first; `sync` runs at once; first runs are synchronous;
  - `nextTick`.
  It mirrors `@vue/runtime-core`'s `doWatch`, including error reporting and the recursion limit.
- **`define-element.ts`** runs the behavior's setup in a detached `effectScope` instead of `createApp(...).mount()`:
  - a `behavior.ts` default export is called directly;
  - an SFC not yet migrated has its compiled `setup()` called without a component instance.

  Unmounting stops the scope.
- **`context.ts`:**
  - `useElement()` reads a module-level "current mount" set around setup, instead of `inject`;
  - `useId()` keeps Vue's format, `<tag>-<n>-<i>`;
  - `inElement()` replaces the `getCurrentInstance()` check.
- **Every behavior** (core controllers and element behaviors) imports reactivity from the facade instead of `vue`.
- **`hint-popover` and `sheet-view`** are now `behavior.ts`; the other 15 still run their SFC's setup the same way until Phase 1 converts them.
- **`controllers/host.ts`:**
  - the `ReactiveController` / `ReactiveControllerHost` types;
  - `UIElement` implements the host;
  - the `ControllerHost` mixin for authors' own custom elements;
  - `ScopeController`, which runs a composable while its host is connected.

  Tests run the same controller in an element from `defineElement()`, in a mixin element and in a real `LitElement`.

## Measurements (CDN build, min + gzip, `pnpm size`)

| | Before | After |
|---|---|---|
| Vue / reactivity chunk | 21.7 kB | **6.26 kB** |
| Element runtime chunk | 7.1 kB | 7.82 kB (scheduler + controller host) |
| Eager path, per element | 30.4–31.9 kB | **15.8–17.2 kB** |
| Eager path, `context-menu` | 35.58 kB | **19.91 kB** |
| All-in (eager + first interaction), e.g. `sheet-view` | 50.61 kB | 35.92 kB |

Every element's eager path fell by about 14.6 kB. The budgets were tightened to lock the gain in: eager path ≤ 18 kB (`context-menu` ≤ 21 kB), reactivity chunk ≤ 7 kB.

**Reactivity library** (the same API surface, bundled alone with esbuild):

| | min | gzip |
|---|---|---|
| `@vue/reactivity` (computed, effectScope, refs, shallowReactive, readonly, toRaw, toValue, watch, scopes) | 17.5 kB | 6.7 kB |
| alien-signals 3.2.1 + a minimal watch shim | 5.0 kB | 1.9 kB |

alien-signals would save about 4.8 kB more, but:
- every behavior would move from `.value` refs to signal calls;
- refs, `shallowReactive` (the props store), `readonly`, `toRaw` and watch's deep, multi-source and cleanup semantics would need re-implementing.

It stays a later option behind the same facade (`tooling/roadmap.ts`, `lighter-reactivity`).

## Alternatives rejected

- **Build on `LitElement`.** `defineElement` already does what `ReactiveElement` doesn't:
  - property capture across upgrades;
  - form association;
  - lazy activation;
  - replaying calls made before mount.

  Lit's templating would go unused in renderless, light-DOM elements. Lit interop comes from its controller protocol instead.
- **Vue 3.6 Vapor.** It saves nothing for renderless code: `@vue/runtime-vapor` still imports runtime-core's app API, scheduler and instance internals. Its `getCurrentInstance()` returns null.
- **Keep Vue.** It costs about 15 kB on every page that uses one element.

## Verified

- Core: all suites in Chromium, Firefox and WebKit, including the three host tests.
- Elements: every suite passes in Chromium, native and polyfill. `hint-popover` and `sheet-view` pass in all three engines, native and polyfill.
- Typecheck: core and elements.
- `pnpm size`: all budgets pass at the new limits.

## Next (Phase 1)

- **Convert the other 15 SFCs to `behavior.ts`.** That drops `@vitejs/plugin-vue` from the element toolchain and the last `defineComponent` import.
- **Move the props store and the session into the mount chunk,** so reactivity leaves the eager path (target ≈ 9 kB).
- **Wrap the public controllers as `ScopeController`-based classes.**
