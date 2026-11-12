# Token contract

All tokens are plain, unprefixed CSS custom properties defined on `:root` inside `@layer ui.tokens`. The source is DTCG 2025.10 JSON in `packages/tokens/src/*.tokens.json`. `node packages/tokens/scripts/build.mjs` writes `dist/tokens.css`, `dist/themes/<theme>.css`, `dist/tokens.json` (flat name → CSS value) and `dist/tokens.meta.json` (the docs catalog, with a description of every token).

This file lists every token the build emits. Skins, base styles, patterns and the website use **system and component tokens only**: never the color ramps. The reference type scale is allowed where no type role fits. Values and their rationale are in `DESIGN.md` (Palette and themes, Motion values).

## Layer order (declared once, first thing in `webui.dev/css`)

```css
@layer ui.reset, ui.tokens, ui.base, ui.layouts, ui.components, ui.skins, ui.utilities, ui.mechanics;
```

- Every file in `webui.dev/css` starts with this statement, so any subset works in any order. Lightning CSS splits it; the CSS build puts it back first.
- In consumer builds, Vite's CSS minifier may move the statement after the first layer block. That is order-equivalent.
- `tokens.css` doesn't set `color-scheme`. The base layer (or the `color-scheme` meta) sets `color-scheme: light dark`, which `light-dark()` needs to switch.

## Theme inputs

| Token | Default | Drives |
|---|---|---|
| `--accent-hue`, `--accent-chroma` | 266, 0.2 | the accent ramp |
| `--gray-hue`, `--gray-chroma` | 262, 0.012 | the neutral ramp |

## Reference tier (never used by skins for color)

- 12-step OKLCH color ramps:
  - `--gray-1` … `--gray-12` and `--accent-1` … `--accent-12`, computed in the browser from the theme inputs;
  - `--red-1…12` (danger), `--amber-1…12` (warning), `--green-1…12` (success), `--blue-1…12` (info), static.
- Alpha neutrals `--gray-a1` … `--gray-a12` for overlays on any background.
- The steps have fixed roles:
  - 1–2: page and subtle backgrounds;
  - 3–5: component backgrounds (rest, hover, active);
  - 6–8: borders (8 is the focus ring and the control boundary, 3:1 on every background);
  - 9–10: solid and solid-hover;
  - 11–12: low- and high-contrast text.
- Light and dark values come from `light-dark()`.
- Type scale: `--text-xs`, `--text-sm`, `--text-base`, `--text-lg`, `--text-xl`, `--text-2xl`, `--text-3xl`, `--text-4xl` (12 → 36 px), each paired with a unitless `--text-*-leading`; `--leading-tight`, `--leading-snug`, `--leading-normal`, `--leading-relaxed` (1.25, 1.375, 1.5, 1.625); `--tracking-tight`, `--tracking-wide`, `--tracking-wider` (−0.025, 0.025, 0.05em).

## System tier (what skins use)

### Color

| Group | Tokens |
|---|---|
| Backgrounds | `--color-bg-page`, `--color-bg-surface` (cards, fields), `--color-bg-raised` (menus, popovers, dialogs), `--color-bg-sunken` (wells, code), `--color-bg-overlay` (scrim), `--color-bg-inverse` (tooltips), `--color-bg-hover`, `--color-bg-active`, `--color-bg-selected` (the last three translucent, for any surface) |
| Text | `--color-text-primary`, `--color-text-secondary`, `--color-text-disabled`, `--color-text-inverse`, `--color-text-link`, `--color-text-on-accent`, `--color-text-on-danger`, `--color-text-on-warning`, `--color-text-on-success`, `--color-text-on-info` |
| Borders | `--color-border-subtle`, `--color-border-default` (decorative), `--color-border-strong` (form control boundaries, 3:1), `--color-border-focus` (3:1), `--color-border-separator` (translucent), `--color-border-image` (hairline inside photos and video) |
| Accent | `--color-accent-subtle-bg`, `--color-accent-subtle-bg-hover`, `--color-accent-subtle-bg-active`, `--color-accent-border`, `--color-accent-solid`, `--color-accent-solid-hover`, `--color-accent-text` |
| Status | the same seven names for `danger`, `warning`, `success` and `info`, for example `--color-danger-subtle-bg`, `--color-danger-subtle-bg-hover`, `--color-danger-subtle-bg-active`, `--color-danger-border`, `--color-danger-solid`, `--color-danger-solid-hover`, `--color-danger-text` |
| Invalid edge | `--color-danger-border-strong`: the border and focus ring of an invalid control. Further from every surface than `--color-border-strong`, in both schemes and under `prefers-contrast: more`; `CanvasText` in forced colors. `--color-danger-border` stays decorative (step 7), and `--color-danger-solid` is a fill (it darkens toward a dark card under `prefers-contrast: more`). |

