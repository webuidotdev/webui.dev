# @ui/tokens

The design tokens: every color, size, radius, shadow, material and motion value, as plain unprefixed CSS custom properties in `@layer ui.tokens`. The sources are [DTCG 2025.10](https://www.designtokens.org/tr/2025.10/format/) JSON; the build emits CSS, three themes and JSON. The naming contract is [`docs/contracts/tokens.md`](../../docs/contracts/tokens.md); design decisions live in [`DESIGN.md`](../../DESIGN.md#palette-and-themes).

Internal workspace package. Users get the files through the published package as `webui.dev/css/tokens.css` and `webui.dev/css/themes/<theme>.css`.

## Use

```css
@layer ui.reset, ui.tokens, ui.base, ui.layouts, ui.components, ui.skins, ui.utilities, ui.mechanics;
@import "@ui/tokens/tokens.css";        /* all tokens, default theme values, media variants */
@import "@ui/tokens/themes/depth.css";  /* optional: switch the whole page to the depth recipe */
```

```css
.card {
  background: var(--material-surface);
  box-shadow: var(--shadow-border);
  border-radius: var(--radius-xl);
  padding: var(--space-4);
  color: var(--color-text-primary);
}
```

- **Color schemes.** Light and dark values come from `light-dark()`, which follows the used `color-scheme`. Set `color-scheme: light dark` on `:root` (the base layer does) or use the `color-scheme` meta. `color-scheme: dark` on any element switches that subtree. Tokens are unregistered custom properties on purpose, so `light-dark()` resolves where each token is used.
- **Themes.** `tokens.css` holds the default theme. A theme file used alone applies to the page. To switch at runtime, import every theme and set `data-theme="default|flat|depth|mono"` on `<html>` or on any element; themes nest.
- **Skins use system tokens only** (`--color-*`, `--material-*`, `--shadow-*`, sizes, motion). The reference ramps (`--gray-7`, `--red-9`, …) exist for the system tier and for themes.

## Tiers

| Tier | What | Examples |
|---|---|---|
| Theme inputs | the few numbers a theme changes | `--accent-hue`, `--accent-chroma`, `--gray-hue`, `--gray-chroma` |
| Reference | 12-step OKLCH ramps and base scales | `--gray-1…12`, `--gray-a1…a12`, `--accent-1…12`, `--red/amber/green/blue-1…12`, `--text-xs…4xl` |
| System | roles that skins, base styles and patterns use | `--color-bg-surface`, `--color-text-secondary`, `--radius-lg`, `--shadow-2`, `--duration-menu` |
| Component | defined by each skin, with an empty override hook | `--sheet-radius: var(--sheet-radius-override, var(--radius-2xl))` |

### Ramp steps

Every ramp has the same 12 roles and the same lightness per step, so step *n* reads equally bright in every hue.

| Step | Role | Step | Role |
|---|---|---|---|
| 1 | page background | 7 | border |
| 2 | subtle background | 8 | strong border, focus ring (3:1 on every background) |
| 3 | component background | 9 | solid fill (white text 4.5:1) |
| 4 | component hover | 10 | solid fill hover |
| 5 | component active | 11 | low-contrast text (4.5:1 up to step 5) |
| 6 | subtle border | 12 | high-contrast text |

`--gray-*` and `--accent-*` are computed in the browser from the theme inputs (fixed lightness per step, chroma = input × a per-step factor), so a brand changes two numbers and the whole ramp follows. `--red-*` (danger), `--amber-*` (warning), `--green-*` (success) and `--blue-*` (info) are static, generated with chroma capped inside sRGB per step. `--gray-a*` are translucent neutrals for overlays on any surface.

## System tokens

### Color

| Group | Tokens |
|---|---|
| Backgrounds | `--color-bg-page`, `-surface` (cards, fields), `-raised` (menus, popovers, dialogs), `-sunken` (wells, code), `-overlay` (scrim), `-inverse` (tooltips), `-hover`, `-active`, `-selected` (translucent, for any surface) |
| Text | `--color-text-primary`, `-secondary`, `-disabled`, `-inverse`, `-link`, `-on-accent`, `-on-danger`, `-on-warning`, `-on-success`, `-on-info` |
| Borders | `--color-border-subtle`, `-default` (decorative), `-strong` (form control boundaries, 3:1), `-focus` (3:1), `-separator` (translucent), `-image` (the 10% hairline inside photos: black in light mode, white in dark mode) |
| Accent | `--color-accent-subtle-bg`, `-subtle-bg-hover`, `-subtle-bg-active` (tint at rest, hovered, pressed: steps 3, 4, 5), `-border`, `-solid`, `-solid-hover`, `-text` |
| Status | the same seven for `danger`, `warning`, `success`, `info`: `--color-danger-subtle-bg` … `--color-danger-text` |

Pair each solid fill with its own text token: `--color-accent-solid` with `--color-text-on-accent`, `--color-danger-solid` with `--color-text-on-danger`. Where `contrast-color()` is supported they are computed from the fill; the fallbacks suit each shipped theme. Soft controls keep the role's text token (`--color-danger-text`) on all three tints.

In forced colors the fills stop carrying meaning: `-solid` and `-solid-hover` become `ButtonFace` (behind `ButtonText` labels), the tints and surfaces become `Canvas`, and shadows and gradients disappear. Text and border tokens become `CanvasText`, `LinkText` or `GrayText`, `--color-border-focus` and `--color-bg-selected` become `Highlight`. So a state (checked, selected, current, pressed, disabled, invalid) must never rest on a fill alone: give it a text or border token or a system color there. `--color-border-image` is the one decorative exception: it becomes `Canvas`, so photos don't get a frame.

### Type

| Tokens | Values |
|---|---|
| `--font-sans`, `--font-mono` | system stacks; explicit platform fonts before `system-ui` so CJK text follows `lang` on Windows |
| `--text-display`, `-title`, `-heading`, `-body`, `-caption` | 30→36px fluid, 24, 18, 16, 13px (in rem) |
| `--text-control` | 14px on fine pointers, 16px on coarse pointers (no zoom on focus) |
| `--leading-display`, `-title`, `-heading`, `-body`, `-caption` | 1.1, 1.2, 1.3, 1.5, 1.4 |
| `--weight-regular`, `-medium`, `-semibold` | 400, 500, 600 |
| `--tracking-display`, `-caps` | −0.02em, 0.05em |
| `--text-xs…4xl` + `--text-xs-leading…` | reference ramp 12→36px, each with a unitless line height |
| `--leading-tight/snug/normal/relaxed`, `--tracking-tight/wide/wider`, `--measure` | 1.25/1.375/1.5/1.625; −0.025/0.025/0.05em; 65ch |

### Space, size, radius

| Tokens | Values |
|---|---|
| `--space-unit`, `--space-1…9` | 4px; 4, 8, 12, 16, 24, 32, 40, 48, 64px (in rem) |
| `--space-fluid-1…4` | 12→16, 16→24, 24→40, 32→64px between 360px and 1280px viewports |
| `--flow-space` | `--space-4`: the space between adjacent blocks of text; set it on a container to change its prose rhythm |
| `--density` | 1; multiplies control paddings |
| `--control-height-sm/md/lg` | 2, 2.5, 3rem; on coarse pointers each is at least `--target-touch` (44, 44, 48px) |
| `--target-min`, `--target-touch` | 24px, 44px |
| `--opacity-disabled` | 0.5 for disabled controls that keep their colors; 1 in forced colors, where disabled is `GrayText` |
| `--radius-xs…4xl`, `--radius-full` | 2→32px (default theme); pills |
| `--radius-conditional` | `--radius-lg`, or square when the element spans the viewport width |

### Depth and materials

| Tokens | Use |
|---|---|
| `--shadow-border`, `--shadow-border-hover` | shadow used as a border for cards, buttons, containers (a ring plus lift in light mode, a light ring in dark mode) |
| `--shadow-1…5` | overlay elevation, from `--shadow-color` × `--shadow-strength` (stronger in dark mode) |
| `--material-surface`, `-raised`, `-overlay` | what surfaces are made of: opaque by default; a theme can make them translucent with the glass values |
| `--material-blur`, `--material-saturate`, `--material-edge` | backdrop filter and top highlight for those materials (`0px` / `100%` / transparent unless the theme is translucent) |
| `--material-glass`, `--glass-blur`, `--glass-saturate`, `--glass-edge` | glass bars in every theme |
| `--blur-sm…2xl` | 8, 12, 16, 24, 40px |
| `--scroll-edge-size`, `--scroll-edge-color`, `--bar-border-width` | sticky bars: a structural border by default, or a scroll-edge fade when a theme sets `--scroll-edge-size` |
| `--focus-ring-width`, `-offset`, `-color` | 2px, 2px, `--color-border-focus` |

```css
.menu {
  background: var(--material-raised);
  backdrop-filter: blur(var(--material-blur)) saturate(var(--material-saturate));
  box-shadow: var(--material-edge), var(--shadow-2), var(--shadow-border);
}
.tab-bar {
  background: var(--material-glass);
  backdrop-filter: blur(var(--glass-blur)) saturate(var(--glass-saturate));
  box-shadow: var(--glass-edge), var(--shadow-3);
  border-block-start: var(--bar-border-width) solid var(--color-border-separator);
}
```

Box shadows disappear in forced colors, so skins add a real `1px solid` border there.

### Layout

`--breakpoint-sm…2xl` (40, 48, 64, 80, 96rem) are documented constants: custom properties do not work inside `@media`, so media queries repeat the values; prefer container queries. `--container-sm…2xl` (24–42rem), `--container-prose` (65ch), `--container-page` (80rem). `--z-sticky: 1` is the only z-index token: overlays use the top layer.

### Motion

| Tokens | Values |
|---|---|
| `--ease-out`, `--ease-in-out`, `--ease-drawer` | `cubic-bezier(0.23, 1, 0.32, 1)`, `(0.77, 0, 0.175, 1)`, `(0.32, 0.72, 0, 1)`. No `--ease-in`. |
| `--duration-instant/press/tooltip/menu/modal/sheet/toast/tab` | 0, 160, 125, 200, 250, 500, 400, 250ms |
| `--duration-hover` | 150ms: color changes on hover and press (background, text, border and shadow colors); movement uses the durations above |
| `--duration-spinner` | 800ms per turn of a spinner or indeterminate ring (linear, infinite); 2400ms under reduced motion |
| `--duration-exit-factor` | 0.75: exits are shorter than entrances |
| `--spring-default` + `--spring-default-duration` | perceptual 0.4s, no bounce: `linear()` over 750ms |
| `--spring-release` + `--spring-release-duration` | perceptual 0.5s, bounce 0.2, after momentum only: `linear()` over 900ms |
| `--stagger-step` | 40ms per item |
| `--press-scale`, `--enter-scale`, `--tooltip-scale`, `--modal-scale` | 0.97, 0.95, 0.97, 0.96 |

Springs come from Motion's spring generator with the perceptual duration as the input; the paired duration includes the settle (the motion looks done at the perceptual duration). Use them together: `transition: transform var(--spring-default-duration) var(--spring-default)`.

## Themes

| Theme | Inputs | Changes |
|---|---|---|
| `default` | accent 266° / 0.2, gray 262° / 0.012 | calm, slightly cool neutrals; one expressive blue-violet accent |
| `flat` | default inputs | no elevation in the page: a plain 1px ring instead of the lifted shadow border, and `--shadow-strength` 0.35, so only floating layers keep a faint shadow |
| `depth` | default inputs | convex controls and cards, concave fields, tracks and pressed states (`--depth-convex`, `--depth-concave` and their sheens), and a convex top edge on raised layers |
| `mono` | gray chroma 0 | pure neutrals, so color appears only in the accent and the status fills; darker secondary text; crisper borders; flatter shadows; tighter radii |

The library ships one neutral look. `flat`, `depth` and `mono` are recipes: token-only files you load, switch with `data-theme`, or copy into a project with `npx webui.dev add <name>-theme`. Glass is a material, not a theme: `--material-glass`, `--glass-blur`, `--glass-saturate` and `--glass-edge` work in every theme.

Each theme file declares every token any theme sets, under `:is(:root:not([data-theme]), [data-theme="<name>"])`. Its specificity beats the base `:root` whatever the import order, a theme used alone applies to the page, and a nested `data-theme` fully resets its subtree. Tokens derived from the inputs are recomputed on every `[data-theme]` element, so ramps follow the subtree's theme. With several theme files imported, set `data-theme` explicitly: without it the last imported theme applies.

## Variants

| Condition | What changes | Baseline |
|---|---|---|
| `prefers-contrast: more` | text, border and solid steps move 15+ lightness points further from backgrounds; translucent materials turn (nearly) opaque; the shadow border strengthens | ✅ |
| `forced-colors: active` | system tokens map to system colors (`Canvas`, `CanvasText`, `LinkText`, `GrayText`, `ButtonFace`/`ButtonText` for solid fills, `Highlight` for selection and focus); `--opacity-disabled` becomes 1 | ✅ |
| `prefers-reduced-transparency: reduce` | materials opaque, backdrop blur and saturation off, scrim more opaque | 🌱 Chromium only; translucency is the fallback |
| `prefers-reduced-motion: reduce` | entrance scales flatten to 1, stagger stops, the release spring loses its bounce, spinners turn three times slower; the other durations stay for crossfades | ✅ |
| `pointer: coarse` | `--text-control` becomes 16px; `--control-height-*` grow to at least `--target-touch` | ✅ |
| `@supports (color: contrast-color(red))` | `--color-text-on-*` computed from their fills | 🆕 progressive, static fallback |

Other features used: `light-dark()` 🆕 (2024), `oklch()` ✅, `color-mix()` ✅, `linear()` easing ✅, `clamp()` ✅, cascade layers ✅, `:is()`/`:where()` ✅.

## Create a brand theme

1. **Pick the inputs.** `--accent-hue` (OKLCH degrees) and `--accent-chroma` (vividness at the solid step) drive the accent ramp; `--gray-hue` and `--gray-chroma` tint the neutrals (0 is pure gray, about 0.01 is a trace of tint). Keep the accent at least 15° away from the status hues (red 25°, amber 70°, green 150°, blue 232°), or it reads as a status.
2. **Check it** without editing any file. The script prints every failing pair and the largest in-gamut chroma for your hue:

   ```sh
   node packages/tokens/scripts/contrast.mjs --accent-hue=300 --accent-chroma=0.19 --gray-hue=300 --gray-chroma=0.01 --theme=default
   ```

3. **Write the theme**, in the same shape as the shipped ones:

   ```css
   @layer ui.tokens {
     :is(:root:not([data-theme]), [data-theme="brand"]) {
       --accent-hue: 300;
       --accent-chroma: 0.19;
       --gray-hue: 300;
       --gray-chroma: 0.01;
       --radius-lg: 0.625rem;
       --font-sans: "Brand Sans", system-ui, sans-serif;
     }
   }
   ```

   Anything in the system tier can be overridden the same way. Unlayered CSS (`:root { --accent-hue: 300 }`) also works and wins over every layer.

Light accents (yellow, green, cyan) change two things. `contrast-color()` gives them dark text, but browsers without it fall back to white, so set `--color-text-on-accent` explicitly. Hover gets darker in light mode and lighter in dark mode, so recheck `text-on-accent on accent-solid-hover` in the report. Hues far from blue reach less chroma at mid lightness; the script tells you when a step would be clipped.

## Contrast gate

`scripts/contrast.mjs` reads `dist/` back, resolves each token as the browser does (cascade, `var()`, `light-dark()`, `color-mix()`, `contrast-color()`) and measures WCAG 2 contrast with culori. It covers every theme, both color schemes, normal and `prefers-contrast: more`, and runs with and without `contrast-color()`. Translucent layers are composited over what they sit on: hover and selected over surfaces, materials over the page, and over black and white content for the worst case. It gates text at 4.5:1 and UI (strong and focus borders, solid fills) at 3:1. It also checks the 15-point separation gain of `prefers-contrast: more` and flags ramp colors outside sRGB. Decorative borders and disabled text are reported, not gated.

## Build

```sh
node packages/tokens/scripts/build.mjs      # dist/ (and regenerated ramp and spring values in src/)
node packages/tokens/scripts/contrast.mjs   # WCAG table; exits 1 on a failing pair
node packages/tokens/scripts/build.mjs --check   # CI: fail if src/ generated sections are stale
```

| Output | Contents |
|---|---|
| `dist/tokens.css` | `@layer ui.tokens { :root { … } }`; tokens that depend on something a theme sets (ramps, most system colors, shadows, materials) also on `:where([data-theme])`, so they re-derive inside a nested theme; then the variant blocks |
| `dist/themes/default.css`, `flat.css`, `depth.css`, `mono.css` | one theme each, standalone or via `data-theme` |
| `dist/tokens.json` | flat `{ "--name": "css value" }` of `tokens.css` |
| `dist/tokens.meta.json` | for docs: tier, type, description, DTCG value, CSS value, variant values, per-theme values, and resolved colors (oklch and hex) per theme and scheme |

### Sources

| File | Holds |
|---|---|
| `src/reference.tokens.json` | ramp recipe (`$extensions.ui.ramps`) with the generated ramp steps; text, leading and tracking scales |
| `src/system.tokens.json` | colors by role, type, space, radius, shadows, materials, focus, layout |
| `src/motion.tokens.json` | easings, durations, springs (`$extensions.ui.spring`, curve generated), stagger, scales |
| `src/themes/{default,flat,depth,mono}.tokens.json` | theme inputs and overrides |

Values are standard DTCG: colors are `oklch` color objects with a `hex` fallback, and sizes are `dimension` in px or rem. What CSS needs beyond that sits in `$extensions.ui`:

| Key | Meaning |
|---|---|
| `dark` | dark-scheme value, emitted with `light-dark()` (per layer for shadows) |
| `css` | the CSS value when it is a formula; `{group.token}` becomes `var(--group-token)` |
| `when` | values under a condition: `contrast-more`, `forced-colors`, `reduced-transparency`, `reduced-motion`, `pointer-coarse`, `contrast-color` |
| `fluid` | `{ min }`: a `clamp()` from `min` to `$value` between 360px and 1280px viewports |
| `unit` | CSS unit for a `number` that DTCG cannot express as a dimension (`em`, `ch`, `%`) |
| `mix` | per-layer opacity of a shadow color, scaled by a number token (elevation shadows) |
| `spring` | spring parameters that generate a `linear()` curve (`$value` is the closest `cubic-bezier`) |
| `emit: false` | documentation-only token (typography composites) |

A theme token that sets `$value` or `css` replaces the base value; its `when` entries merge with the base ones, so a theme keeps the base forced-colors and reduced-transparency values unless it sets its own.

To change the palette, edit the recipe (lightness per step, chroma curves, status hues) and rebuild. The generator caps runtime chroma factors so every shipped theme stays inside sRGB, and nudges a static solid step darker only where white text would drop below 4.5:1.

## Test

`test/tokens.test.ts` loads `dist/` into Chromium, Firefox and WebKit. It checks that every color token resolves in the browser to the build-time value in `tokens.meta.json`, that every token is valid for the property it is meant for, the contract names, theme nesting and, where the engine can emulate them, the media variants.

```sh
pnpm vitest run --config packages/tokens/vitest.config.ts
```
