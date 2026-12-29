---
title: Roadmap
summary: What you can count on, what is not here yet, and what has to happen first.
for: Know what to count on
also: version, stability, changelog
---

## What you can count on

This is an alpha. Until 1.0 a name can still change, but only when the middle number does, from 0.1 to 0.2. The alphas of 0.1.0 come before that promise, so there it can happen in any of them. The [changelog](https://github.com/webuidotdev/webui.dev/blob/main/CHANGELOG.md) then says what to write instead. A fix never changes a name.

| | |
| --- | --- |
| Settled | Addresses, tags, classes, custom properties, events, and the attributes `sortable`, `selectable`, `confirm` and `full-swipe` |
| Follows HTML | `interestfor`, `focusgroup`, `toolname`, `search` on an input. When the standard changes, they change with it |
| May change | `optimistic`, `undo` and `autosave` on a form, `autosubmit` and `all` on an input, and everything in [build](/build) |

## What comes later

| Later | Why not now |
| --- | --- |
| The first version on npm | Everything is ready for it, it only has to be published |
| Types for Vue templates and Svelte | They accept every tag as it is. React needed them first |
| `<menulist>`, `<menuitem>` and submenus | The new menu elements of HTML are on their way to Chrome 162. Safari and Firefox have not answered yet, and React 19 throws an error at a `<menuitem>` with text in it. The shape is the same already, so two tags will change and the moves will stay |
| Swipe across the page for a drawer | Overscroll areas are in a trial in Chrome |
| Keys one after another, such as G then I | `aria-keyshortcuts` has no way to write them, so a screen reader couldn't tell |
| Pull to refresh | The same trial. Until then the browser has its own |
| Mini player, chat, calendar | They are built from these parts, so they come as examples to copy, not as elements |

## Things that will go

The best code is the code browsers take over. Each of these leaves the package on the day it is native everywhere:

- the four [polyfills](/build/polyfill),
- the [combo box](/input/combo) script, when `<input list>` can be styled,
- keyboard focus and letters in the [menu](/press/menu),
- the arrows of a [grid](/press/grid) and the keys of a [feed](/swipe/feed), when `focusgroup` takes them over,
- the line with [two knobs](/input/range), when HTML has a group for ranges,
- `Signal` in [your own element](/build/signal).
