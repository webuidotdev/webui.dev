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
| `font-family: var(--font-mono, monospace, monospace)` on `code, kbd, samp, pre` | reset | yes | the doubled generic stops browsers from shrinking monospace text; it sits in a `var()` fallback because minifiers collapse the repeat |
| `[hidden]:not([hidden="until-found"]) { display: none !important }` | reset | yes | layered `!important` in the first layer beats later layers |
| universal padding/border reset, unstyled lists/headings/links | — | **no** | the classless base needs the defaults |
| global reduced-motion `!important` kill switch | — | **no** | reduced motion means gentler, not zero; handled through duration tokens |
| font smoothing (`-webkit-font-smoothing`) | — | **no** | macOS only; the platform's text rendering stays |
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
| durations | hover color 150, press 160, tooltip 125, menu/popover 200, modal 250, toast 400, sheet 500 ms; a spinner turn 800 ms | UI stays under 300 ms except sheets and toasts |
| springs | default: perceptual `{ duration: 0.4, bounce: 0 }` → `linear()` over 750 ms; release: `{ duration: 0.5, bounce: 0.2 }` → 900 ms, only after momentum | Motion's spring semantics: the design duration is perceptual (when the motion looks done), and the paired CSS duration includes the settle. JS springs (`createScrub`) take the same perceptual values. |

Recipes:
- popover, menu and select: `scale(0.95)` + opacity from `--transform-origin`;
- tooltip: `scale(0.97)`, 125 ms, and instant once a sibling is open;
- modal: `scale(0.96)`, centered;
- sheet: `translateY(100%)`;
- toast: `ease`, 400 ms;
- press: `scale(0.97)`;
- stagger: 30–80 ms via `sibling-index()`.

### Motion behavior
| Topic | Decision | Rationale |
|---|---|---|
| View transitions and morphs | instant under `prefers-reduced-motion: reduce`; the update still happens | a morph is movement across the page |
| Morph names | set through an adopted stylesheet in `@layer ui.mechanics` with `!important`; a temporary `id` only when the element has none; both removed afterwards | no inline `style` on author nodes, and the name wins over any author `view-transition-name` for the length of the morph |
| Scrub release | a spring built from the values above that starts at the release velocity; the release spring only after a flick, and the caller chooses it | no jump at release; bounce only after momentum |
| Sortable | keyboard moves don't animate; item shifts and drops use `--ease-out` at 250 ms | keyboard-initiated actions never animate |
| Segmented control | keyboard changes don't animate the thumb | keyboard-initiated actions never animate |
| Mouse drags on scroll surfaces | block text selection outside editable fields and suppress the click that follows | a drag is neither a selection nor a click |
| CloseWatcher shim | Escape only; a cancelable `cancel` needs a trusted user activation since the last close request; Android back is not emulated through history | follows the spec's activation rule; history-synced overlays are left to apps (plan §3.5) |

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

## Classless base and components

| Topic | Decision | Rationale |
|---|---|---|
| Control boundaries | inputs, checkboxes, radios and the off switch use `--color-border-strong` | 3:1 against their surroundings (WCAG 1.4.11) |
| Range | stays native, colored with `accent-color` | a custom track can't show its fill in Chromium or WebKit without JS. Known gap: Chromium's native unfilled track stays light in dark mode. |
| Classless button | neutral; the one primary action opts in with `data-variant="solid"`, as the starters do | one filled action per view |
| Customizable select | `appearance: base-select` only on fine pointers | touch keeps the native picker, as in the `select-picker` spec |
| Tones | `data-tone` sets registered, non-inherited `--tone-*` properties | a tone applies only to the element that carries it; children opt in explicitly |
| Scheme islands | `data-color-scheme="light\|dark"` pins a subtree and resets its text color and background; a pinned `color-scheme` meta is honored | nothing on the page mixes schemes |
| Overlay exits | exit transitions only under `@supports (overlay: auto)`; elsewhere overlays close instantly | without `overlay`, Safari and Firefox would render the closing element outside the top layer |
| Modal dialog | becomes a bottom sheet below 40rem (`translateY`, `--duration-sheet`, `--ease-drawer`) | the plan's phone presentation (plan §4.3) |
| Forced-colors state cues | text or border tokens, or system colors. Custom controls, progress and meter paint with `Highlight` and `CanvasText` under `forced-color-adjust: none`; base resets `accent-color: auto`; invalid fields get a heavier border. | every `--color-*-solid` maps to `ButtonFace`, which made `accent-color` invisible and can't mark a state |
| Text-box trim | `text-box: trim-both cap alphabetic` on the `span` children of buttons and badges only; bare text is centered by `line-height` | trim doesn't apply to flex containers |
| Image hairline | `--color-border-image` outline inside photos and video; skipped for `.svg` sources | SVG sources are usually drawings with transparent edges |
| Keyframe names | `ui-*` in the CSS package; `<tag>-*` in skins | plain names that can't collide with each other |

