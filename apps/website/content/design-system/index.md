---
title: Design system
navTitle: Overview
description: One stylesheet that makes native HTML look finished, in cascade layers you can adjust, override or leave out.
order: 1
---

The design system is a stylesheet, `webui.dev/css`, built from design tokens. It makes every native element look finished with no class at all, adds layouts and CSS-only components on top, and gives each element its default skin. You can use it without the elements, and the elements without it.

::card-grid
:link-card{title="Tokens" to="/design-system/tokens" icon="palette" description="Colors, type, space, radii, depth and motion, drawn live."}
:link-card{title="Depth" to="/design-system/depth" icon="layers" description="Concave, convex and floating surfaces lit from above, your brand color, light and dark."}
:link-card{title="Reset and base" to="/design-system/reset-and-base" icon="book" description="Every rule of the reset and what the classless base does."}
:link-card{title="Layouts" to="/design-system/layouts" icon="grid" description="Stack, cluster, grid, sidebar, switcher and more, as attributes."}
:link-card{title="Components" to="/design-system/components" icon="sparkle" description="Buttons, badges, cards, callouts, fields and the rest, in CSS only."}
::

## Native HTML, finished

Everything below is plain HTML with no class names. Change the color scheme or the direction from the demo's toolbar.

::demo{title="Classless HTML" height="560" align="start"}
```html
<article>
  <h1>Release notes</h1>
  <p>Headings balance their lines, paragraphs avoid orphans, and <a href="#links">links</a> keep their underline clear of descenders. <strong>Strong</strong>, <em>emphasis</em>, <code>code</code>, <kbd>Esc</kbd> and <mark>highlights</mark> all have a style.</p>
  <h2>What changed</h2>
  <ul>
    <li>Dialogs become bottom sheets on phones.</li>
    <li>Selects open a styled picker where the browser allows it.</li>
  </ul>
  <blockquote><p>Good defaults over options.</p></blockquote>
  <table>
    <caption>Sizes</caption>
    <thead><tr><th scope="col">Control</th><th scope="col">Fine pointer</th><th scope="col">Touch</th></tr></thead>
    <tbody>
      <tr><td>Height</td><td>40px</td><td>44px</td></tr>
      <tr><td>Text</td><td>14px</td><td>16px</td></tr>
    </tbody>
  </table>
  <details>
    <summary>Does this need JavaScript?</summary>
    <p>No. Everything here is HTML and CSS.</p>
  </details>
  <form>
    <label>Name <input type="text" autocomplete="name"></label>
    <label><input type="checkbox" checked> Subscribe to updates</label>
    <button>Save</button>
  </form>
</article>
```
::

## Page settings

Everything that changes the whole page is an attribute or a meta tag:

| Setting | How |
| --- | --- |
| Follow the system's light or dark | `<meta name="color-scheme" content="light dark">`, the default |
| Pin a scheme for the page | `<meta name="color-scheme" content="dark">`; the CSS honors it |
| Pin a scheme for a region | `data-color-scheme="light"` or `"dark"` on any element |
| Depth layer | `data-depth="concave"`, `"convex"` or `"floating"` on any element |
| Brand color | `--accent-hue` and `--accent-chroma` on `:root` or any element |
| Density | `data-density="compact"` or `"comfortable"`: control padding scales |
| Switch without smearing | `data-transitions="none"` on `<html>` during the switch, removed two frames later |
| Reserve the scrollbar | `--scrollbar-gutter: stable` on `:root` |

## Files

The single file is split by layer, and each part stands alone:

| File | Layer | Contents |
| --- | --- | --- |
| `reset.css` | `ui.reset` | Platform fixes, zero specificity |
| `tokens.css` | `ui.tokens` | Every token, with the base values |
| `themes/default.css` | `ui.tokens` | The base values, to restore them inside a rebranded region |
| `base.css` | `ui.base` | The classless look, tones, scheme islands, density |
| `layouts.css` | `ui.layouts` | layout classes (`stack`, `cluster`…) |
| `components/<name>.css` | `ui.components` | One CSS-only component |
| `skins/<tag>.css` | `ui.skins` | One element's default look |
| `utilities.css` | `ui.utilities` | `.visually-hidden`, `.hit-area`, safe areas, scroll fades, reveals |

The decisions behind every default live in the repository's `DESIGN.md`, so each rule has a reason you can read.