- Each solid fill pairs with its own text token: `--color-accent-solid` with `--color-text-on-accent`, `--color-danger-solid` with `--color-text-on-danger`, and so on. Where `contrast-color()` is supported they are computed from the fill; elsewhere a static value per theme applies.
- In forced colors the color tokens become system colors, and every `--color-*-solid` becomes `ButtonFace`. What skins do about it is in `docs/contracts/element-api.md` §8.

### Type

| Tokens | Values |
|---|---|
| `--font-sans`, `--font-mono` | system stacks; explicit platform fonts come before `system-ui`, so CJK text follows `lang` on Windows |
| `--text-display`, `--text-title`, `--text-heading`, `--text-body`, `--text-caption` | 30 → 36 px fluid, 24, 18, 16, 13 px (in rem) |
| `--text-control` | 14 px on fine pointers, 16 px on coarse pointers (no zoom on focus) |
| `--leading-display`, `--leading-title`, `--leading-heading`, `--leading-body`, `--leading-caption` | 1.1, 1.2, 1.3, 1.5, 1.4 |
| `--weight-regular`, `--weight-medium`, `--weight-semibold` | 400, 500, 600 |
| `--tracking-display`, `--tracking-caps` | −0.02em, 0.05em |
| `--measure` | 65ch |

`--type-display`, `--type-title`, `--type-heading`, `--type-body`, `--type-caption` and `--type-control` are documentation-only typography composites in `tokens.meta.json`; they aren't emitted as CSS.

### Space and size

- `--space-unit: 0.25rem`
- `--space-1` … `--space-9` = 4, 8, 12, 16, 24, 32, 40, 48, 64 px (in rem)
- `--space-fluid-1` … `--space-fluid-4` via `clamp()`: 12 → 16, 16 → 24, 24 → 40, 32 → 64 px between 360 and 1280 px viewports
- `--flow-space: var(--space-4)`, the space between adjacent blocks of text; set it on a container to tighten or loosen its prose
- `--density: 1`, which multiplies control paddings
- control sizes: `--control-height-sm: 2rem`, `--control-height-md: 2.5rem`, `--control-height-lg: 3rem`, each at least `--target-touch` on coarse pointers
- targets: `--target-min: 24px`, `--target-touch: 44px`

### Radius

- `--radius-xs`, `--radius-sm`, `--radius-md`, `--radius-lg`, `--radius-xl`, `--radius-2xl`, `--radius-3xl`, `--radius-4xl` (2 → 32 px in the default theme), `--radius-full`
- `--radius-conditional: clamp(0px, calc(100vw - 100%) * 1e5, var(--radius-lg))`, square when the element spans the viewport
- concentric rule: inner = outer − padding

### Depth and materials

- `--shadow-border` and `--shadow-border-hover` (shadow used as a border)
- `--shadow-1` … `--shadow-5` (overlay elevation, derived from `--shadow-color` and `--shadow-strength`)
- `--material-surface`, `--material-raised`, `--material-overlay`: what surfaces are made of, opaque by default; a theme can make them translucent with the glass material values. They come with `--material-blur`, `--material-saturate` and `--material-edge` (the backdrop filter and top highlight; `0px`, `100%` and transparent unless the theme is translucent).
- `--material-glass`, `--glass-blur: 20px`, `--glass-saturate: 180%`, `--glass-edge`: glass bars, in every theme
- `--depth-convex`, `--depth-convex-sheen`, `--depth-concave`, `--depth-concave-sheen`: convex and concave edges, transparent unless a theme sets them (the depth recipe does). Add them to a surface's own shadows and background: `box-shadow: var(--depth-convex), var(--shadow-border); background-image: var(--depth-convex-sheen)`
- Feedback: `--sound-volume: 0.35`, `--sound-pitch: 1`, `--haptic-tap: 8ms`, `--haptic-confirm: 16ms`, `--haptic-warning: 24ms`, read by the feedback module when it plays a cue
- `--blur-sm`, `--blur-md`, `--blur-lg`, `--blur-xl`, `--blur-2xl` (8, 12, 16, 24, 40 px)
- sticky bars: `--scroll-edge-size`, `--scroll-edge-color`, `--bar-border-width` (a structural border by default; a scroll-edge fade when a theme sets `--scroll-edge-size`)

### Focus and state

- `--focus-ring-width: 2px`, `--focus-ring-offset: 2px`, `--focus-ring-color: var(--color-border-focus)`
- `--opacity-disabled: 0.5`, for disabled controls that keep their own colors (buttons, choices, sliders)

### Motion

- `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`, `--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)`, `--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1)`. There is **no `--ease-in`**.
- Durations:
  - `--duration-instant: 0ms`;
  - `--duration-hover: 150ms`, for color changes on hover and press (background, text, border and shadow colors);
  - `--duration-press: 160ms`, `--duration-tooltip: 125ms`, `--duration-menu: 200ms`, `--duration-modal: 250ms`, `--duration-sheet: 500ms`, `--duration-toast: 400ms`, `--duration-tab: 250ms`;
  - `--duration-spinner: 800ms`, one turn of a spinner or an indeterminate progress ring;
  - `--duration-exit-factor: 0.75`: exits run at duration × factor.
