---
title: Morph popover
description: A button that grows into its panel and shrinks back when it closes. Anchored below the button on wide screens, a sheet on phones.
---

A button that grows into the panel it opens, and shrinks back into itself when the panel closes: an anchored popover on wide screens, a sheet that rises from the bottom edge on phones. Switch the preview to the phone size to see the sheet.

::demo{pattern="morph-popover" height="520" align="start" padding="48px"}
::

## Built from

- [`<pop-over>`](/elements/pop-over) with `morph` for the transition out of the button and `adaptive="(width < 40rem)"` for the sheet.
- The design system's classless form controls and buttons, and the `.visually-hidden` utility for the labels only screen readers need.
- Invoker commands: `commandfor` with `toggle-popover` on the button, `hide-popover` on the close button.

## The code

The HTML, CSS and script are in the demo above. Add them to your project with the CLI:

```sh
npx webui.dev add morph-popover
```

It writes `morph-popover.html`, `morph-popover.css` and `morph-popover.js` into `ui/morph-popover/`. The script is optional: it closes the popover after a valid submit and clears the form. Replace its comment with the request your app makes.

## Variants

- **Anchored only.** Remove `adaptive` and the panel stays anchored on every screen.
- **Another side.** `placement="block-start"` opens it above the button, `placement="inline-end span-block-start"` beside it.
- **A card instead of a form.** Anything can be the panel: a list of options, a color picker, a preview. Keep `role="dialog"` and a name for panels with controls.

## Accessibility

- The button gets `aria-expanded`; the panel is a non-modal dialog named by its heading.
- `autofocus` puts focus in the field when it opens. Escape, the close button, a press outside and, on phones, dragging the sheet down or tapping the dimmed page close it, and focus returns to the button.
- The date choices are native radios: arrow keys move between them and screen readers announce them as a group named "When".
- The close button has a 32px target inside the panel's padding, 44px on touch screens.

## Motion

- The morph is a view transition from the button's box to the panel's, on the default spring (`--spring-default`, 750 ms including the settle, no bounce). The surface grows and clips its content; the button's label fades out in 125 ms and the form fades in over 200 ms, neither of them stretched. The button stays in place. Closing with the button or the close button runs it in reverse, back into the button; a press outside uses the regular exit toward the button.
- A press or a key during the morph finishes it at once, so a quick click into the field lands in the field.
- Opening from the keyboard is instant. Under reduced motion there is no morph: the panel fades in place, without scaling or sliding.
- As a sheet it rises in 500 ms on `--ease-drawer` and leaves in 375 ms. When view transitions are unavailable the popover uses its regular entrance: `scale(0.95)` and opacity, 200 ms on `--ease-out`, from the button.

## Platform

::tiers{pattern="morph-popover"}
::

Browsers without view transitions open and close it with the regular entrance and exit. Browsers without anchor positioning center it on wide screens and keep the sheet on phones.

## Learned from

The morph follows the way iOS 26 grows menus and sheets out of the control that opened them.
