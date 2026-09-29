# `<toast-region>` — stacked toasts

Wave 2 · pattern A. Plan §6.5 + DESIGN.md. Principles from the most-loved toast library: good defaults, edge cases handled invisibly.

## Anatomy
```html
<toast-region id="toasts" position="bottom-end" max="3" label="Notifications">
  <template>
    <div class="toast">
      <strong data-field="title"></strong>
      <p data-field="description"></p>
      <button data-field="action"></button>
      <button command="--dismiss" aria-label="Dismiss">×</button>
    </div>
  </template>
</toast-region>
<button commandfor="toasts" command="--toast" data-title="Saved" data-description="Your changes are live.">Save</button>
```
```js
document.querySelector('toast-region').show({ title: 'Deleted', action: { label: 'Undo', onClick: undo }, type: 'success' })
toastRegion.show({ promise: save(), loading: 'Saving…', success: 'Saved', error: 'Could not save' })
```

## Behavior
- **Host:** `popover="manual"` (set by the element), shown while toasts exist.
  - Contains one stable, initially empty live region: polite `role=status`, and `role=alert` only for `type: 'error'` when `urgent`.
  - Toasts are never focused automatically.
- **Markup:**
  - Each toast is a clone of the author's `<template>` (fields filled with **textContent only**), or an element passed to `show({ element })`.
  - The toast root gets `data-type`, `data-index` and `role` none. Announcement text is composed from the title and description.
- **Over modals.** A top-layer popover outside an open modal is inert (whatwg/html#10811). While a modal `<dialog>` is open, the region moves itself into the topmost modal (`moveBefore` where available, else `appendChild`) and moves back after. This is the documented exception.
- **Stacking:**
  - the front toast is fully visible, and the ones behind are offset and scaled;
  - on hover or focus-within the stack expands (`:state(expanded)`);
  - Stack position comes from `sibling-index()` in the skin where supported. Elsewhere, and for `--toast-offset`/`--front-height`, which depend on measured heights, the region writes rules like `[data-index="n"] { --toast-offset: … }` into its own constructable stylesheet, adopted by the document. They are updated only when the stack changes, never inline.
  - Gaps between expanded toasts are bridged (a pseudo-element) so hover never flickers.
- **Timers:**
  - `duration` defaults to 5000 ms (minimum 5 s);
  - paused on hover, focus-within and a hidden document;
  - toasts with an action or an error stay until dismissed;
  - `max` visible (default 3), with the rest queued.
- **Swipe to dismiss** in the direction given by the position (e.g. bottom-end: right or down) with `usePointerDrag` + `createScrub` on the toast (a paused Web Animation, no inline styles). Velocity above 0.11 px/ms dismisses; otherwise it snaps back.
- **Promise toasts:** loading → success/error with the same toast (content crossfade).
- **Hotkey:** `hotkey` (default `Alt+T`) focuses the region. Esc dismisses the focused toast.
- **Events:** `toastshow` (`detail: { id }`), `toastclose` (`detail: { id, reason: 'timeout' | 'swipe' | 'dismiss' | 'action' }`).
- **Commands:** `--toast` (the data-* fields of the source), `--dismiss` (inside a toast: that toast; on the region: all), `--expand`.

## Motion
- Enter from the edge (`translateY(100%)`) with 400 ms `ease` via `@starting-style`; exit along the same path, faster.
- Transitions only (toasts arrive in bursts).
- Stack changes animate with transitions on transform and opacity.
- Under reduced motion: opacity only.

## API
- **Attributes:** `position` (`top-start|top-center|top-end|bottom-start|bottom-center|bottom-end`, default `bottom-end`), `max`, `duration`, `label`, `hotkey`, `expand` (Boolean: always expanded).
- **Methods:** `show(options) → id`, `dismiss(id?)`, `update(id, options)`.
- **States:** `expanded`, `swiping`, `paused`, `empty`.

## Tests
- `show()` from JS and `--toast` from a button.
- Timers pause on hover/focus/hidden.
- Action toasts persist.
- `max` + queue.
- Swipe dismiss with velocity.
- Esc dismisses the focused toast.
- Announcements go to the live region (textContent only).
- Relocation into an open modal keeps it clickable.
- Promise toasts.
- axe passes.

## Docs demos
Basic, types (success/error/info/warning), action + undo, promise, positions, custom markup, inside a modal, swipe on phone (device frame).

## Patterns
`toast-stack`.