Token gaps found while building the CSS, and how they were closed:

| Need | Resolution |
|---|---|
| hover color duration | `--duration-hover` (150 ms); it replaced `--duration-press` for color changes |
| soft variant hover and press fills | `--color-{accent,danger,warning,success,info}-subtle-bg-hover` and `-active` (ramp steps 4 and 5); they replaced a 12% / 20% mix of the subtle and solid fills |
| image outline | `--color-border-image` (`Canvas` in forced colors) |
| space between text blocks | `--flow-space`, moved from the base layer into the tokens |
| disabled opacity | `--opacity-disabled` (0.5; 1 in forced colors, where `GrayText` carries the state) |
| touch control heights | `--control-height-*` are at least `--target-touch` on coarse pointers |
| spinner duration | `--duration-spinner` (800 ms per turn) |
| badge heights | stay raw values inside the `--badge-height` component token |

## Palette and themes
Sources, generator and the contrast gate live in `packages/tokens` (see its README). Values below are the shipped ones; the gate (`node packages/tokens/scripts/contrast.mjs`) must pass after any change.

| Topic | Decision | Rationale |
|---|---|---|
| Ramp model | 12 role steps; one lightness table shared by every hue; chroma = peak × a per-step curve | step *n* reads equally bright in every hue; vividness peaks at the solid step and fades at both ends |
| Lightness (light) | 0.993, 0.979, 0.958, 0.935, 0.91, 0.87, 0.81, **0.62**, 0.545, 0.505, 0.48, 0.245 | step 8 is the focus ring and control boundary, so it must reach 3:1 on every background; the big jump sits between 7 and 8 |
| Lightness (dark) | 0.165, 0.198, 0.232, 0.262, 0.293, 0.33, 0.39, 0.555, 0.535, 0.565, 0.77, 0.95 | solids keep white text (4.5:1); focus still 3:1 over hovered surfaces; steps 8–10 share a lightness band and differ in chroma |
| Runtime ramps | `--gray-*` and `--accent-*` are computed from `--{gray,accent}-{hue,chroma}` | a brand theme changes two numbers; the generator caps per-step factors so every shipped theme stays inside sRGB |
| Status ramps | red 25°, amber 70°, green 150°, blue 232°; chroma capped at 95% of sRGB per step; solid steps nudged darker only where white text would drop below 4.5:1 | every hue keeps the same share of what it can reach; info stays 25°+ from every shipped accent |
| Dark mode | backgrounds carry less chroma (curve 0.07–0.35); text steps lighter; hover lightens in dark and darkens in light | vividness drops in dark; hover stays within white-text contrast |
| Surfaces | page = step 1; surface and raised are white in light, steps 2 and 3 in dark; sunken is darker than its surroundings in both schemes | higher reads lighter in both schemes |
| Interaction fills | `--color-bg-hover/active` = gray alpha 3/4; `--color-bg-selected` = 12% accent tint; separators = gray alpha 6 | translucent fills work on every surface |
| Text on fills | one token per fill: `--color-text-on-accent`, `-on-danger`, `-on-warning`, `-on-success`, `-on-info`; `contrast-color()` where supported, static fallback per theme | a light brand accent gets dark text without breaking the status fills |
| Brand accents | a light accent (yellow, green, cyan) sets `--color-text-on-accent` explicitly and rechecks its solid-hover pair; `contrast.mjs --accent-hue --accent-chroma` flags failing pairs and suggests the maximum chroma per hue | browsers without `contrast-color()` fall back to the static white text |
| Disabled text | step 8 (about 3.6:1) | exempt from minimums, still legible |
| Default theme | accent 266° / 0.2, gray 262° / 0.012 | calm, slightly cool neutrals; one expressive blue-violet |
| Glass theme | accent 257° / 0.18, gray 250° / 0.016; surfaces 80/84%, raised and overlay 86/90%, bars 66/74% opaque (light/dark); blur 20px + saturate 180%; top edge highlight; radius-lg 14px; shadow strength 1.2; 2.5rem scroll-edge fade and no bar border | bar opacity keeps primary text at 4.5:1 over any content (bars carry primary text and icons only); overlays keep secondary text at 4.5:1 |
| Mono theme | chroma 0; near-black fills (light) and near-white fills with dark text (dark); status fills turn pastel with dark text in dark mode; secondary text = 70% step 11 + 30% step 12; subtle, default and strong borders at steps 7, 8 and 11; shadow strength 0.8; radius-lg 6px | high contrast without a hue; every solid fill in a scheme takes the same text color |
| Theme mechanics | each theme file declares every token any theme sets, under `:is(:root:not([data-theme]), [data-theme="…"])`; derived tokens are re-declared on `:where([data-theme])` | themes win over the base whatever the import order, work standalone and nest without leaking |
| `prefers-contrast: more` | text, border and solid steps move 15+ lightness points further from backgrounds; materials opaque; stronger shadow border | the contrast preference is honored across themes and brand inputs |
| `forced-colors: active` | fills → `ButtonFace` with `ButtonText` labels; `Highlight` only for selection and focus; text → `CanvasText`/`LinkText`/`GrayText`; backgrounds and materials → `Canvas` | with the UA backplate (`forced-color-adjust: auto`), `HighlightText` labels turn invisible |
| `prefers-reduced-transparency` | materials opaque, backdrop blur 0, scrim more opaque | 🌱 Chromium only; translucency is the fallback |
| `prefers-reduced-motion` | entrance scales → 1, `--stagger-step` → 0ms, release spring → default spring, spinners turn three times slower; press scale and durations stay | gentler, not zero; a spinner keeps turning because it reports status |
| Not yet | P3 enhancement of accents | the ramps are sRGB-safe; add a `color-gamut: p3` layer once measured |

