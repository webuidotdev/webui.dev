---
title: Navigation menu
description: A site's top navigation with large panels of links. Moving between buttons resizes one panel and slides it along, instead of closing and opening.
---

Hover a button in the bar, or press it, and a panel of links opens under it. Move on to the next button and the panel doesn't close and reopen: it resizes and slides under the new button, and the links inside slide the way you went.

::demo{pattern="navigation-menu" height="420" align="start" padding="32px"}
::

## Built from

- [`<pop-over>`](/elements/pop-over) for each panel, placed under its button with `placement="block-end"`, and presented as a sheet on phones with `adaptive="(width < 40rem)"`.
- Two invokers on every button: `commandfor` with `command="toggle-popover"` for click, Enter and Space, and `interestfor` for hover, with the delays in `interest-delay`.
- A view transition of type `navigation-menu` (plus `forward` or `back`) for the switch between panels: the surface and the links are two snapshots, named only while the switch runs.
- A short script that starts the switch, keeps `aria-expanded` in step, and pins a panel you clicked.

## The code

The HTML, CSS and JavaScript are in the demo above. Add them to your project with the CLI:

```sh
npx webui.dev add navigation-menu
```

Load the script after the markup, and load `webui.dev/polyfills` for Firefox and Safari, which don't have interest invokers yet:

```html
<script type="module" src="/ui/navigation-menu/navigation-menu.js"></script>
```

## Variants

- **Click only.** Remove `interestfor` from the buttons. The panels open on click, Enter and Space, and the switch still slides when you press another button while one is open.
- **Wider panels.** Set `--pop-over-max-inline-size-override` on a panel; the surface resizes to whatever the next panel needs.
- **A plain link.** Top-level entries without a panel (Pricing here) are ordinary links with the same look.
- **Phones.** Keep `adaptive` for sheets that rise from the bottom, or move the whole bar into the [sidebar](/patterns/sidebar)'s drawer.

## Accessibility

- It is [disclosure navigation](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/examples/disclosure-navigation/), not a menu: each button has `aria-expanded`, the panels hold ordinary links in reading order, and Tab moves from a button into its open panel and on. No `role="menu"`, so screen readers keep their normal link navigation.
- Keyboard focus alone doesn't open a panel: tabbing along the bar stays calm, and Enter or Space opens one. (The script cancels interest from focus where the event can be canceled; elsewhere the CSS gives focus an interest delay that never elapses.)
- Escape or a press outside closes the panel and returns focus to its button.
- A panel you opened with a click stays open when the pointer wanders off; hover-opened panels close 300 ms after the pointer leaves both the button and the panel, time enough to cross the gap.
- On phones each panel is a sheet you can swipe down.

## Motion

- Opening and closing are the pop-over skin's: 200 ms from `scale(0.95)` and transparent, growing out of the button, and back in 150 ms.
- The switch runs in one view transition: the surface resizes and moves in 250 ms on `--ease-out`, while the old links leave in 150 ms and the new ones arrive in 200 ms, sliding 2rem in the direction you moved (mirrored in right-to-left pages). The links keep their size; their box clips them while the surface grows or shrinks.
- The chevron turns in 200 ms when its panel opens.
- From the keyboard, and under reduced motion, the switch is instant.

## Platform

::tiers{pattern="navigation-menu"}
::

Without view transitions the old panel closes and the new one opens with the regular entrance. Without anchor positioning the panels open centered on wide screens.

## Learned from

Base UI's navigation menu showed the resizing viewport, and Stripe's site made the sliding direction famous.
