---
title: Acknowledgements
description: The libraries, apps, guides and people whose ideas shaped webui.dev.
order: 1
---

webui.dev stands on a lot of careful work. Our source code, tokens and pattern ids never carry anyone's name: they say what things are. This page is where we say thank you, to every library, app, guide and person the element specs and pattern notes learned from.

## Component libraries

**[Base UI](https://base-ui.com)** and **[Radix](https://www.radix-ui.com)** showed how unstyled, accessible components can expose their state as data attributes and CSS variables; our states, parts and `--transform-origin` follow that model. Base UI's drawer, preview cards, tooltip delay groups, toasts, menus and navigation menu were the reference for the matching elements and patterns, and [Radix Colors](https://www.radix-ui.com/colors) showed how far a 12-step scale with fixed roles can go. **[Zag](https://zagjs.com)** and **[Ark UI](https://ark-ui.com)** taught us to think of components as state machines that any framework can share.

**[Vaul](https://vaul.emilkowal.ski)** and **[Silk](https://silkhq.com)** showed that native scrolling can carry a sheet on the web, from detents to stacked sheets and a photo lightbox. **[Sonner](https://sonner.emilkowal.ski)** is the model for our stacked toasts, their pause on hover, the bridged gaps between them and promise toasts, and the case for good defaults over options. **[cmdk](https://cmdk.paco.me)** gave the command palette its keywords, groups and nested pages.

**[shadcn/ui](https://ui.shadcn.com)** made components you copy into your project and own a common idea, and our CLI speaks its registry format. Its sidebar and its chat components were the references for our sidebar and chat scroller. **[Web Awesome](https://webawesome.com)** is a complete library of web components styled with CSS custom properties, and a reminder of how far custom elements can go.

The **[dnd kit](https://dndkit.com)** examples, sortable lists and multiple containers among them, shaped our drag and drop, the announcements and the kanban board. **[Motion](https://motion.dev)** examples showed how a photo can grow out of its thumbnail. The stick-to-bottom work in **[use-stick-to-bottom](https://github.com/stackblitz-labs/use-stick-to-bottom)** informed how a chat follows new messages and lets go when you scroll back. Many headless combobox libraries showed the asynchronous and select-like variants of the combo box.

## Apps and platforms

**[Apple's Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines/)** and the apps of iOS 26 and iPadOS are behind most of our overlays and gestures: sheets with detents and a grabber, page and form sheets that adapt from iPad to iPhone, action sheets, menus that grow out of the control that opened them, context menus that lift their preview in Messages and Photos, navigation stacks with swipe-back and large titles, the tab bars of Safari and Apple Music that minimize while you scroll, the shelves of the Music and TV apps, picture in picture, and the swipe actions of Mail. Apple's WWDC talk **[Designing Fluid Interfaces](https://developer.apple.com/videos/play/wwdc2018/803/)** gave us momentum projection, interruptible springs and the thresholds of a swipe.

**[Material Design 3](https://m3.material.io)** and its Expressive update gave us the navigation drawer, the floating action button's speed dial and primary tabs whose indicator runs only as long as the label.

The command palettes of **[Raycast](https://www.raycast.com)** and **[Linear](https://linear.app)** are the reason ours opens without an animation, and the menus of macOS and **[Figma](https://www.figma.com)** set the layout of icons, labels and shortcuts, and the forgiving path into a submenu. **[Stripe](https://stripe.com)** showed a country picker done well in checkout forms, and a mega menu whose viewport resizes and follows the direction you move. **[Family](https://family.co)**'s wallet showed how good a detached, fully rounded sheet can feel. The merge buttons of code review tools inspired the split button that remembers your last choice, and story viewers in social apps the filling markers of our carousel.

## Accessibility and writing

**[The WAI-ARIA Authoring Practices Guide](https://www.w3.org/WAI/ARIA/apg/)** is the keyboard map and role model our elements follow: its combobox, list autocomplete, menu, tabs, carousel, rearrangeable listbox and disclosure navigation examples among them. **[WCAG 2.2](https://www.w3.org/TR/WCAG22/)** sets the rules we test against, from hoverable, dismissible and persistent hints (1.4.13) to adjustable timing (2.2.1), status messages (4.1.3) and focus that is never hidden (2.4.11).

The **[GOV.UK Design System](https://design-system.service.gov.uk/components/error-summary/)** published the research behind our error summary and the wording of validation messages that say how to fix the problem.

## CSS

We compared nine reset and default stylesheets line by line before writing our own: the preflight and theme of **[Tailwind CSS](https://tailwindcss.com)**, **[modern-normalize](https://github.com/sindresorhus/modern-normalize)**, **[Josh Comeau's custom CSS reset](https://www.joshwcomeau.com/css/custom-css-reset/)**, **[Andy Bell's modern CSS reset](https://piccalil.li/blog/a-more-modern-css-reset/)**, **[sanitize.css](https://csstools.github.io/sanitize.css/)**, **[Open Props](https://open-props.style)**, **[Pico CSS](https://picocss.com)**, **[the new CSS reset](https://elad2412.github.io/the-new-css-reset/)** and **[Pawel Grzybek's reset](https://pawelgrzybek.com)**. Open Props and Pico also showed design tokens as plain custom properties and a classless base that makes native HTML look finished.

**[Every Layout](https://every-layout.dev)**, by Heydon Pickering and Andy Bell, is the intrinsic approach behind our stack, cluster, grid, sidebar, center, cover, switcher and frame layouts.

The customizable select demos by the **[Chrome team](https://developer.chrome.com/blog/a-customizable-select)** and **[Open UI](https://open-ui.org)**, the scroll snap guidance on **[web.dev](https://web.dev)**, the CSS carousel work in Chromium, and the view transition and scroll-driven animation demos that browser teams publish showed what the platform can already do on its own. The modern web guidance guides behind many element specs, from carousel snap highlights and slide effects to position-aware tooltips, stack drill-downs and swipe to remove, kept each element on the current platform recipe.

## Design engineering

**[Emil Kowalski](https://emilkowal.ski)** taught us when to animate and when not to: the curves and durations of our motion tokens, press feedback, interruptible motion, tooltip timing, hover interactions, clip-path tabs, and what he learned building Sonner. His design engineering skills review every skin and pattern for motion, gestures and mobile.

**Jakub Krehel and interface.dev** wrote the checklists for layout, typography, color, writing and accessibility that every skin and page is reviewed against.

## The boilerplate

**[HTML5 Boilerplate](https://html5boilerplate.com)** has been the reference for a well-formed page for more than a decade. **[Manuel Matuzović](https://www.matuzo.at)**'s annotated boilerplate is the model for our line-by-line page, **[capo.js](https://rviscomi.github.io/capo.js/)**, by Rick Viscomi, sets the order of the head, and **[Evil Martians](https://evilmartians.com)** showed the small set of icon files that covers every platform.

## Platform and data

**[web-features](https://github.com/web-platform-dx/web-features)** and the Baseline project are the data behind every tier badge on this site, and **[webstatus.dev](https://webstatus.dev)** tracks what is coming. **[MDN Web Docs](https://developer.mozilla.org)** and its browser compatibility data are where every feature link leads and how we check web-features when the two disagree. When a browser needs them, we load **[invokers-polyfill](https://github.com/keithamus/invokers-polyfill)**, **[interestfor](https://www.npmjs.com/package/interestfor)** and **[dialog-closedby-polyfill](https://www.npmjs.com/package/dialog-closedby-polyfill)**.

## Tools

**[Vue](https://vuejs.org)** powers element behavior inside our own element class, **[Motion](https://motion.dev)** drives springs and gestures, and **[dnd kit](https://dndkit.com)** drag and drop. This site runs on **[Nuxt](https://nuxt.com)** and **[Nuxt Content](https://content.nuxt.com)**, with **[Shiki](https://shiki.style)** for code. The builds and tests use **[Vite](https://vite.dev)**, **[Lightning CSS](https://lightningcss.dev)**, **[Vitest](https://vitest.dev)**, **[Playwright](https://playwright.dev)**, **[axe-core](https://github.com/dequelabs/axe-core)** and **[culori](https://culorijs.org)**.
