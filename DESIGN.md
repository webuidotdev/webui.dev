# Design decisions

This is the decision record for the design system. Reviews (`better-interface`, `review-animations`, `improve-animations`) read it, so documented choices aren't re-argued. Each entry states the decision, the rationale and its source.

## Principles
- Good defaults over options. Everything is beautiful and correct out of the box, and edge cases are handled invisibly.
- Calm surfaces, one expressive accent, one filled action per view.
- Motion only with a purpose (spatial consistency, state, feedback, preventing jarring changes). Keyboard-initiated and high-frequency UI never animates.
- Plain UI names everywhere.

## Defaults (reset and base)

The reset rules were chosen after surveying nine current reset and default stylesheets in September 2026. The references are credited on the website's acknowledgements page, not in sources.

| Rule | Layer | Decision | Rationale |
|---|---|---|---|
| `box-sizing: border-box` on `*, ::before, ::after, ::backdrop, ::file-selector-button` | reset | set directly | inheriting it breaks components |
| `margin: 0` | reset | all elements except `dialog, [popover]` | the UA centers both with `margin: auto`; no surveyed library exempts `[popover]` |
| `text-size-adjust: none` (+ `-webkit-`, `-moz-`) | reset | yes | stops iOS landscape inflation; Firefox Android's prefixed form accepts keywords only |
| `overflow-wrap: break-word` on `html` | reset | yes | inherited guard against overflow |
| `interpolate-size: allow-keywords` | reset | under `no-preference` | only has an effect when animating to `auto` (Chromium) |
| media `display: block; max-inline-size: 100%` | reset | yes | no baseline gaps or overflow |
| form controls `font: inherit` + feature/variation settings + letter-spacing | reset | yes | controls otherwise use a ~13 px system font |
| `b, strong { font-weight: bolder }`, `code…{ font-size: 1em }`, table collapse, `summary { display: list-item }` | reset | yes | cheap cross-browser fixes |
| `[hidden]:not([hidden="until-found"]) { display: none !important }` | reset | yes | layered `!important` in the first layer beats later layers |
| universal padding/border reset, unstyled lists/headings/links | — | **no** | the classless base needs the defaults |
| global reduced-motion `!important` kill switch | — | **no** | reduced motion means gentler, not zero; handled through duration tokens |
| tap highlight removal | base | only together with `:active` styles | feedback must not disappear |
| root `font-size` in px | — | **never** | `text-scale` and OS text size must work |

## Type roles
| Role | Size / line-height / weight | Notes |
|---|---|---|
| Display | 36 / 1.1 / 600 (fluid) | tracking −0.02em |
| Title | 24 / 1.2 / 600 | |
| Heading | 18 / 1.3 / 600 | |
| Body | 16 / 1.5 / 400 | 60–75ch measure |
| Caption | 13 / 1.4 / 400 | uppercase labels +0.05em |
| Control | 14 on fine pointers, 16 on coarse | no iOS input zoom |

`font-optical-sizing: auto`; `tabular-nums` for changing values; `text-wrap: balance` on headings and `pretty` on descriptions. The system font stack puts explicit platform fonts first, so CJK follows `lang` on Windows.

## Color
- OKLCH 12-step ramps per hue (the role steps are listed in `docs/contracts/tokens.md`): one neutral, one accent, and statuses only when shown.
- Semantic naming: `--color-{text|bg|border|accent|status}-{variant}-{state}`. Skins never use ramps directly.
- WCAG is the gate (4.5:1 for text, 3:1 for large text and UI); APCA breaks ties. Measured on rendered pairs, including translucent surfaces.
- Dark mode swaps roles and drops vividness by 1–2 steps. One mechanism: `color-scheme` + `light-dark()`.

