---
title: Accessibility
description: What webui.dev commits to, how it's tested, what isn't there yet, and how to report a problem.
order: 6
---

Accessibility is part of the definition of done for every element, skin and pattern, not a later pass. This page states what we aim for and how we check it, including where we fall short.

## The target

- **WCAG 2.2, level AA**, for every element, skin, pattern, starter and this website.
- **The ARIA Authoring Practices** for keyboard maps and roles. Each element page names the pattern it follows and lists its keys.
- **Native semantics first.** A `<dialog>` is a dialog, a `<select>` stays the form control, a `<button>` stays a button. Elements add ARIA only where HTML has none.

## What the design system guarantees

- **Contrast is measured, not guessed.** Every text and interface color pair in every theme and both color schemes is computed from the built CSS, including translucent materials over busy content: 4.5:1 for text, 3:1 for control boundaries, focus rings and solid fills. The check runs before every release and fails the build on any miss.
- **More contrast on request.** Under `prefers-contrast: more`, text, borders and fills move at least 15 lightness points further from their backgrounds, and glass materials turn opaque.
- **Forced colors.** In Windows high contrast mode, controls draw themselves in system colors and shadows turn into real borders, so no state disappears.
- **Visible focus.** Every interactive element shows a 2px focus ring with an offset, from `:focus-visible`, and it passes 3:1 against the surfaces it crosses.
- **Targets.** 24px at least, 40px on desktop, 44px on touch screens, extended with an invisible hit area when the visual control must stay small.
- **Motion.** Movement stops under `prefers-reduced-motion`; overlays crossfade instead. Feedback such as focus and press scale remains.
- **Transparency.** Under `prefers-reduced-transparency`, materials turn opaque (Chromium only, today).
- **Zoom and text size.** Type is set in `rem`, never in pixels on the root, so browser zoom and system text size work, up to 200% and reflow at 320px.
- **Color is never alone.** Errors carry an icon and a message, the current page carries `aria-current` and a weight change, states carry a shape as well as a hue.

## What every element does

- Works with the keyboard alone, with the APG key map, and never traps focus except in modal dialogs, where the browser does it.
- Names and describes itself: missing labels, ids and relationships are filled in, and development builds warn about markup that can't be made accessible.
- Announces changes through one polite live region per page.
- Offers a single-pointer alternative to every drag (WCAG 2.5.7), such as buttons that step a sheet through its detents.
- Keeps working with no CSS at all, which is also how it's tested.

## How we test

- **Automated:** axe-core runs on every element, pattern and page in Chromium, Firefox and WebKit, and fails on serious or critical issues.
- **Screen readers:** VoiceOver on macOS and iOS, NVDA with Firefox and Chrome on Windows, and TalkBack on Android, before each element ships.
- **Devices:** real phones and tablets, with the on-screen keyboard open and in landscape.
- **Stress:** 200% and 400% zoom, 320px width, right-to-left, forced colors and increased contrast.

## Known gaps

- webui.dev is in preview, and every element is experimental until its release. The elements are tested as described above, but screen reader passes on every platform are finished one release at a time.
- `prefers-reduced-transparency` exists only in Chromium; elsewhere, translucent materials are measured to stay readable instead.
- Some patterns rely on features with limited support. Each pattern page lists them with the fallback people get.

## This site

The site is built from the same CSS and follows the same rules: a skip link, landmarks, one heading outline per page, visible focus, a search dialog that follows the combobox pattern, a navigation drawer that closes with Escape, and demos with titled frames and keyboard-reachable controls.

## Report a problem

Open an issue on [GitHub](https://github.com/webuidotdev/webui.dev/issues) with the page, the browser and assistive technology you used, and what you expected. Accessibility bugs are fixed before new features.