## Starters, patterns and CSP

| Topic | Decision | Rationale |
|---|---|---|
| CSP delivery | response headers only (`_headers` or the server), never a meta tag. `script-src` lists the hashes of the inline scripts; `style-src` allows only `'self'` and the CDN, with no inline styles. | plan §7.1 |
| Speculation rules | allowed by their hash, not by `'inline-speculation-rules'`; this replaces plan §7.1 item 11 | tested: Chromium 153 ignores the keyword once a policy has a hash (the rules were blocked), and WebKit 26.6 logs it as an invalid source; hashes are clean in all three engines |
| Hashes | `npx webui.dev new` recomputes them; Vite starters hash the built inline scripts; Nuxt starters write them after `nuxt generate` | a changed inline script needs a new hash |
| Polyfill styles | `interestfor`'s injected `<style>` (three `@property` rules for the interest delays) moves into a constructable stylesheet, so starters keep a strict `style-src` with no style hash | strict `style-src` blocks the `<style>` in the engines that load the polyfill (Firefox and WebKit); without the registrations the polyfill reads its delays as 0 |
| Theme colors | the `theme-color` metas (one per scheme) and the manifest colors use the default theme's page background, computed when the starters are built | Chromium tints its toolbar with them; Safari samples the page |
| Validated form | the pattern ships an optional script: `aria-invalid` and the message as a description while a field is invalid, and an error summary that takes focus on a failed submit | native constraint validation and the `:user-invalid` messages work without it; the script adds only what CSS can't do |
