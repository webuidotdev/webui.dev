---
title: Motion and transitions
description: When things move, how fast and on which curve. The motion tokens, the rules every skin follows, and view transitions with fallbacks.
order: 4
---

Motion in webui.dev has a job to do: show where something came from, confirm a press, or soften a change that would otherwise feel broken. Anything used many times a day, or started from the keyboard, doesn't animate at all.

## Should it animate?

| How often people see it | Decision |
| --- | --- |
| Many times a day, or from the keyboard: a command palette, a shortcut, search | No animation |
| Tens of times a day: hover, list navigation | Color only, or nothing |
| Now and then: dialogs, sheets, menus, toasts | Standard motion |
| Rarely: onboarding, a first success | Room for more |

This site follows the same table: the search dialog opens instantly, the navigation drawer slides.

## Curves

Three custom curves, and never `ease-in`, which starts slowly at the exact moment people are watching.

::tokens{kind="easing"}
::

- `--ease-out` for anything entering or leaving.
- `--ease-in-out` for things that move while on screen, such as a tab indicator.
- `--ease-drawer` for sheets and drawers.
- Springs as CSS `linear()` curves: `--spring-default` with no bounce, and `--spring-release` with a little bounce, only after a flick.
- `ease` for color changes on hover, `linear` for constant motion such as a spinner.

## Durations

UI motion stays under 300ms; sheets and toasts, which travel further, take longer. Exits run at 75% of the entry duration (`--duration-exit-factor`): leaving should never feel slower than arriving.

::tokens{kind="duration"}
::

## Recipes

Every skin uses the same few recipes:

| What | How |
| --- | --- |
| Popover, menu, select | From `scale(0.95)` and transparent, 200ms, growing out of its trigger (`--transform-origin`) |
| Tooltip | From `scale(0.97)`, 125ms; instant once a neighbor's tooltip is open |
| Modal | From `scale(0.96)`, 250ms, centered |
| Sheet | From `translateY(100%)`, 500ms, `--ease-drawer` |
| Toast | 400ms, `ease`, entering and leaving along the same edge |
| Press | `scale(0.97)`, 160ms |
| Lists | Items stagger by 30–80ms, with `sibling-index()` |

Nothing appears from `scale(0)`: nothing in the real world does. Entries use `@starting-style`, and anything that can be triggered again before it finishes uses transitions, not keyframes, so it reverses smoothly from wherever it is.

::demo{title="Popover and press" height="300"}
```html
<button type="button" popovertarget="note" data-variant="solid">Open a popover</button>
<button type="button">Press and hold</button>
<div id="note" popover>
  <p class="note">Scales up from 95% and fades in over 200ms. Press Escape or click outside to close it.</p>
</div>
```
```css
.note { max-inline-size: 18rem; margin: 0; padding: var(--space-3); }
```
::

Turn on **Reduce motion** in the demo's toolbar: the popover fades instead of scaling, and the button keeps its press feedback.

## Reduced motion

`prefers-reduced-motion: reduce` means **less** motion, not none:

- Movement goes away: overlays crossfade instead of scaling or sliding, parallax and autoplay stop.
- Feedback stays: focus rings, press scale, color changes and spinners.
- The entrance scales in the tokens (`--enter-scale`, `--modal-scale`, `--tooltip-scale`) become 1, and `--stagger-step` becomes 0.

Skins author all movement inside `@media (prefers-reduced-motion: no-preference)`, so a browser that doesn't know the query, or a person who asked for less, gets the calm version. There is no global `0.01ms` kill switch.

## View transitions

`webui.dev/transitions` wraps view transitions with the fallbacks they need: an element-scoped transition where the browser supports one, a document transition otherwise, and an instant update under reduced motion or in older browsers. Focus that the update drops is put back.

```js
import { transition, morph } from 'webui.dev/transitions'

// Animate any DOM update; types feed :active-view-transition-type().
transition(() => list.append(item), { types: ['forward'] })

// Grow a dialog out of the thumbnail that opened it.
morph(thumbnail, () => dialog.querySelector('img'), () => dialog.showModal())
```

::demo{title="Shuffle with a view transition" height="280"}
```html
<div class="shuffle">
  <ol class="shuffle-list" role="list">
    <li style="view-transition-name: item-1">Tokens</li>
    <li style="view-transition-name: item-2">Base</li>
    <li style="view-transition-name: item-3">Layouts</li>
    <li style="view-transition-name: item-4">Components</li>
    <li style="view-transition-name: item-5">Skins</li>
  </ol>
  <button type="button" class="shuffle-button" data-variant="solid">Shuffle</button>
</div>
```
```css
.shuffle { display: grid; gap: var(--space-4); justify-items: center; }
.shuffle-list { display: flex; flex-wrap: wrap; gap: var(--space-2); padding: 0; }
.shuffle-list li {
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-md);
  background: var(--color-bg-surface);
  box-shadow: var(--shadow-border);
}
```
```js
import { transition } from '/ui/cdn/transitions.js'

const list = document.querySelector('.shuffle-list')
document.querySelector('.shuffle-button').addEventListener('click', () => {
  transition(() => {
    for (const item of [...list.children].sort(() => Math.random() - 0.5)) list.append(item)
  })
})
```
::

Between pages, the classless base opts in to cross-document transitions with `@view-transition { navigation: auto }`, outside any layer and only under `prefers-reduced-motion: no-preference`. Browsers without them load the next page as usual.

## Performance

- Animate `transform`, `opacity`, `scale`, `translate` and `clip-path`, which stay on the compositor.
- Never update a CSS variable every frame on a parent: every child restyles. Elements expose continuous progress as scroll timelines instead (see [Headless and styling](/guides/headless-and-styling#timelines-and-variables)).
- `will-change` only while a gesture is running.

## Platform

::tiers{features="starting-style,transition-behavior,view-transitions,cross-document-view-transitions,view-transitions-element-scoped,linear-easing,individual-transforms,sibling-count,prefers-reduced-motion"}
::
