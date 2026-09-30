---
title: Toast stack
description: An app's notifications in one corner, with a saved state that follows a promise, Undo after removing something, and a failure that waits to be read.
---

The notifications most apps need, in one stack: a save that shows "Saving…" and turns into its result, Undo after removing something, a confirmation straight from markup, and a failure that stays until you've read it. Hover the stack to fan it out, swipe a toast away, or press Alt+T to reach it from the keyboard.

::demo{pattern="toast-stack" height="460"}
::

## Built from

- [`<toast-region>`](/elements/toast-region): the stack, its timers, the announcements and the swipe, as a manual popover in the top layer.
- Invoker commands: Copy link shows its toast with `commandfor` and `command="--toast"`, with no script.
- `show()` with a `promise` for Save and Publish, and with an `action` for Undo.
- The design system's buttons (`data-variant`, `data-size`) and the `<toast-region>` skin.

## The code

The HTML, CSS and JavaScript are in the demo above. Add them to your project with the CLI:

```sh
npx webui.dev add toast-stack
```

A toast from markup, no script needed:

```html
<button commandfor="toast-stack" command="--toast"
        data-type="success" data-title="Link copied" data-description="Anyone on your team can open it.">
  Copy link
</button>
```

A save that reports how it went, in the same toast:

```js
region.show({
  promise: save(),
  loading: 'Saving…',
  success: 'Roadmap saved',
  error: (error) => ({ title: 'Could not save', description: error.message }),
})
```

## Variants

- **Top of the screen.** `position="top-center"` suits mobile-first apps, where the bottom edge belongs to a tab bar. Toasts then enter from the top and swipe up.
- **Always spread out.** The `expand` attribute keeps every toast visible at full size, for dashboards where toasts are few and each one matters.
- **Fewer at once.** `max="1"` shows one toast at a time; the others wait with their timers stopped.
- **Your own toast.** Put a `<template>` inside the region with `data-field="title"`, `data-field="description"` and `data-field="action"` where the text goes. See [your own markup](/elements/toast-region#your-own-markup).
- **Tinted errors.** `toast-region > [data-type="error"] { background-color: var(--color-danger-subtle-bg); }`.

## Accessibility

- Every toast is announced through the page's polite live region and never takes focus. Only errors shown with `urgent: true` interrupt.
- Timed toasts stay at least five seconds and wait while the pointer or keyboard focus is on the stack, or the page is hidden. Undo and errors stay until dismissed.
- Alt+T moves focus to the stack; Tab reaches each toast's buttons; Escape dismisses the focused toast. Removing a milestone keeps focus in the list, and Undo returns it to the restored row.
- Every toast has a dismiss button, 44 px on touch screens, so swiping is never the only way.
- Undo is a shortcut, not the only way back: in a real app, keep removed items somewhere people can restore them from.

## Motion

- Toasts slide in from the edge (`translate` 100% of their height) and fade in over 400 ms with `ease`, and leave the same way in 300 ms. They're CSS transitions, so a burst of toasts retargets instead of restarting.
- Toasts behind the front one peek out 12 px apart and 5% smaller each; hovering spreads them out on the same curve.
- A swipe follows the finger through a paused animation and releases with a spring that starts at the finger's speed. A flick toward the edge (over 0.11 px/ms) dismisses.
- When a promise settles, the new icon grows in (scale, opacity and blur) and the text crossfades, once.
- Under reduced motion toasts only fade.

## Platform

::tiers{pattern="toast-stack"}
::

Opened over a modal dialog, the region moves into it so its toasts stay clickable, with `moveBefore()` where available. Without `@starting-style`, toasts appear without sliding in.

## Learned from

The stacking, the pause on hover, the bridged gaps between expanded toasts and the promise toasts follow Emil Kowalski's Sonner and his writing on building it. The timing rules come from WCAG 2.2.1 (timing adjustable) and 4.1.3 (status messages).
