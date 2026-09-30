---
title: List transitions
description: Filter or shuffle a list and every card glides to its new place, while cards that come and go grow in and shrink away.
---

Pick a team or shuffle the list: the cards that stay glide to their new places, the ones that leave shrink away and the ones that arrive grow in, in one view transition. The script changes the DOM the ordinary way; the browser animates the difference.

::demo{pattern="list-transitions" height="420" align="start" padding="32px"}
::

## Built from

- A plain `<ul>` of [cards](/design-system/components) and a [segmented control](/patterns/segmented-control) of native radios.
- `document.startViewTransition()` with the type `list-transitions`, the same fallback order as `transition()` in `webui.dev/transitions`.
- `view-transition-name: match-element` on every card, only while that type is active: each card gets its own snapshot without an id or a name to keep unique.
- The `:only-child` trick for entries and exits.

## The code

The HTML, CSS and JavaScript are in the demo above. Add them to your project with the CLI:

```sh
npx webui.dev add list-transitions
```

Load the script after the markup:

```html
<script type="module" src="/ui/list-transitions/list-transitions.js"></script>
```

### Entries and exits

A card that stays has an old and a new snapshot, and moves. A card that arrives has only a new one, and a card that leaves only an old one, so each is the only child of its image pair:

```css
:root:active-view-transition-type(list-transitions) {
  &::view-transition-new(*.list-item):only-child {
    animation: list-transitions-enter 200ms var(--ease-out) both;
  }

  &::view-transition-old(*.list-item):only-child {
    animation: list-transitions-exit 150ms var(--ease-out) both;
  }
}
```

## Variants

- **Your own change.** Anything that adds, removes or reorders the cards works: sorting, a search field, a new item from the server. Wrap the change in the script's `transition()`.
- **With a bundler.** Replace the local `transition()` with `import { transition } from 'webui.dev/transitions'` and call `transition(update, { types: ['list-transitions'] })`.
- **Rows instead of cards.** Any list works; keep the items' boxes stable (no `display: contents`), since each is one snapshot.

## Accessibility

- The filter is a native radio group named "Team": arrow keys move the choice, and screen readers announce it as a group.
- A status line says how many projects are shown after each change ("3 projects"), and "in a new order" after a shuffle, through `role="status"`.
- Focus stays on the control you used: the cards move, the focus doesn't.
- The page stays usable while cards move: the transition's layer lets presses through, so a second change starts at once.

## Motion

- A card moves to its new place in 250 ms on `--ease-out`, as sortable items do.
- An arriving card grows from `scale(0.95)` and transparent in 200 ms; a leaving one shrinks away in 150 ms.
- The rest of the page doesn't crossfade.
- Changes made from the keyboard, and every change under reduced motion, are instant.

## Platform

::tiers{pattern="list-transitions"}
::

Without view transitions, or without transition types, the list updates at once. Where `match-element` is missing (Chromium before 137, Safari before 18.4) the script names each card after its `id` through a constructed stylesheet, so give every item an `id`.

## Learned from

The `match-element` names and the `:only-child` trick come from the view transition demos of the Chrome team and Bramus Van Damme.
