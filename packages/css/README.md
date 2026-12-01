# @ui/css

The CSS design system: a reset, a classless base that makes every native element look finished, intrinsic layouts, CSS-only components, element skins and a few utilities, all in cascade layers and built from the tokens in [`@ui/tokens`](../tokens). It ships as `webui.dev/css`. Decisions and their rationale live in [`DESIGN.md`](../../DESIGN.md); token names in [`docs/contracts/tokens.md`](../../docs/contracts/tokens.md).

```html
<meta name="color-scheme" content="light dark">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/webui.dev/dist/css/index.css">
<!-- optional theme recipe: flat, depth or mono -->
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/webui.dev/dist/css/themes/depth.css">
```

## Files

| Import | Contents |
|---|---|
| `webui.dev/css` (`index.css`, `index.min.css`) | everything below except themes |
| `css/tokens.css` | the tokens (default theme values) |
| `css/themes/{default,flat,depth,mono}.css` | a theme; standalone, or switch with `data-theme` on any element |
| `css/reset.css` | platform fixes, zero specificity |
| `css/base.css` | the classless look, plus tones, scheme islands and density |
| `css/layouts.css` | `data-layout` primitives |
| `css/components/<name>.css` | one CSS-only component |
| `css/skins/<tag>.css` | the default look of one element |
| `css/utilities.css` | the utilities |

Every file starts with the layer order statement, so any subset works in any order:

```css
@layer ui.reset, ui.tokens, ui.base, ui.layouts, ui.components, ui.skins, ui.utilities, ui.mechanics;
```

Your own unlayered CSS always wins over every layer. Every selector is wrapped in `:where()`, so one class overrides anything inside a layer.

## Page setup

- **Color scheme.** The page follows the system (`color-scheme: light dark`). Pin it with the meta tag (`<meta name="color-scheme" content="dark">`); the CSS honors it. Pin a subtree with `data-color-scheme="light|dark"` (it resets text color and background so nothing mixes schemes).
- **Themes.** `data-theme="flat|depth|mono"` on `<html>` or any element, with the theme files loaded.
- **Density.** `data-density="compact|comfortable"` multiplies control paddings.
- **Prose rhythm.** `--flow-space` (a token, `--space-4` by default) is the space between adjacent blocks of text; set it on any container to tighten or loosen its prose.
- **Scrollbar gutter.** Set `--scrollbar-gutter: stable` on `:root` to reserve it.
- **Theme switches.** Set `data-transitions="none"` on `<html>` while swapping schemes or themes, and remove it two frames later, so nothing smears.

## Classless base

Styled with no class: headings (display, title, heading roles), paragraphs, links, lists (`[role=list]` drops markers), `dl`, `blockquote`, `pre`/`code`/`kbd`/`samp`, `mark`, `abbr[title]`, `sub`/`sup`, `small`, `ins`/`del`, `hr`, `figure`/`figcaption`, images (a 10% hairline outline, except SVG sources), tables, `details`/`summary` (height animates where `interpolate-size` exists), `dialog` (centered, a bottom sheet below 40rem), `[popover]` (and `[popover="hint"]` as a tooltip), and forms:

- buttons, `input[type=button|submit|reset]`, `::file-selector-button`: the neutral button;
- text inputs, `textarea` (`field-sizing: content`), `select` (the customizable picker on fine pointers where `appearance: base-select` exists; the native picker on touch);
- checkbox, radio and switch (`role="switch"` or the native `switch` attribute), drawn with CSS;
- range (native, accent color), `progress` (with an indeterminate sweep), `meter`;
- `fieldset`/`legend`; a `label` that wraps a text field stacks its text above it; a `label` that wraps a choice puts it beside the text.

