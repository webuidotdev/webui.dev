---
title: Reset and base
description: A short reset that fixes the platform without flattening it, and a classless base that gives every native element a finished look.
order: 4
---

The reset and the base are the first two layers. The reset fixes what browsers get wrong or disagree on, with zero specificity. The base then styles every native element, so a page without a single class already looks designed.

The rules were chosen after comparing nine current reset and default stylesheets; the [acknowledgements](/acknowledgements) credit them.

## The reset

About fifty lines in `@layer ui.reset`, every selector inside `:where()`, so any rule of yours overrides it.

| Rule | Why |
| --- | --- |
| `box-sizing: border-box` on every element and on `::before`, `::after`, `::backdrop`, `::file-selector-button` | Sizes include padding and borders. Set directly, not inherited, so a component that needs another box model isn't broken by its parent. |
| `margin: 0` on everything except `dialog` and `[popover]` | The browser centers dialogs and popovers with `margin: auto`; removing it would pin them to a corner. |
| `text-size-adjust: none` on `html`, with its prefixes | Stops iOS from inflating text in landscape. Firefox for Android only accepts keywords in its prefixed form. |
| `overflow-wrap: break-word` on `html` | Long words and URLs wrap instead of overflowing, everywhere. |
| `interpolate-size: allow-keywords`, under `prefers-reduced-motion: no-preference` | Lets heights animate to `auto` where the browser supports it. |
| Media: `display: block; max-inline-size: 100%` | No gap under images, and no image wider than its container. |
| Form controls: `font: inherit` and letter spacing | Controls otherwise fall back to a small system font. |
| `b, strong { font-weight: bolder }`, `font-size: 1em` for code, collapsed table borders, `summary { display: list-item }` | Small differences between browsers. |
| `[hidden]:not([hidden="until-found"]) { display: none !important }` | `hidden` always hides, even under a component that sets `display`. An important rule in the first layer beats every later layer, and `until-found` still works. |

### Left alone on purpose

- **Padding and borders** on every element, **list markers**, **heading sizes** and **link underlines**: the base needs the defaults.
- **The tap highlight**, unless a visible `:active` state replaces it: taps need feedback.
- **Font smoothing**: operating systems render text best on their own terms.
- **A global reduced motion switch** that sets every duration to almost zero: reduced motion means gentler, not frozen, and skins handle it.
- **A pixel font size on the root**: it would break browser zoom and system text size.

## The base

The base, in `@layer ui.base`, is the classless look.

- **Theme.** `color-scheme: light dark`, the page background and text, `accent-color`, `scrollbar-color`. Dialogs and popovers get explicit surface colors instead of the browser's `Canvas`.
- **Type.** Six roles: display for `h1`, title for `h2`, heading for `h3`, then body, caption and control. `text-wrap: balance` on headings and `pretty` on paragraphs, optical sizing, and tabular numbers where values change.
- **Flow.** Space appears only between adjacent blocks of text, never before the first or after the last, so a lone paragraph in a card adds nothing.
- **Links.** Underlines offset from the text and skipping descenders.
- **Interaction.** A visible `:focus-visible` ring everywhere, pointer cursors on buttons, summaries and labels, and a not-allowed cursor on disabled controls. A form an [AI agent](/guides/agents) is filling in wears a dashed ring, and the button it waits on wears the focus ring.
- **Forms.** Fields with a 3:1 border, a placeholder at half the text color, text areas that grow with their content, checkboxes, radios and switches drawn in CSS, the customizable select on fine pointers, and progress and meter.
- **Overlays.** Dialogs are centered surfaces with a scrim, and bottom sheets on phones. Popovers grow out of their invoker; `popover="hint"` looks like a tooltip. Both enter with `@starting-style`.
- **Details.** Disclosures animate their height where `interpolate-size` exists, and open instantly elsewhere.
- **Tables, figures, code, keyboard keys, marks and rules**, down to `sub` and `sup`.
- **Page.** `body` fills the viewport height; smooth scrolling and cross-document view transitions apply only under `prefers-reduced-motion: no-preference`.

::demo{title="Forms, classless" height="520" align="start"}
```html
<form data-layout="grid" style="--min: 14rem">
  <label>Name <input type="text" autocomplete="name" placeholder="Ada Lovelace"></label>
  <label>Email <input type="email" autocomplete="email" placeholder="name@example.com" required></label>
  <label>Plan
    <select>
      <option>Free</option>
      <option selected>Pro</option>
      <option>Team</option>
    </select>
  </label>
  <label>Volume <input type="range" min="0" max="100" value="60"></label>
  <label>Message <textarea placeholder="Grows as you type"></textarea></label>
  <div data-layout="stack" style="--gap: var(--space-2)">
    <label><input type="checkbox" checked> Email me about replies</label>
    <label><input type="radio" name="size" checked> Comfortable</label>
    <label><input type="radio" name="size"> Compact</label>
    <label class="switch-row">Dark sidebar <input type="checkbox" role="switch"></label>
  </div>
  <div data-layout="stack" style="--gap: var(--space-2)">
    <progress value="0.64" aria-label="Upload"></progress>
    <meter value="0.8" min="0" max="1" low="0.3" high="0.7" optimum="0.9" aria-label="Health"></meter>
  </div>
  <div data-layout="cluster">
    <button data-variant="solid">Save</button>
    <button type="reset">Reset</button>
  </div>
</form>
```
::

::demo{title="Dialog, popover and details" height="400"}
```html
<div data-layout="stack" style="--gap: var(--space-4); max-inline-size: 24rem">
  <div data-layout="cluster">
    <button type="button" commandfor="confirm" command="show-modal">Open dialog</button>
    <button type="button" popovertarget="info">Toggle popover</button>
  </div>
  <details>
    <summary>What does the base style?</summary>
    <p>Every native element: text, lists, tables, forms, dialogs, popovers and disclosures.</p>
  </details>
  <dialog id="confirm" closedby="any" aria-labelledby="confirm-title">
    <form method="dialog" data-layout="stack">
      <h2 id="confirm-title">Delete this project?</h2>
      <p>Its files and history are removed for everyone. You can't undo this.</p>
      <div data-layout="cluster" style="--justify: flex-end">
        <button value="cancel" autofocus>Keep project</button>
        <button value="delete" data-variant="solid" data-tone="danger">Delete project</button>
      </div>
    </form>
  </dialog>
  <div id="info" popover>
    <p style="margin: 0; padding: var(--space-3)">A popover: a raised surface with a material.</p>
  </div>
</div>
```
::

## Mobile details

The base includes the small fixes that make a page feel native on a phone: taps without a gray flash but with an `:active` state, `touch-action: manipulation` so buttons react at once, 16px text in inputs on touch screens so iOS doesn't zoom in, and 44px targets under a coarse pointer.

## Platform

::tiers{features="cascade-layers,user-pseudos,focus-visible,light-dark,color-mix,oklab,text-wrap-balance,text-wrap-pretty,field-sizing,customizable-select,starting-style,interpolate-size,details-content,hidden-until-found,text-box,text-size-adjust,hanging-punctuation,scrollbar-color,accent-color"}
::
