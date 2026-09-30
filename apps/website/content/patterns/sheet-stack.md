---
title: Sheet stack
description: Sheets opened from inside sheets. Each one steps the sheet below it back, and the page recedes behind the first.
---

A task inside a task: settings open over the page, a profile opens over the settings, and a short list of photo choices floats over the profile. Every sheet below the top one steps back, smaller and dimmer, so you can see how deep you are and swipe back one level at a time.

::demo{pattern="sheet-stack" device="phone" padding="0"}
::

## Built from

- Nested native [`<dialog>`](https://developer.mozilla.org/docs/Web/HTML/Element/dialog) elements: each sheet lives in the panel of the sheet it opens from, so each level keeps its own modality, focus and Escape.
- [`<sheet-view>`](/elements/sheet-view) in each dialog. A sheet with an open sheet above it gets `:state(covered)` and `--nested-count`, and the skin scales it to 94%, lifts it and dims it, in step with the sheet above.
- The `--sheet` scroll timeline: the recipe binds the page's own recession to it, so the page follows the finger too.
- The floating variant (`data-variant="floating"`) for the third, content-height sheet.
- The [switch](/design-system/components), [field](/design-system/components) and [avatar](/design-system/components) components.

## The code

The HTML and CSS are in the demo above. Add them to your project with the CLI:

```sh
npx webui.dev add sheet-stack
```

Wrap your page in `.sheet-stack-page` and keep the dialogs outside it. The page recedes with `scale` and `translate`, which makes it the containing block for its `position: fixed` children: a fixed bar inside the wrapper moves with the page.

## Variants

- **Without the receding page.** Remove the `.sheet-stack-page` rules; the sheets still step back from each other.
- **Deeper stacks.** Any sheet can open another from its panel. Past two levels the covered sheets hold their stepped-back look instead of following the drag, because two open timelines share the `--sheet` name.
- **Mixed heights.** Levels don't have to match: here the settings and the profile are full height and the photo choices are as tall as their content.

## Accessibility

- Every sheet is a modal dialog named by its heading, so screen readers announce each level as it opens, and the one below is inert.
- Escape closes only the top sheet and returns focus to the button that opened it, one level at a time.
- The profile's **Cancel** and **Save** submit a `method="dialog"` form: **Save** checks the required name first, **Cancel** doesn't (`formnovalidate`).
- The settings are switches (`role="switch"`) in labels, so the whole row is the target.

## Motion

- Each sheet rises in 500 ms on `--ease-drawer` and leaves in 375 ms. The sheet below scales to 94%, rises by 12px and dims, frame by frame with the sheet above, and returns the same way when it closes.
- The page behind the first sheet scales to 94% and rounds its corners on the same timeline.
- Under reduced motion nothing scales or moves: the sheets appear at once and the lower ones only dim.

## Platform

::tiers{pattern="sheet-stack"}
::

Without scroll-driven animations (Firefox), the covered sheet follows the sheet above from script, and the page recedes with a 500 ms transition instead of following the drag.

## Learned from

The stepped-back parent and the receding page come from iOS sheets; Silk showed how to stack them on the web.
