---
title: Acknowledgements
description: The libraries, guides and people whose ideas shaped webui.dev.
order: 1
---

webui.dev stands on a lot of careful work. Names never appear in our source code, tokens or pattern ids, which describe what things are; this page is where we say thank you.

## Component libraries

- **[Base UI](https://base-ui.com)** and **[Radix](https://www.radix-ui.com)**: unstyled, accessible components with state exposed as data attributes and CSS variables, the model our states, parts and `--transform-origin` follow. [Radix Colors](https://www.radix-ui.com/colors) showed how far a 12-step scale with fixed roles can go.
- **[Zag](https://zagjs.com)** and **[Ark UI](https://ark-ui.com)**: state machines for components, and how to share behavior across frameworks.
- **[Vaul](https://vaul.emilkowal.ski)** and **[Silk](https://silkhq.com)**: drawers and sheets that feel native, from detents to stacked sheets.
- **[Sonner](https://sonner.emilkowal.ski)**: stacked toasts, and the case for good defaults over options.
- **[cmdk](https://cmdk.paco.me)** and **[Raycast](https://www.raycast.com)**: command palettes, and the reason ours opens without an animation.
- **[shadcn/ui](https://ui.shadcn.com)**: components you copy into your project and own, and the registry format our CLI speaks.
- **[Web Awesome](https://webawesome.com)**: a complete library of web components, styled with CSS custom properties.

## CSS

- **Resets and defaults** we compared line by line: [modern-normalize](https://github.com/sindresorhus/modern-normalize), [Josh Comeau's reset](https://www.joshwcomeau.com/css/custom-css-reset/), [Andy Bell's reset](https://piccalil.li/blog/a-more-modern-css-reset/), [sanitize.css](https://csstools.github.io/sanitize.css/), [the new CSS reset](https://elad2412.github.io/the-new-css-reset/), [Pawel Grzybek's reset](https://pawelgrzybek.com), and the preflight of [Tailwind CSS](https://tailwindcss.com).
- **[Open Props](https://open-props.style)** and **[Pico CSS](https://picocss.com)**: design tokens as plain custom properties, and a classless base that makes native HTML look good.
- **[Every Layout](https://every-layout.dev)**, by Heydon Pickering and Andy Bell: the intrinsic layout primitives behind our stack, cluster, sidebar, switcher, cover and frame.

## Design engineering

- **[Emil Kowalski](https://emilkowal.ski)**: when to animate and when not to, the curves and durations our motion tokens use, press feedback, and interruptible motion.
- **Jakub Krehel and interface.dev**: the checklists for layout, typography, color, writing and accessibility that every skin and page is reviewed against.
- **[Apple's Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines/)** and **[Material Design 3](https://m3.material.io)**: sheets, detents, materials, springs and adaptive presentation.
- **[GOV.UK Design System](https://design-system.service.gov.uk/components/error-summary/)**: error summaries, and error messages that say how to fix the problem.

## The boilerplate

- **[HTML5 Boilerplate](https://html5boilerplate.com)**, the reference for a well-formed page for more than a decade.
- **[Manuel Matuzović](https://www.matuzo.at)**, whose annotated boilerplate our line-by-line page follows.
- **[capo.js](https://rviscomi.github.io/capo.js/)**, by Rick Viscomi: the order of the head.
- **[Evil Martians](https://evilmartians.com)**: the small set of icon files that covers every platform.

## Platform and data

- **[web-features](https://github.com/web-platform-dx/web-features)** and the Baseline project, the data behind every tier badge on this site.
- **[MDN Web Docs](https://developer.mozilla.org)**, where every feature link leads.
- **[The WAI-ARIA Authoring Practices](https://www.w3.org/WAI/ARIA/apg/)**, the keyboard maps and roles our elements follow.
- The polyfills we load when a browser needs them: [invokers-polyfill](https://github.com/keithamus/invokers-polyfill), [interestfor](https://www.npmjs.com/package/interestfor) and [dialog-closedby-polyfill](https://www.npmjs.com/package/dialog-closedby-polyfill).

## Tools

[Vue](https://vuejs.org) powers element behavior inside our own element class. [Motion](https://motion.dev) drives springs and gestures, and [dnd kit](https://dndkit.com) drag and drop. This site runs on [Nuxt](https://nuxt.com) and [Nuxt Content](https://content.nuxt.com), with [Shiki](https://shiki.style) for code. The builds and tests use [Vite](https://vite.dev), [Lightning CSS](https://lightningcss.dev), [Vitest](https://vitest.dev), [Playwright](https://playwright.dev), [axe-core](https://github.com/dequelabs/axe-core) and [culori](https://culorijs.org).