## Surfaces and depth
- A shadow used as a border: light `0 0 0 1px oklch(0 0 0/.06), 0 1px 2px -1px oklch(0 0 0/.06), 0 2px 4px oklch(0 0 0/.04)`, dark `0 0 0 1px oklch(1 0 0/.08)`.
- Real borders only for inputs, dividers, table cells and focus.
- Glass: `backdrop-filter: blur(20px) saturate(180%)` + a bright top edge. Never translucent on translucent. Opaque under `prefers-reduced-transparency`.
- Concentric radii: outer = inner + padding.

## Motion values
| Token | Value | Source |
|---|---|---|
| `--ease-out` | `cubic-bezier(0.23, 1, 0.32, 1)` | enter/exit default |
| `--ease-in-out` | `cubic-bezier(0.77, 0, 0.175, 1)` | on-screen movement |
| `--ease-drawer` | `cubic-bezier(0.32, 0.72, 0, 1)` | sheets |
| durations | press 160, tooltip 125, menu/popover 200, modal 250, toast 400, sheet 500 ms | UI stays under 300 ms except sheets and toasts |
| springs | default `{ duration: 0.4, bounce: 0 }`; release `{ duration: 0.5, bounce: 0.2 }` only after momentum | |

Recipes:
- popover, menu and select: `scale(0.95)` + opacity from `--transform-origin`;
- tooltip: `scale(0.97)`, 125 ms, and instant once a sibling is open;
- modal: `scale(0.96)`, centered;
- sheet: `translateY(100%)`;
- toast: `ease`, 400 ms;
- press: `scale(0.97)`;
- stagger: 30–80 ms via `sibling-index()`.

## Resolved conflicts between the skill families
| Topic | Decision |
|---|---|
| Press feedback | `scale(0.97)` 160 ms `--ease-out`; `data-press="static"` opts out |
| Curves | Emil Kowalski's custom curves; no `--ease-in` token exists |
| Stagger | 30–80 ms per list item; ~100 ms chunks for page sections |
| Exits | spatial overlays leave along their entry path; everything else exits softer and shorter |
| Bounce | 0 by default; ≤ 0.2 only after momentum; never on icons |
| Selection | `user-select: none` + `-webkit-touch-callout: none` on buttons, drag handles and gesture surfaces, never on text or links |
| Hover | motion behind `(hover: hover) and (pointer: fine)`; color-only hover behind `(hover: hover)` |
| Reduced motion | motion authored under `no-preference`; gentler alternatives (crossfades) under `reduce` |
| Theme switch | transitions suppressed during the switch; the `theme-reveal` pattern is opt-in |
| Tab indicator | animated 250 ms by default; the app starter sets `--duration-tab: 0ms` for work tools |
| Sticky chrome | scroll-edge fade in the glass theme; structural borders in default and mono |
| `will-change` | only while a gesture is active or after measured stutter |
| Input zoom | 16 px on coarse pointers; no scaling tricks |
| Overscroll | inner scrollers `contain`, except inside sheets where chaining is the dismiss gesture; the app starter sets `none` on `html` |
| Viewport units | `100dvh` for the app shell and sheets, `100svh` for heroes; safe areas on fixed bars, toasts and sheet panels |
| `text-size-adjust` | `none` with prefixes (equivalent to `100%` in WebKit; keyword-only in Firefox Android) |

## Focus, targets, icons, spacing
- **Focus:** the browser ring + `outline-offset: 2px`, or `outline: 2px solid var(--color-border-focus)` passing contrast against every surface it crosses. `Highlight` in forced colors.
- **Targets:** 24 px minimum, 40 px on desktop, 44 px on touch. They are extended with a non-overlapping `::after`.
- **Icons:** `currentColor`; 1–1.25em; stroke 1.5/2/2.5 px matched to text weight 400/600/700; outline at rest and filled when active; icon-side padding −2 px for optical balance.
- **Spacing:** the gap between groups is at least 2× the gap within one; 12 px between bordered controls; 24 px around borderless groups; 16 px phone margins; scrollers peek 16–32 px.
