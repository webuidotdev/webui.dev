---
title: Minimizing tab bar
description: A floating glass tab bar that tucks into a compact icon bar while you scroll down, and comes back when you scroll up, reach the end or point at it.
---

A tab bar that floats over the content and gets out of the way while you read. Scroll down and it shrinks to its icons; scroll back up, reach the end, rest the mouse on it or move keyboard focus into it, and it returns. There is no script: the scroll area reports the direction and CSS does the rest.

::demo{pattern="minimizing-tab-bar" device="phone" padding="0"}
::

## Built from

- [`<scroll-area>`](/elements/scroll-area): `:state(direction-down)` after 8px of travel, so jitter never flips it, and `:state(at-end)`.
- `:has()`, so the bar, a sibling of the scroll area, can read its states.
- The glass material (`--material-glass`, backdrop blur) and the default spring (`--spring-default`).

## The code

The HTML and CSS are in the demo above. Add them to your project with the CLI:

```sh
npx webui.dev add minimizing-tab-bar
```

The rule that minimizes the bar sets one number, which the bar's scale and the labels' opacity read:

```css
.tab-screen:has(> scroll-area:state(direction-down):not(:state(at-end))) > .tab-bar:not(:has(:focus-visible)) {
  --tab-bar-minimized: 1;
}

@media (hover: hover) and (pointer: fine) {
  .tab-screen:has(> scroll-area:state(direction-down):not(:state(at-end))) > .tab-bar:hover {
    --tab-bar-minimized: 0;
  }
}
```

It reads `:focus-visible` rather than `:focus-within`, and a mouse hover rather than any hover: a tap on a tab leaves focus on it (Chromium) and a sticky hover on touch screens, and neither should hold the bar open.

## Variants

- **A header that slides away.** The same states on a top bar: `translate: 0 -100%` while reading down. The [scroll area page](/elements/scroll-area#bars-that-minimize) shows it.
- **Hide instead of shrink.** Translate the bar below the screen edge instead of scaling it. Keep it back at the end of the content, so the last row is never covered for good.
- **Inside a page.** The screen fills the viewport (`100dvh`); give `.tab-screen` its own height to use it in a section, and drop `role="main"` from the scroll area.

## Accessibility

- The scroll area is the screen's `role="main"` landmark, so the tab bar's `<nav>` sits beside the content, not inside it.
- The bar is a `<nav>` named "Main"; the current tab has `aria-current="page"`, a filled icon and a bolder label, so the state doesn't rest on color.
- Labels and icons use primary text: on glass, only primary text keeps 4.5:1 over whatever scrolls underneath.
- Labels only fade while minimized: screen readers still read every tab, and the tabs keep their full hit area (44px or more).
- The bar never hides from keyboard users: it stays full size while keyboard focus is inside it, and while a mouse rests on it.
- The content's end clears the bar, so the last item can always be read and tapped.

## Motion

- The bar and its icons move on `--spring-default` (750 ms including the settle), so a quick change of direction turns them around midway instead of restarting.
- Labels fade over 150 ms.
- Under reduced motion the bar keeps its size, the icons stay put and the labels only crossfade.

## Platform

::tiers{pattern="minimizing-tab-bar"}
::

## Learned from

The compact bar that returns on the way up follows the tab bars of Safari and Apple Music on iOS.
