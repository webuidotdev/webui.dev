---
group: Guide
title: Quality
summary: What the library holds itself to, and how each promise is checked on every change.
---

{{score}}

| Promise | Checked how |
| --- | --- |
| **Works with a keyboard.** Every swipe, drag and press has a key or a button that does the same | A test presses the keys in each interactive module |
| **Works with a screen reader.** Roles, names and states are right | axe-core on every example, in light and dark, closed and open |
| **Readable.** Text has a contrast of 4.5 : 1 or more | Computed for all hues in steps of 15°, every tone, both themes |
| **Right to left.** Sides, swipes and arrows mirror | Every example is laid out again with `dir="rtl"` |
| **Small screens.** Nothing is wider than 320 px, targets are 44 px on touch | Every example is measured at 320 px, and every target is touched 21 px from its middle |
| **Calm.** Nothing moves when a person asks for less motion | Transitions of every example are read back as zero, and loaders fade instead of spinning |
| **Any language.** The library has no words of its own | You write them all. Errors are the browser's, in the user's language |
| **On a server.** Importing it needs no browser | Imported in Node after each build |
| **Small.** 12 kB of script, 9 kB of styles at most | The build fails over budget |
| **Typed.** Strict TypeScript, types ship with each module | `vp check` |
| **Nothing dead, nothing twice.** | `fallow` finds unused files, exports and copied code |

## Browsers

The latest versions of Chrome, Edge, Firefox and Safari, on desktop and phones. [Polyfills](#polyfills) add what one of them is still missing. {{browsers}}

## Not checked by a machine

VoiceOver, TalkBack and NVDA, real fingers on real phones, and how it feels. Before a stable release a person goes through each of them.
