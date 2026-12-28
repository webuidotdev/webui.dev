---
title: Quality
summary: What the library holds itself to, and how each promise is checked on every change.
for: See what is checked, and how
also: accessibility, browsers, tests
---

{{score}}

| Promise | Checked how |
| --- | --- |
| **Three ways in.** Every swipe, hold, drag and pinch also has a key or a button that does the same | A test moves a pointer and presses the keys in each interactive module |
| **A key works on every keyboard.** Also in another alphabet, with Option on a Mac, on French digits, and never while someone types | A test types on each of them |
| **Works with a screen reader.** Roles, names and states are right | axe-core on every example, in light and dark, closed and open |
| **Readable.** Text has a contrast of 4.5 : 1 or more | Computed for all hues in steps of 15°, every tone, both themes |
| **Large text.** Text twice as large, or with more space between lines, words and letters, still fits a phone, and none of it is cut off | Every example is measured again at 390 px with each |
| **Right to left.** Sides, swipes and arrows mirror | Every example is laid out again with `dir="rtl"` |
| **Small screens.** Nothing is wider than 320 px, targets are 44 px on touch | Every example is measured at 320 px, and every target is touched 21 px from its middle |
| **Fast.** The largest thing on a page is there within 2.5 s, and no frame takes longer than 200 ms | `pnpm visit` opens every page of this site as a phone with a slow processor on slow 4G |
| **Nothing jumps.** What is on the screen before the script arrives stays at its place | Every example is shown without the script and measured again with it |
| **Calm.** Nothing moves when a person asks for less motion | Transitions of every example are read back as zero, and loaders fade instead of spinning |
| **Quiet.** Nothing is heard until your CSS asks for it, and never because of a script or an agent | Every sound that a press, a key, a scroll and a script starts is counted |
| **Any language.** The library has no words of its own | You write them all. Errors are the browser's, in the user's language |
| **On a server.** Importing it needs no browser | Imported in Node after each build |
| **Small.** {{budget.js}} of script, {{budget.css}} of styles at most | The build fails over budget |
| **Typed.** Strict TypeScript, types ship with each module | `vp check` |
| **One address.** The page, the import, the file and the name in HTML are the same words | The build stops at a module without a page, and at a page no group names |
| **Nothing dead, nothing twice.** | `fallow` finds unused files, exports and copied code |

## Browsers

The latest versions of Chrome, Edge, Firefox and Safari, on desktop and phones. [Polyfills](/build/polyfill) add what one of them is still missing. {{browsers}}

What all this means for a person, and what is left to you, is in [accessibility](/docs/access).

## Not checked by a machine

VoiceOver, TalkBack and NVDA, real fingers on real phones, and how it feels. Before a stable release a person goes through each of them.
