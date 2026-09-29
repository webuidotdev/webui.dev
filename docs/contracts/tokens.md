# Token contract

All tokens are plain, unprefixed CSS custom properties defined on `:root` inside `@layer ui.tokens`. The source is DTCG 2025.10 JSON in `packages/tokens/src/*.tokens.json`. Skins, base styles, patterns and the website use **system and component tokens only**, never the reference ramps.

## Layer order (declared once, first thing in `webui.dev/css`)

```css
@layer ui.reset, ui.tokens, ui.base, ui.layouts, ui.components, ui.skins, ui.utilities, ui.mechanics;
```

## Reference tier (ramps: never used directly by skins)

- 12-step OKLCH ramps: `--gray-1` … `--gray-12`, `--accent-1` … `--accent-12`, `--red-1…12`, `--amber-1…12`, `--green-1…12`, `--blue-1…12`.
- Alpha neutrals `--gray-a1` … `--gray-a12` for overlays on any background.
- The steps have fixed roles:
  - 1–2: page and subtle backgrounds;
  - 3–5: component backgrounds (rest, hover, active);
  - 6–8: borders (8 is the focus ring);
  - 9–10: solid and solid-hover;
  - 11–12: low- and high-contrast text.
- Light and dark values come from `light-dark()`. The accent ramp derives from `--accent-hue` and `--accent-chroma` (theme inputs).

## System tier (what skins use)

Colors:
- `--color-bg-page`, `--color-bg-surface`, `--color-bg-raised`, `--color-bg-sunken`, `--color-bg-overlay` (scrim), `--color-bg-hover`, `--color-bg-active`, `--color-bg-selected`
- `--color-text-primary`, `--color-text-secondary`, `--color-text-disabled`, `--color-text-inverse`, `--color-text-on-accent`, `--color-text-link`
- `--color-border-subtle`, `--color-border-default`, `--color-border-strong`, `--color-border-focus`, `--color-border-separator`
- `--color-accent-subtle-bg`, `--color-accent-border`, `--color-accent-solid`, `--color-accent-solid-hover`, `--color-accent-text`
- One set per status (`danger`, `warning`, `success`, `info`): `--color-danger-subtle-bg`, `--color-danger-border`, `--color-danger-solid`, `--color-danger-solid-hover`, `--color-danger-text` (and the same names for the other three)

Type:
- families: `--font-sans`, `--font-mono`
- roles: `--text-display`, `--text-title`, `--text-heading`, `--text-body`, `--text-caption`, `--text-control` (14 px on fine pointers, 16 px on coarse)
- line-heights per role: `--leading-display`, `--leading-title`, `--leading-heading`, `--leading-body`, `--leading-caption`
- weights: `--weight-regular: 400`, `--weight-medium: 500`, `--weight-semibold: 600`
- tracking: `--tracking-display: -0.02em`, `--tracking-caps: 0.05em`
- reference size ramp: `--text-xs`, `--text-sm`, `--text-base`, `--text-lg`, `--text-xl`, `--text-2xl`, `--text-3xl`, `--text-4xl`
- measure: `--measure: 65ch`

Space and size:
- `--space-unit: 0.25rem`
- `--space-1` … `--space-9` = 4, 8, 12, 16, 24, 32, 40, 48, 64 px (in rem)
- `--space-fluid-1` … `--space-fluid-4` via `clamp()`
- `--density: 1`, which multiplies control paddings
- control sizes: `--control-height-sm: 2rem`, `--control-height-md: 2.5rem`, `--control-height-lg: 3rem`
- targets: `--target-min: 24px`, `--target-touch: 44px`

Radius:
- `--radius-xs`, `--radius-sm`, `--radius-md`, `--radius-lg`, `--radius-xl`, `--radius-2xl`, `--radius-3xl`, `--radius-4xl`, `--radius-full`
- `--radius-conditional: clamp(0px, calc(100vw - 100%) * 1e5, var(--radius-lg))`
- concentric rule: inner = outer − padding

Depth:
- `--shadow-border` and `--shadow-border-hover` (shadow used as a border)
- `--shadow-1` … `--shadow-5` (overlay elevation, derived from `--shadow-color` and `--shadow-strength`)
- `--material-surface`, `--material-raised`, `--material-overlay`, `--material-glass`
- `--glass-blur: 20px`, `--glass-saturate: 180%`
- `--blur-sm`, `--blur-md`, `--blur-lg`, `--blur-xl`, `--blur-2xl`

Focus:
- `--focus-ring-width: 2px`, `--focus-ring-offset: 2px`, `--focus-ring-color: var(--color-border-focus)`

Motion:
- `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`, `--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)`, `--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1)`. There is **no `--ease-in`**.
- `--duration-instant: 0ms`, `--duration-press: 160ms`, `--duration-tooltip: 125ms`, `--duration-menu: 200ms`, `--duration-modal: 250ms`, `--duration-sheet: 500ms`, `--duration-toast: 400ms`, `--duration-tab: 250ms`, `--duration-exit-factor: 0.75`
- `--spring-default` (`linear()`, duration 0.4 s, bounce 0) and `--spring-release` (duration 0.5 s, bounce 0.2) with matching `--spring-default-duration` and `--spring-release-duration`
- `--stagger-step: 40ms`
- `--press-scale: 0.97`, `--enter-scale: 0.95`, `--tooltip-scale: 0.97`, `--modal-scale: 0.96`

Layout (documented constants; plain values in `@media`):
- breakpoints 40rem, 48rem, 64rem, 80rem, 96rem
- `--container-sm: 24rem`, `--container-md: 28rem`, `--container-lg: 32rem`, `--container-xl: 36rem`, `--container-2xl: 42rem`, `--container-prose: 65ch`, `--container-page: 80rem`

Z-order: none. The top layer replaces z-index scales, and the only allowed z-index token is `--z-sticky: 1`.

## Component tier

- Named after the element or component, for example `--sheet-radius`, `--sheet-handle-width`, `--popover-radius`, `--tooltip-delay`, `--toast-gap`, `--select-picker-max-height`, `--tab-indicator-height`.
- Each has an empty override hook, e.g. `var(--sheet-radius-override, var(--radius-2xl))`.

## Themes

- `packages/tokens/src/themes/{default,glass,mono}` override only the system tier, the accent inputs and the materials.
- A theme is selected with `data-theme="glass"` on `<html>`, or by importing `webui.dev/css/themes/glass.css`.
- Variants cover `prefers-contrast: more`, `forced-colors: active` and `prefers-reduced-transparency: reduce`.
