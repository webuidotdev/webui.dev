# Skins

A skin is the default look of one element: `src/skins/<tag>.css`. Elements are headless, so everything visual about them lives here and nowhere else. A skin is removable (import the CSS without it) and ejectable (`npx webui.dev eject <tag>`).

Start from [`_template.css`](./_template.css). Files starting with `_` are never built.

## How a skin is picked up

- `node packages/css/scripts/build.mjs` finds every `src/skins/*.css` and rewrites the generated `skins` section of `src/index.css`, so the skin is part of `webui.dev/css`. It also ships alone as `webui.dev/css/skins/<tag>.css`.
- The build fails on a style rule outside `@layer ui.skins`. `build.mjs --check` fails when `src/index.css` is stale (CI).
- Pages that load `src/index.css` from source (the playground) see a new skin after the next build.

## Rules

From [`docs/contracts/element-api.md`](../../../../docs/contracts/element-api.md) §8, [`docs/contracts/tokens.md`](../../../../docs/contracts/tokens.md) and [`DESIGN.md`](../../../../DESIGN.md):

- **Layer.** Everything inside `@layer ui.skins { … }`. `@property` and `@keyframes` may sit outside it; keyframe names start with the tag (`sheet-view-…`).
- **Selectors.** The tag, `:state()`, ARIA attributes, `[data-part]` and `::part()`. Wrap them in `:where()` so authors override any rule with one class. Never style by class names the element writes: it writes none.
- **Tokens only.** System tokens (`--color-*`, `--material-*`, `--shadow-*`, `--radius-*`, `--space-*`, motion), never the ramps (`--gray-7`). No raw colors except `transparent` and `currentColor`; system colors (`CanvasText`, `Highlight`) only inside `@media (forced-colors: active)`. Solid fills pair with their own text token (`--color-text-on-danger` on `--color-danger-solid`).
- **Component tokens.** Named after the element, each reading an empty override hook: `--sheet-radius: var(--sheet-radius-override, var(--radius-2xl))`.
- **Every state.** Rest, hover (gated), active, focus-visible, disabled, invalid, loading, open, starting, ending, dragging, reduced motion, forced colors (see below), dark (automatic through `light-dark()` tokens), right-to-left.
- **Sizes and states from tokens.** Control heights from `--control-height-*` (they grow to the 44px touch target on coarse pointers, so no pointer rules are needed); tinted fills step through `--color-*-subtle-bg`, `-subtle-bg-hover`, `-subtle-bg-active`; a disabled control that keeps its colors fades with `opacity: var(--opacity-disabled)`; photos take the `--color-border-image` hairline.
- **Before definition.** `:not(:defined)` rules scoped to the tag that approximate the final layout.
- **Pseudo-elements an engine may not know.** Never list `::picker(select)`, `::picker-icon` or `::checkmark` in a selector list with other selectors. A selector list is invalid as a whole when one selector in it is, so an engine without the customizable select (Firefox) drops the entire rule, the other selectors included (for example a `::part()` selector for a fallback). Write such rules in pairs: one for the pseudo-element, one for everything else. The same goes for any pseudo-element or pseudo-class that isn't in every engine yet, such as `::scroll-button()` and `::scroll-marker`.

## Forced colors

Windows high contrast and other forced-color modes (`@media (forced-colors: active)`, ✅ Baseline) replace the palette with a few system colors. Every fill goes: the `-solid` tokens become `ButtonFace` behind `ButtonText`, and the tints, surfaces and materials become `Canvas`. Box shadows, gradients and translucency go too. Text and border tokens stay readable (`CanvasText`, `LinkText`, `GrayText`), and so does any system color you set.

**No state may rest on a fill, a shadow or a gradient alone.** In a forced-colors block, give every state a cue with a system color, or with a text or border token:

| State | Cue in forced colors |
|---|---|
| checked, selected, current, pressed | `Highlight` fill with `HighlightText`, plus `forced-color-adjust: none` (the text backplate would hide `HighlightText`) |
| open, expanded | a shape that survives: the visible panel, a chevron that turns, or an underline on the trigger (`Highlight` stays for selection and focus) |
| disabled | `GrayText` (`--color-text-disabled`) for text and edges, at full opacity (`--opacity-disabled` is 1 here) |
| invalid | a 2px `CanvasText` border next to the message |
| loading | an indicator that keeps its shape: no transparent border side and no drawing made of a gradient alone, or `forced-color-adjust: none` on the indicator |
| focus | the outline in `--focus-ring-color` (`Highlight`); mark other states with a fill or a border, never another outline, so they can't replace the ring |

