---
title: Support policy
description: Which browsers webui.dev supports, how it adopts new platform features, and what happens in browsers that lack one.
order: 7
---

webui.dev uses the platform as soon as it can be trusted, and never lets a missing feature break a core task. Every feature it relies on has a **tier**, and every page shows the tiers of what it uses.

## Browsers

The target is **Baseline newly available at each release**: the current versions of Chrome, Edge, Firefox and Safari, on desktop and mobile. Features in that set are used natively, with no fallback.

Older engines, such as iPhones that stay on iOS 18, still complete every core task: opening and closing overlays, choosing from a select, submitting a form, navigating. They get polyfills where they're small and reliable, and simpler presentations where they're not.

## Tiers

::tier-legend
::

A tier is ours to decide for limited features: the same missing API can be a promise (🔮) for one use and a bonus (🌱) for another. The Baseline status underneath always comes from [web-features](https://web-platform-dx.github.io/web-features/), the data behind MDN's Baseline badges, at build time.

## Polyfills

`webui.dev/polyfills` checks each feature and downloads a polyfill only when the browser lacks it:

| Feature | Filled by |
| --- | --- |
| Invoker commands (`commandfor`, `command`) | invokers-polyfill, about 2 kB, only when `commandForElement` is missing |
| Interest invokers (`interestfor`) | interestfor, about 2.6 kB |
| `<dialog closedby>` | dialog-closedby-polyfill |
| `CloseWatcher` | a small shim that handles Escape |

```js
import { ready } from 'webui.dev/polyfills'

await ready // resolves once every missing polyfill has loaded; it never rejects
```

Anchor positioning is not polyfilled: its polyfill is about 40 kB. Where it's missing, anchored overlays switch to a centered or sheet presentation instead.

## What a fallback looks like

- **The feature is an enhancement.** Without `interpolate-size`, a disclosure opens instantly instead of animating its height.
- **Script does the same job.** Without scroll-driven animations, a scroll scene scrubs your keyframes with a scroll listener.
- **A simpler presentation.** Without anchor positioning, a popover opens centered, or as a sheet on phones.
- **Never:** a blank page, a control that can't be operated, or content that can't be reached.

## How it's tested

- Every element and pattern runs in Chromium, Firefox and WebKit.
- A **polyfill mode** deletes the native APIs before the tests load, so every fallback path runs on current engines too.
- Deleting an API doesn't remove native behavior, so each release also runs on an older WebKit, close to Safari 18, and on a real iOS 18 device.

## Versions

- webui.dev follows semantic versioning across its whole public surface: attributes, properties, methods, events, commands, states, parts, CSS variables and tokens.
- Each element is labeled **experimental** or **stable**, in its manifest entry and on its page. Experimental APIs may change in a minor release; everything in the Soon lab stays experimental.
- Deprecations warn in development builds and are removed only in a major release.

## What the library relies on

The platform features behind every element, and their status today:

::tiers{features="autonomous-custom-elements,shadow-dom,form-associated-custom-elements,state,popover,dialog,invoker-commands,interest-invokers,dialog-closedby,closewatcher,anchor-positioning,starting-style,cascade-layers,light-dark,container-queries"}
::
