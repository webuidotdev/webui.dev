---
title: FAB menu
description: A floating action button that opens a speed dial of labelled actions rising above it.
---

A floating action button that opens its actions above it, each a label and a round icon, rising one after another out of the button. The plus turns into a cross while they are open. Try it at phone size.

::demo{pattern="fab-menu" device="phone" padding="0"}
::

## Built from

- [`<dropdown-menu>`](/elements/dropdown-menu) placed above the button (`placement="block-start span-inline-start"`), with its surface and row highlight switched off through its skin tokens.
- A fixed, round button in the accent color, clear of the home indicator with `env(safe-area-inset-bottom)`.
- `sibling-index()` and `sibling-count()` for the stagger.

## The code

The HTML and CSS are in the demo above. Add them to your project with the CLI:

```sh
npx webui.dev add fab-menu
```

It writes `fab-menu.html` and `fab-menu.css` into `ui/fab-menu/`. Run an action from the `select` event:

```js
document.getElementById('create-menu').addEventListener('select', (event) => {
  createNote(event.detail.value) // "checklist", "photo", "voice" or "note"
})
```

## Variants

- **Icons only.** Remove the labels' `<span>`s when the icons speak for themselves, and give each item an `aria-label`.
- **Extended button.** A pill with a label ("New note") instead of the round button: the menu still rises from its end edge.
- **Morph.** Add `morph` to the menu for a pointer open that grows out of the button, then drop the stagger.

## Accessibility

- It is a real menu: the button gets `aria-haspopup="menu"` and `aria-expanded`, and the actions are menu items with arrow keys, typeahead and Escape.
- A tap opens it with focus on the menu itself, so no action lights up before the person chooses; from the keyboard focus lands on the first action.
- Each row is the target, at least 56px tall, so labels and icons are both easy to hit with a thumb.
- In forced colors the pills and circles keep a border, and the highlighted action takes the system highlight.

## Motion

- The actions rise 0.75rem and fade in over 200 ms on `--ease-out`, 40 ms apart (`--stagger-step`), the one nearest the button first. They leave together in 150 ms.
- The menu also grows out of the button (`scale(0.95)`), and the plus turns 45° into a cross over the same 200 ms.
- Keyboard opens and closes are instant, the plus included. Under reduced motion the actions only fade, without rising. Browsers without `sibling-index()` show them together.

## Platform

::tiers{pattern="fab-menu"}
::

Browsers without anchor positioning center the menu. Load `webui.dev/polyfills` for browsers without invoker commands.

## Learned from

The speed dial of Material Design's floating action button, and the way iOS menus grow out of the control that opened them.