Invalid fields (`:user-invalid` or `aria-invalid="true"`) get a danger border. Focus uses the focus ring token everywhere (`:focus-visible`). On coarse pointers controls grow to 44px and inputs to 16px: the `--control-height-*` and `--text-control` tokens change there, so every size built on them follows (overriding a component's height hook opts out).

## Tones

`data-tone="accent|neutral|danger|warning|success|info"` sets the color family of the element that carries it (it does not inherit to children). Buttons, badges, callouts, choices, switches, progress and progress rings read it.

## Components

| Component | Markup | Options |
|---|---|---|
| Button | `<button>`, `<a href data-variant>` | `data-variant="solid\|soft\|outline\|ghost"`, `data-tone`, `data-size="sm\|md\|lg"`, `data-icon-only` (+ `aria-label`), `aria-pressed` (toggle), `aria-busy="true"` (loading), `data-press="static"` |
| Button group | `<div class="button-group" role="group" aria-label>` | attached buttons |
| Badge | `<span class="badge">` | `data-variant="soft\|solid\|outline"`, `data-tone`, `data-size` |
| Card | `<article class="card">`, `<a class="card" href>` | `data-variant="raised\|sunken"`, `data-size`; media with `data-bleed` runs to the edges |
| Callout | `<aside class="callout" role="note">` | `data-tone`, `data-variant="outline"`; an `<svg>` first child gets an icon column |
| Avatar | `<span class="avatar">` (image or initials) | `data-size="sm\|md\|lg\|xl"`; `.avatar-stack` overlaps them |
| Skeleton | `<div class="skeleton" aria-hidden="true">` | inside a region with `aria-busy="true"` |
| Spinner | `<progress class="spinner" aria-label>`, `<span class="spinner" aria-hidden="true">` | `data-size` |
| Progress ring | `<progress class="progress-ring" value max aria-label>` | `data-size`, `data-tone`, `--value` (0–100) as a fallback |
| Divider | `<div class="divider" role="separator">label</div>` | `aria-orientation="vertical"` |
| Empty state | `<section class="empty-state">` | `data-variant="outline"` |
| Navbar | `<header class="navbar">` | `data-sticky` (a glass bar; a scroll-edge fade when a theme sets `--scroll-edge-size`) |
| Breadcrumbs | `<nav class="breadcrumbs" aria-label="Breadcrumb"><ol>` | current page: `aria-current="page"` |
| Pagination | `<nav class="pagination" aria-label="Pagination"><ul>` | `aria-current="page"`, `aria-disabled="true"` |
| Segmented control | `<fieldset class="segmented-control"><legend>` + labelled radios | `data-size`; the thumb slides with anchor positioning |
| Switch row | `<label class="switch-row">Text <input type="checkbox" role="switch"></label>` | `data-size` on the switch |
| Field | `<div class="field">` label, control, `[data-part="hint"]`, `[data-part="error"]`, `[data-part="counter"]` | the error shows when the control is invalid |
| Keys | `<kbd><kbd>⌘</kbd><kbd>K</kbd></kbd>` | `data-size="sm"` |
| Chips | `<fieldset class="chips">` + `<label class="chip">` around a checkbox or radio; `<span class="chip">` with a remove `<button>` | a check marks the selected chips |
| List | `<ul class="list" role="list">`; `li` rows or one `[data-part="row"]` link, button or label per `li` | `data-variant="inset"`; parts `icon`, `label` (+ `small`), `value`, `chevron` |
| Selection bar | `<div class="selection-bar" role="toolbar" aria-label hidden>` | `[data-part="count"]` on an `<output>`, `[data-part="clear"]`; toggle `hidden` |
| Steps | `<ol class="steps">` | `data-state="complete"`, `aria-current="step"`, `data-orientation="vertical"` |
| Presence | `<span class="presence" role="img" aria-label>` | `data-status="online\|away\|busy\|offline"`; on an `.avatar` it sits at the corner |
| Table | `<table>` | `data-variant="striped\|grid"`, `data-size="sm\|lg"`, `data-numeric` on cells; `.table-scroll` wrapper keeps the header in view |

Component tokens follow the contract: `--card-radius: var(--card-radius-override, var(--radius-xl))`. Set the `-override` hook on any ancestor, e.g. `:root { --button-radius-override: 999px }`. Hooks: `--button-{height,padding,radius}`, `--field-{height,padding,radius}`, `--dialog-{radius,padding}`, `--popover-{radius,padding}`, `--card-{radius,padding,gap}`, `--callout-{radius,padding}`, `--badge-{height,radius}`, `--avatar-{size,ring}`, `--spinner-{size,duration}`, `--progress-ring-{size,thickness}`, `--segmented-{height,padding,radius}`, `--switch-{width,height}`, `--navbar-height`, `--pagination-size`, `--table-header-bg`, `--bar-height`, `--scroll-fade-size`, `--chip-height`, `--list-{row-height,inset,radius,icon-size}`, `--selection-bar-radius`, `--steps-marker`, `--presence-size`.

## Layouts

`data-layout` on any element; each reads custom properties set on the same element, and a nested layout never inherits its parent's values.

| Layout | Does | Properties |
|---|---|---|
| `stack` | children one above the other | `--gap` |
| `cluster` | a wrapping row | `--gap`, `--justify`, `--align` |
| `grid` | as many columns as fit | `--min`, `--gap` |
| `sidebar` | a side next to content, stacking when narrow (`data-side="end"` for a trailing side) | `--side`, `--content-min`, `--gap` |
| `center` | a centered measure with a gutter | `--max`, `--gutter` |
| `cover` | a full-height block; its `h1` or `[data-centered]` sits in the middle | `--min-block`, `--gap` |
| `switcher` | side by side above a container width, stacked below | `--threshold`, `--gap` |
| `frame` | a fixed aspect ratio that crops media | `--ratio` |
| `lanes` | masonry (`display: grid-lanes`, CSS columns elsewhere) | `--min`, `--gap` |

## Utilities

`.visually-hidden` (shown again while it holds focus), `.hit-area` (24px, 44px on coarse pointers), `.safe-area`, `.safe-area-top`, `.safe-area-bottom`, `.safe-area-inline` (`--safe-area-min`), `.scroll-fade` and `.scroll-fade-inline` (edges fade only while there is more to scroll, where scroll-driven animations exist), `[data-reveal]` / `[data-reveal="fade|scale"]` (scroll-entry effects, progressive only) and `[data-transitions="none"]`.

## Motion and accessibility

- Movement is authored under `prefers-reduced-motion: no-preference`; under `reduce` overlays crossfade and nothing travels. Press feedback (`scale: var(--press-scale)`) stays, and spinners keep turning, three times slower (`--duration-spinner` changes by itself).
- Popovers, pickers and dialogs enter with `@starting-style`; exits run only where `overlay` exists, so an overlay never renders out of the top layer mid-exit.
- Color-only hover sits behind `(hover: hover)` and runs over `--duration-hover`. Nothing animates on first paint.
- Forced colors: no state rests on a fill, shadow or gradient. Shadow borders turn into real borders; checked, pressed, current and selected take `Highlight` with `HighlightText`; disabled controls turn `GrayText` at full opacity (`--opacity-disabled` is 1 there); invalid fields get a 2px border and keep a `Highlight` focus ring; spinners keep their gap and progress rings draw their value in `CanvasText` over a hairline track. Skins follow the same rule: see [`src/skins/README.md`](src/skins/README.md#forced-colors).

## Develop

```sh
node packages/css/scripts/build.mjs          # dist/ (builds @ui/tokens first when needed)
node packages/css/scripts/build.mjs --check  # CI: fails when src/index.css is stale
pnpm --filter @ui/css test                   # Vitest browser mode, Chromium + Firefox + WebKit
```

- `src/index.css` lists the files in layer order. Its components and skins sections are generated from `src/components/*.css` and `src/skins/*.css`; the build rewrites them.
- Skins: see [`src/skins/README.md`](src/skins/README.md) and start from `src/skins/_template.css`.
- Visual QA: open [`test/kitchen-sink.html`](test/kitchen-sink.html) after a build. Every native element and component in every state, with scheme, theme, direction and density switches (`?scheme=dark&theme=glass&dir=rtl`).