- Springs: `--spring-snappy` (perceptual 0.25 s, bounce 0, for small controls that change in place) with `--spring-snappy-duration: 500ms`; `--spring-default` (perceptual 0.4 s, bounce 0) with `--spring-default-duration: 750ms`; `--spring-bounce` (perceptual 0.45 s, bounce 0.2, only for confirmations people trigger) with `--spring-bounce-duration`; and `--spring-release` (perceptual 0.5 s, bounce 0.2, after momentum only) with `--spring-release-duration: 900ms`. Each `linear()` curve goes with its duration, which includes the settle: `transition: transform var(--spring-default-duration) var(--spring-default)`.
- `--stagger-step: 40ms`
- `--press-scale: 0.97`, `--enter-scale: 0.95`, `--tooltip-scale: 0.97`, `--modal-scale: 0.96`

### Layout

- `--breakpoint-sm: 40rem`, `--breakpoint-md: 48rem`, `--breakpoint-lg: 64rem`, `--breakpoint-xl: 80rem`, `--breakpoint-2xl: 96rem` are documented constants: custom properties don't work inside `@media`, so media queries repeat the values. Prefer container queries.
- `--container-sm: 24rem`, `--container-md: 28rem`, `--container-lg: 32rem`, `--container-xl: 36rem`, `--container-2xl: 42rem`, `--container-prose: 65ch`, `--container-page: 80rem`

Z-order: none. The top layer replaces z-index scales, and the only allowed z-index token is `--z-sticky: 1`. One documented exception: raw `z-index: 1` and `2` on view-transition pseudo-elements, which order views inside one `::view-transition` tree (the `view-stack` skin; DESIGN.md, View stack).

## Component tier

- Named after the element or component, each with an empty override hook: `--sheet-radius: var(--sheet-radius-override, var(--radius-2xl))`. Authors set the `-override` on any ancestor.
- The CSS package already defines these; skins reuse them instead of adding near-duplicates:
  - `--button-height`, `--button-padding`, `--button-radius`; `--field-height`, `--field-padding`, `--field-radius`
  - `--dialog-radius`, `--dialog-padding`; `--popover-radius`, `--popover-padding`
  - `--card-radius`, `--card-padding`, `--card-gap`; `--callout-radius`, `--callout-padding`
  - `--badge-height`, `--badge-radius`; `--avatar-size`, `--avatar-ring`
  - `--spinner-size`, `--spinner-duration`; `--progress-ring-size`, `--progress-ring-thickness`
  - `--segmented-height`, `--segmented-padding`, `--segmented-radius`; `--switch-width`, `--switch-height`
  - `--navbar-height`, `--bar-height`, `--pagination-size`, `--table-header-bg`, `--scroll-fade-size`
- Element skins add their own, for example `--sheet-handle-width`, `--tooltip-delay`, `--toast-gap`, `--select-picker-max-height`, `--tab-indicator-height`.
- **Tones.** `data-tone="accent|neutral|danger|warning|success|info"` sets the registered, non-inherited `--tone-solid`, `--tone-solid-hover`, `--tone-on-solid`, `--tone-subtle`, `--tone-subtle-hover`, `--tone-subtle-active`, `--tone-text` and `--tone-border` on the element that carries it. Read them on that element, or pass them to children through an inherited custom property.

## Themes

- One design ships, with no theme to choose: `tokens.css` holds its values. Brand it with the theme inputs (`--accent-hue`, `--accent-chroma`, `--gray-hue`, `--gray-chroma`) on `:root` or on any element.
- `packages/tokens/src/themes/default.tokens.json` sets the theme inputs, the system tier and the materials. `webui.dev/css/themes/default.css` re-declares those base values under `data-theme="default"`, to restore them inside a subtree that overrides them.

Variants, in cascade order after the base values:

| Condition | Tokens that change |
|---|---|
| `@media (pointer: coarse)` | `--text-control` → 16px; `--control-height-*` → at least `--target-touch` |
| `@supports (color: contrast-color(red))` | `--color-text-on-*`, computed from their fills |
| `prefers-reduced-motion: reduce` | `--enter-scale`, `--tooltip-scale`, `--modal-scale` → 1; `--stagger-step` → 0ms; `--spring-release`, `--spring-bounce` and their durations → the default spring; `--duration-spinner` → 2400ms |
| `prefers-contrast: more` | the color ramps (and the color tokens built on them), `--color-bg-selected`, the materials, `--shadow-border` and `--shadow-border-hover` |
| `prefers-reduced-transparency: reduce` (Chromium only) | the materials, `--material-blur`, `--material-saturate`, `--glass-blur`, `--glass-saturate` and `--color-bg-overlay` |
| `forced-colors: active` | the color tokens and materials → system colors; `--opacity-disabled` → 1; `--color-border-image` → `Canvas` |