- Never use a fill token as a border, outline, underline or indicator. The solids (`--color-*-solid`, `-solid-hover`) turn `ButtonFace`, and the tints (`--color-*-subtle-bg*`), surfaces (`--color-bg-page`, `-surface`, `-raised`, `-sunken`, `-inverse`) and materials turn `Canvas`, so they vanish. Only `--color-bg-selected` (`Highlight`) stays visible.
- An icon drawn as a mask over a `currentColor` background turns into `Canvas` in Chromium: set `background-color: CanvasText` for it in the forced-colors block.
- `forced-color-adjust` has limited availability (Chromium and Firefox, the engines that have forced colors): use it only inside the forced-colors block, on the smallest element that needs it.
- Check a skin with Chromium's forced-colors emulation in a light and a dark palette. `_template.css` shows the pattern.

## Surfaces

- Depth is a shadow used as a border: `box-shadow: var(--shadow-border)`, `var(--shadow-border-hover)` on hover. Real borders only for inputs, dividers, table cells and focus.
- Overlays are made of a material: `background: var(--material-overlay)` (or `-raised`), `backdrop-filter: blur(var(--material-blur)) saturate(var(--material-saturate))`, `box-shadow: var(--material-edge), var(--shadow-3), var(--shadow-border)`. Bars use `--material-glass`, `--glass-blur`, `--glass-saturate`, `--glass-edge` and `--bar-border-width`.
- Concentric radii: inner radius = outer radius − padding, e.g. `calc(var(--popover-radius) - var(--popover-padding))`.
- Box shadows vanish in forced colors: keep a `1px solid transparent` border (forced colors paint it) or set `border-color: CanvasText` in a forced-colors block.

## Motion

Values from DESIGN.md, all as tokens:

| What | How |
|---|---|
| Popover, menu, select | `scale: var(--enter-scale)` + opacity, from `var(--transform-origin)`, `var(--duration-menu)`, `var(--ease-out)` |
| Tooltip | `scale: var(--tooltip-scale)`, `var(--duration-tooltip)`; `:state(instant)` sets the duration to 0 |
| Modal | `scale: var(--modal-scale)`, centered, `var(--duration-modal)` |
| Sheet | `translate: 0 100%`, `var(--duration-sheet)`, `var(--ease-drawer)` |
| Toast | `ease`, `var(--duration-toast)` |
| Press | `scale: var(--press-scale)`, `var(--duration-press)`, `var(--ease-out)`; `data-press="static"` opts out |
| Hover and press color | background, text, border and shadow colors over `var(--duration-hover)`, `ease` |
| Spinner | one turn per `var(--duration-spinner)`, `linear`, infinite; the token slows down by itself under reduced motion |
| Drag release | `var(--spring-release)` over `var(--spring-release-duration)`, only after momentum |
| Stagger | `calc((sibling-index() - 1) * var(--stagger-step))` |

- Exits are faster: `calc(<duration> * var(--duration-exit-factor))`. Spatial overlays leave the way they came in.
- Author movement under `@media (prefers-reduced-motion: no-preference)`; under `reduce` keep opacity and color (the tokens already flatten the entrance scales). Focus, press feedback and spinners stay.
- Hover color behind `@media (hover: hover)`, hover motion behind `(hover: hover) and (pointer: fine)`.
- Transitions for anything that can be re-triggered. Never animate keyboard-initiated or constant (100+ a day) actions. Only `transform`-family properties, `opacity` and `filter` move; `will-change` only during a gesture.
- Top-layer exits need `display` and `overlay` with `transition-behavior: allow-discrete`. Put them under `@supports (overlay: auto)`: without `overlay` the element leaves the top layer before the exit ends.

## The base under your element

The classless base already styles native `dialog`, `[popover]`, `button`, form controls and `details`. An element that turns one of them into something else (a sheet's dialog, a menu's popover host) resets what it replaces, in its skin or its document mechanics, for example:

```css
@layer ui.skins {
  :where(dialog:has(> sheet-view)) {
    padding: 0;
    border: 0;
    background: none;
    box-shadow: none;
    scale: none;
    translate: none;
    transition: none;
  }
}
```

### Option highlight in the customizable select

The base gives the options of a customizable select (`appearance: base-select`) one highlight: a `--color-bg-hover` fill on the pointer's row (behind `(hover: hover)`) and the keyboard's row, a `--duration-hover` fade and an inset focus ring. A skin that draws its own highlight replaces all of it from its rest rule on the option, which wins over any base state because skins are a later layer:

```css
@layer ui.skins {
  :where(my-picker) :where(option) {
    background-color: transparent;   /* the base's hover and focus fill */
    transition: none;                /* or the skin's own */
    outline-offset: -2px;            /* the skin's own ring */
  }
}
```

The base can't scope its highlight away from wrapped selects: it doesn't know which elements wrap one. `select-picker`'s skin does exactly this.

## Tests

Element tests never import skins: behavior and accessibility must work with no CSS.
