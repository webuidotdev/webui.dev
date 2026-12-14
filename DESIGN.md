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
| `box-sizing` on `::details-content` and `::picker(select)` | reset | separate rules | an unknown pseudo-element in a selector list drops the whole rule |
| `font-size-adjust: from-font` on `:root` | base | yes | fallback fonts keep the first font's x-height while a web font loads or fails (newly available; elsewhere fonts keep their own scale) |
| `font-variant-numeric: lining-nums` on headings, `slashed-zero` on code, kbd and samp | base | yes | old-style figures dip in headings; 0 and O differ in code |
| `hyphens: auto` on paragraphs, list items, definitions, captions and quotes, `hyphenate-limit-chars: 10 4 4` | base | yes | narrow columns break long words in the language of the nearest `lang`; code stays `manual` |
| `hanging-punctuation` | base | `p, blockquote, li, dd, figcaption` | quotes hang in Safari; elsewhere they stay inside |
| `::selection` | base | the accent at 28% under the text | text keeps its color; forced colors keep the system pair |
| `::highlight(match)` | base | the `<mark>` tint | elements mark search matches without extra DOM |
| `caret-color` | base | `--color-accent-text` in text fields | the insertion point is easy to find |
| `isolation: isolate` on the app root | — | **no** | the root's id belongs to the app (`#app`, `#__nuxt`), so the starters set it where they own the root |
| `translate="no"` on code | — | markup, not CSS | the site's code blocks and the starters' samples carry the attribute |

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

**The website's type** is a visitor's choice beside the accent: Geologica + Martian Mono (the default), Geist + Geist Mono, Inter + JetBrains Mono, Nunito + JetBrains Mono, or the system fonts. All are self-hosted variable fonts with Latin and Cyrillic, so the planned Russian and Ukrainian pages need nothing else; a face downloads only when used. Code in the default set uses Martian Mono at 87.5% width, because its normal width is wide. The library itself keeps the system stack.

## Color
- OKLCH 12-step ramps per hue (the role steps are listed in `docs/contracts/tokens.md`): one neutral, one accent, and statuses only when shown.
- Semantic naming: `--color-{text|bg|border|accent|status}-{variant}-{state}`. Skins never use ramps directly.
- WCAG is the gate (4.5:1 for text, 3:1 for large text and UI); APCA breaks ties. Measured on rendered pairs, including translucent surfaces.
- Dark mode swaps roles and drops vividness by 1–2 steps. One mechanism: `color-scheme` + `light-dark()`.

## Surfaces and depth
- A shadow used as a border: light `0 0 0 1px oklch(0 0 0/.06), 0 1px 2px -1px oklch(0 0 0/.06), 0 2px 4px oklch(0 0 0/.04)`, dark `0 0 0 1px oklch(1 0 0/.08)`.
- Real borders only for inputs, dividers, table cells and focus.
- Glass: `backdrop-filter: blur(20px) saturate(180%)` + a bright top edge. Never translucent on translucent. Opaque under `prefers-reduced-transparency`. Glass is a **material** for the functional layer (bars, floating chrome), never the content layer.
- Concentric radii: outer = inner + padding.
- **Depth is the design** (decided 2026-11-13, replacing the flat, depth and mono recipes): the page is a plane lit from above, and every surface sits on one of four layers.
  - **Concave** (−1, sunk into the page): fields, tracks, checkboxes, code, wells, pressed controls. `--color-bg-sunken`, `--depth-concave`, `--depth-concave-sheen`.
  - **Plane** (0): the page and its text. No edge.
  - **Convex** (+1, rises from it): buttons, cards, chips, thumbs, keys. `--color-bg-raised`, `--depth-convex`, `--depth-convex-sheen`, and `--depth-convex-specular`, a radial glint of reflected light above the top edge (white 22% / 7%, fading by 60%).
  - **Floating** (+2, detached): menus, popovers, toasts, sheets, dialogs. `--material-overlay`, `--material-edge` plus `--shadow-3`…`--shadow-5`.
  - `data-depth="concave|convex|floating"` puts any surface on a layer; cards take `class="floating|concave"` (convex by default).
  - **Convex** (raised) surfaces: a lighter top inset `inset 0 1px 0`, a darker bottom inset `inset 0 -1px 0`, and a one-hue gradient lighter at the top. Insets and gradient are white and black at low alpha over the surface, so they keep its hue (values in the Depth values row).
  - **Concave** (wells, pressed states): the inverse, with the dark inset on top, the light inset at the bottom and the gradient darker at the top.
  - Rules:
    - blur stays ≤ 2 px;
    - overlaps and perspective add depth only where they also show hierarchy;
    - a real 1 px border always draws the edge, because forced colors drop `box-shadow` and gradients;
    - per-scheme strengths are smaller in dark mode;
    - animate `opacity` and `transform`, never the shadows.

  Correction recorded: the first brief paired the highlight with `y: -2px`. A negative inset offset paints along the bottom edge, so that pairing draws a well, not a raised surface.

## Motion values
| Token | Value | Source |
|---|---|---|
| `--ease-out` | `cubic-bezier(0.23, 1, 0.32, 1)` | enter/exit default |
| `--ease-in-out` | `cubic-bezier(0.77, 0, 0.175, 1)` | on-screen movement |
| `--ease-drawer` | `cubic-bezier(0.32, 0.72, 0, 1)` | sheets |
| durations | hover color 150, press 160, tooltip 125, menu/popover 200, modal 250, toast 400, sheet 500 ms; a spinner turn 800 ms | UI stays under 300 ms except sheets and toasts |
| springs | snappy: perceptual `{ duration: 0.25, bounce: 0 }` → `linear()` over 500 ms, for small controls that change in place; default: `{ duration: 0.4, bounce: 0 }` → 750 ms; bounce: `{ duration: 0.45, bounce: 0.2 }`, only for confirmations people trigger (a like, a finished step), never routine UI; release: `{ duration: 0.5, bounce: 0.2 }` → 900 ms, only after momentum. Bounce and release fall back to the default spring under reduced motion | Motion's spring semantics: the design duration is perceptual (when the motion looks done), and the paired CSS duration includes the settle. JS springs (`createScrub`) take the same perceptual values. |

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
| State changes | every state change gets light motion: 100–200 ms of `opacity` and `transform` on toggles, swaps, counters, theme and tabs. Actions people repeat from the keyboard stay instant (the row on keyboard-initiated actions below), and reduced motion turns movement into crossfades. | an instant jump reads as a glitch; motion on high-frequency keyboard actions reads as slowness (decided 2026-11-10) |
| View transitions and morphs | instant under `prefers-reduced-motion: reduce`; the update still happens | a morph is movement across the page |
| Morph fallback | an element-scoped view transition where it captures the top layer, a document one otherwise, and a Web Animations FLIP + crossfade where view transitions are missing or abort. The same names and classes are used on open and close. | the reverse must mirror the forward, and engines without view transitions still need continuity |
| Morph corner | both snapshots are pinned (`object-position`) to the corner of the larger box that the smaller one holds, measured after the update; the same corner opens and closes | a panel that anchoring flipped above or toward the start no longer slides inside its group, and the reverse mirrors the forward |
| Morph under reduced motion | no morph: pop-over opens with its own fade, whose entrance scale is already 1 | a crossfade, not movement across the page |
| Morph keys | any key or press finishes a running morph, so it lands on the real panel instead of the snapshots | typing into an autofocused field mustn't wait for an animation |
| Morph names | set through an adopted stylesheet in `@layer ui.mechanics` with `!important`; a temporary `id` only when the element has none; both removed afterwards | no inline `style` on author nodes, and the name wins over any author `view-transition-name` for the length of the morph |
| Scrub release | a spring built from the values above that starts at the release velocity; the release spring only after a flick, and the caller chooses it | no jump at release; bounce only after momentum |
| Keyboard-initiated actions | never animate, enforced at runtime: elements ask `keyboardInitiated()` (`@ui/core`, `controllers/modality.ts`: the last input's kind, from one set of passive capture listeners on the window) when a command, a method call or a toggle arrives, and set `:state(instant)` for the skin. A lone modifier key doesn't count as keyboard input, and a `pointermove` counts only when the pointer really moved (WebKit fires one at a resting cursor when a popover appears under it). | a `command` event or a method call says nothing about how it was triggered; one shared tracker replaces per-element copies |
| Sortable | keyboard moves don't animate; item shifts and drops use `--ease-out` at 250 ms, not a spring (the spec follows this) | keyboard-initiated actions never animate; a drop lands where the pointer let go, with no momentum to carry into a bounce |
| Segmented control | keyboard changes don't animate the thumb | keyboard-initiated actions never animate |
| Mouse drags on scroll surfaces | block text selection outside editable fields and suppress the click that follows | a drag is neither a selection nor a click |
| CloseWatcher shim | Escape only; a cancelable `cancel` needs a trusted user activation since the last close request; Android back is not emulated through history | follows the spec's activation rule; history-synced overlays are left to apps (plan §3.5) |
| focusgroup polyfill | follows the Open UI explainer's table where it and the earlier Chrome blog disagree (`listbox` defaults to `block`, `radiogroup` to `wrap` on both axes); detection checks `focusGroup` and `focusgroup`; dispatched keys move focus, so a handler that calls `preventDefault()` keeps it | the explainer is the newer source (2026-07) and the one the HTML pull request follows |

## Resolved conflicts between the skill families
| Topic | Decision |
|---|---|
| Press feedback | `scale(0.97)` 160 ms `--ease-out`; `data-press="static"` opts out |
| Curves | Emil Kowalski's custom curves; no `--ease-in` token exists |
| Stagger | 30–80 ms per list item; ~100 ms chunks for page sections |
| Exits | spatial overlays leave along their entry path; everything else exits softer and shorter |
| Bounce | 0 by default; ≤ 0.2 and only on motion people cause: after momentum (`--spring-release`) or on a confirmation they trigger, such as a like (`--spring-bounce`); never on chrome icons |
| Selection | `user-select: none` + `-webkit-touch-callout: none` on buttons, drag handles and gesture surfaces, never on text or links |
| Hover | motion behind `(hover: hover) and (pointer: fine)`; color-only hover behind `(hover: hover)` |
| Reduced motion | motion authored under `no-preference`; gentler alternatives (crossfades) under `reduce` |
| Theme switch | transitions suppressed during the switch; the `theme-reveal` pattern is opt-in |
| Tab indicator | animated 250 ms by default; the app starter sets `--duration-tab: 0ms` for work tools |
| Sticky chrome | structural borders by default; a scroll-edge fade wherever a theme sets `--scroll-edge-size` |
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
| Classless button | neutral; the one primary action opts in with `class="solid"`, as the starters do | one filled action per view |
| Customizable select | `appearance: base-select` only on fine pointers | touch keeps the native picker, as in the `select-picker` spec |
| Tones | a tone class (`danger`, …) sets registered, non-inherited `--tone-*` properties | a tone applies only to the element that carries it; children opt in explicitly |
| Scheme islands | `data-color-scheme="light\|dark"` pins a subtree and resets its text color and background; a pinned `color-scheme` meta is honored | nothing on the page mixes schemes |
| Overlay exits | exit transitions only under `@supports (overlay: auto)`; elsewhere overlays close instantly | without `overlay`, Safari and Firefox would render the closing element outside the top layer |
| Modal dialog | becomes a bottom sheet below 40rem (`translateY`, `--duration-sheet`, `--ease-drawer`) | the plan's phone presentation (plan §4.3) |
| Forced-colors state cues | text or border tokens, or system colors. Custom controls, progress and meter paint with `Highlight` and `CanvasText` under `forced-color-adjust: none`; base resets `accent-color: auto`; invalid fields get a heavier border. | every `--color-*-solid` maps to `ButtonFace`, which made `accent-color` invisible and can't mark a state |
| Text-box trim | `text-box: trim-both cap alphabetic` on the `span` children of buttons and badges only; bare text is centered by `line-height` | trim doesn't apply to flex containers |
| Image hairline | `--color-border-image` outline inside photos and video; skipped for `.svg` sources | SVG sources are usually drawings with transparent edges |
| Keyframe names | `ui-*` in the CSS package; `<tag>-*` in skins | plain names that can't collide with each other |
| Invalid edge | invalid fields and choices use `--color-danger-border-strong` (border and focus ring), not `--color-danger-solid`: halfway between the danger solid and text steps (`color-mix`, 50%), and in mono between steps 11 and 12 in dark mode. It sits further from every surface than the resting `--color-border-strong`, at least 4.9:1, in every theme, both schemes and under `prefers-contrast: more`; `CanvasText` in forced colors. | the solid is a fill tuned for white text: under `prefers-contrast: more` it darkens toward a dark card (3.0:1 against a 6.7:1 resting border), so the invalid state read weaker than rest. `tokens.test.ts` gates it. |
| Choice rows in a fieldset | each checkbox or radio label in a `fieldset` is at least 24 px tall (44 px on coarse pointers), the extra height split around the first line | stacked rows become edge-to-edge targets with no dead gap between them (WCAG 2.5.8); same sizes as the `form-field` skin |
| Heading groups | `hgroup` children drop their flow margins; the subtitle sits `--space-1` under the heading in the secondary text color; the group spaces like an `h1`/`h2` before it and like a heading after it | the heading and its subtitle are one block, not two paragraphs |
| Customizable select options | one highlight: `--color-bg-hover` on the pointer's row (behind `(hover: hover)`) and the keyboard's, a `--duration-hover` fade and an inset ring. A skin replaces it from its rest rule (`background-color: transparent; transition: none`); the reset is documented in the skins README. | the base can't tell which selects a skin wraps, so it can't scope itself away; skins win by layer from one rule |
| Selector lists with new pseudo-elements | never list `::picker(select)`, `::picker-icon` or `::checkmark` (or `::scroll-button()`, `::scroll-marker`) in a selector list with other selectors | an engine without them drops the whole rule, the fallback selectors included (Firefox) |
| Segmented control thumb | light: `--color-bg-surface` on the grey track. Dark: `--color-bg-active` stacked on the translucent track, so the thumb reads lighter than the track on any background. Override: `--segmented-thumb-override`. | the dark surface (step 2) is darker than a translucent track over the page, so a surface thumb read as a hole |
| Segmented control targets | each segment's `::after` reaches `--control-height-md` (40 px, 44 px on coarse pointers), centered, never wider than the segment | the small control's segments are 24 px; segments sit edge to edge, so the extension is vertical only |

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
| invalid edge | `--color-danger-border-strong` (see Invalid edge above); `--color-danger-border` stays the decorative step 7 |
| Chips | native checkboxes and radios inside the chip, covering it; a selected chip shows a drawn check and turns concave in the depth recipe; remove buttons are 24px targets | the form submits values and the keyboard works without JS; selection never rests on color |
| List rows | one `[data-part="row"]` link, button or label fills the `li`; separators belong to the lower row and start at the text; a pressed row darkens instead of scaling | the whole row is the target, as on mobile settings screens |
| Selection bar | a sticky pill at the bottom of its scroller, entering with opacity and a 0.5rem rise (opacity only under reduced motion); the count is an `<output>` | the actions stay in reach of the thumb; the count is announced |
| Steps | markers numbered by a CSS counter; a check for complete, a ring for current; connectors run between markers | position in a flow at a glance; the text still says "done" |
| Presence | four shapes: dot (online), crescent (away), dot with a bar (busy), ring (offline); system colors in forced colors | never hue alone |
| Animatable properties | `opacity`, `scale`, `translate`, `rotate`, `filter` and `clip-path` for movement; colors for hover and press; never layout properties. The one exception is the accordion's `block-size` through `interpolate-size` and `::details-content`, because pushing the content down is the point | layout animations jank and shift what people are reading |
| Never hue alone | every state also has a shape, an icon, text, an underline or a weight change; the kitchen sink and the elements' tests check it under `forced-colors` and grayscale | color-blind people, monochrome displays and forced colors |
| `@media (monochrome)` | no token changes: the rule above already gives every state a non-color cue | e-ink and grayscale modes need nothing extra when hue was never alone |
| `@scope` | not used in library CSS; authors may use it in theirs | `@layer` plus zero-specificity `:where()` already let any author rule win, and scoping proximity would make nested themes and components resolve in ways an author can't predict |
| `@container style()` | not used for variants | `data-*` attributes and registered `--tone-*` properties carry variants in every engine; style queries add nothing there until custom-property queries ship everywhere |

## Elements

Decisions each element's README states in full; recorded here so reviews don't re-argue them.

### Form field

| Topic | Decision | Rationale |
|---|---|---|
| Message motion | enter only: the message fades in over `--duration-menu` (200 ms) with `--ease-out` and a `--space-1` (4 px) drop, only when it appears while focus is outside the field (after Tab, on a failed submit). While the person types, it swaps at once; under reduced motion it only fades; nothing animates on the way out. | a message that follows focus away is news; one that changes under the caret is feedback and must not move. An exit would delay the field's return to rest. |
| Ready gate | the skin animates messages only under `:state(ready)`, which turns on two frames after the field starts | an error already in the page (server-rendered, or shown by `:user-invalid` before the element upgraded) never animates in: nothing animates on first paint |
| Press deferral | while a primary button is down, a reveal caused by leaving the field waits for the release (`mouseup`, `pointercancel`, `dragend` or a key); keyboard focus changes reveal at once | focus leaves on `mousedown`; a message revealed then pushes the control below the field down before `mouseup`, and the click misses it |
| Pre-send check | one shared capture `submit` listener on the window asks every field of a form about to be sent to check again; if one now fails, the submit is cancelled and requested again in the next task, so the browser's own validation runs with the fresh messages | a `validate` rule can depend on state that changed without an event on the control |
| Required marker | a non-breaking space and `*` after the label (or the group's legend) in `--color-danger-text`, with empty alternative text (`content: "\a0*" / ""`) | screen readers already announce `required`; the marker is for eyes only |
| Hints above the control | the recommended markup puts hints between the label and the control; a hint right under the label sits `--space-1` from it (the rest of the field uses `--space-2`) | the hint is read before typing starts, and doesn't jump when the error appears below the control |
| Counter threshold | the counter turns `--color-warning-text` when the remaining count reaches the smaller of 20 and 10% of `maxlength` (at least 1), and semibold at the limit; it is announced once when crossing the threshold and once at the limit, never per keystroke; deleting is quiet | a per-keystroke count is noise; weight marks the limit in every color mode |
| Invalid edge | the base's `--color-danger-border-strong` (Classless base above). The field's skin still paints `select-picker`'s native select with `--color-danger-solid`, and so do the `combo-box` and `select-picker` skins: to align. | one invalid edge everywhere |

### View stack

| Topic | Decision | Rationale |
|---|---|---|
| Keyboard navigation | instant: pushes and pops from the keyboard switch views without a transition (focus moves to the new view's heading) | keyboard-initiated actions never animate |
| Push and pop | on `--spring-default` over `--spring-default-duration` (750 ms, bounce 0); the covered view moves 30% toward the start (`--view-stack-parallax`) and dims to `brightness(0.92)` (`--view-stack-dim`); the view on top casts `--shadow-4` | the iOS navigation model: the new view slides over, the old one recedes |
| Zoom | the view grows out of its invoker (and shrinks back into it on pop) on the same spring; the view behind recedes to `scale(0.94)` (`--view-stack-recede-scale`) and dims | spatial consistency between the tile and the view it opens |
| Zoom corners | open from `--view-stack-zoom-radius` (default `--radius-2xl`) to square on push, and close back on pop, on the box's spring | the tile and the view read as one surface; the radius should match the tiles that zoom |
| Tile fade | the morph's snapshots crossfade over `--duration-modal` with `--ease-out`; on push the tile's (old) snapshot fades in half that time | a snapshot shown larger than it was taken fades fastest, so blown-up text never lingers |
| Restore on zoom pop | the view behind comes back with its own keyframes (`view-stack-restore`), not the recede reversed | a reversed spring starts slowly and lands with a jolt |
| Swipe back release | commits past 50% or with a flick over 0.11 px/ms, on the default spring with no bounce | an overshoot would open a gap at the far edge |
| Stacking inside the transition | `z-index: 1` and `2` on the view-transition pseudo-elements (the leaving view on pop; the morph group above the receding view on zoom). A documented exception to the "`--z-sticky` only" rule in `docs/contracts/tokens.md`: these are stacking orders inside one `::view-transition` tree, not page layers, and the top layer can't order pseudo-elements. | the pseudo-elements paint in tree order otherwise, which puts the wrong view on top |
| Taps during a transition | a press skips an element-scoped transition (its pseudo-elements cover the stack); a document transition plays on and keeps the page live (`pointer-events: none` on the root's `::view-transition`) | the tap lands on the live view either way; skipping a document transition would make a view scrolled mid-transition jump |

### Sheets

| Topic | Decision | Rationale |
|---|---|---|
| Backdrop | `sheet-view`'s scrim is the container's native `::backdrop`: the container animates a registered, non-inheriting `--sheet-progress` on its sheet's scroll timeline, and `::backdrop` takes it (`--sheet-progress: inherit`) as its opacity. `pop-over` (in its sheet presentation) still draws a `backdrop` part | the dimming follows the drag. Tested 2026-11-13: `::backdrop` resolves a named timeline through `timeline-scope` in Chromium only; WebKit and Firefox keep it fully dimmed, and Safari is where sheets matter most. A custom property animated on the container avoids that lookup (2026-11-29). Non-inheriting, so the panel doesn't restyle every frame |

### Defaults checked against prior research

Base UI, Apple's Human Interface Guidelines and Vercel's Web Interface Guidelines were compared with our timings, keyboards, targets and copy rules on 2026-11-12. The table, the differences we keep and why, and what we adopted are in `docs/decisions/interface-defaults.md`.

## Agents (WebMCP)
Tools for AI agents through `document.modelContext`. The API is a Community Group draft in a Chrome origin trial (limited availability), so all of it is progressive enhancement. Checked against the draft of 23 November 2026 and Chromium 158 with the `WebMCP` feature switched on; the test browser (Chromium 153) has the registry too, with two differences the tests allow for: it reports `consequentialHint` only from 154, and its page-side `executeTool()` takes the input as JSON text.

| Topic | Decision | Rationale |
|---|---|---|
| Registry | `document.modelContext` only, found by feature detection. No polyfill and no `navigator.modelContext` fallback. | the draft exposes it on `Document`; `navigator.modelContext` is deprecated and already absent in Chromium 158. Without the API there is nobody to offer tools to, so `webui.dev/tools` does nothing: no observer, no listeners |
| Forms | native `<form toolname tooldescription>`; no script of ours | the browser builds the schema from the controls and fills the form in |
| Other controls | `data-tool-name`, `data-tool-description` and `data-tool-hints` on any element, registered by `webui.dev/tools` | `toolname` is specified for forms only: `data-*` stays valid HTML and can't collide with what the platform gives buttons later |
| What a tool does | it clicks the control, under the checks hotkeys use (`controllers/activatable.ts`): not disabled, hidden, inert or behind the open modal | an agent can do what the person could do right now, through the same code path, and the person sees it happen |
| A refused call | resolves with `{ error }`, never throws | the agent can read why and try something else |
| Shared names | one tool per name; the first control in document order describes it, the first usable one is clicked | a toolbar button and its menu item are one action |
| Hints | `readonly` → `readOnlyHint`, `consequential` → `consequentialHint`; no attribute for the others | the two that say something about a button. Hints inform the agent and enforce nothing, so the confirmation a person gets stays |
| Elements | no element registers a tool on its own | the page decides what agents may do; a library that adds tools silently would surprise its author |
| `registerTool()` | returns the unregister function, never throws, reports a refusal in development builds | the platform has no `unregisterTool()`: unregistering is an aborted signal, which is easy to get wrong |
| Agent states | the form an agent fills in (`:tool-form-active`) wears a dashed ring in the focus color; the submit button it waits on (`:tool-submit-active`) wears the focus ring. Each rule stands alone inside `:where()`. | dashed tells agent activity from keyboard focus; the button is where the person acts next, so it reads as focus. A browser without the pseudo-class drops only that rule, and specificity stays zero |
| Tests | the core project runs Chromium with `--enable-features=WebMCP`; the tests for the browser's own registry skip themselves elsewhere | the stand-in registry follows the draft, the real one catches the draft moving |

## Known gaps

| Gap | Where it stands |
|---|---|
| Localized live-region messages | text an element writes itself is English only in places (`combo-box`'s result counts, `sheet-view`'s filled-in handle label, `sortable-list`'s default announcements, the default toast's "Dismiss"). Numbers are localized; `form-field` and `sortable-list` take translated strings. v1 closes it with the string packs module (`tooling/roadmap.ts`, `string-packs`): en, fr, es, zh, ja, ru, uk and ar, picked from the nearest `lang`. |
| Form tools and elements that hold a value | Chromium 158 builds a form tool's parameters from native controls only: form-associated custom elements (`combo-box`, `sortable-list`) are left out, while wrapped native controls (`select-picker`, `form-field`) are included. Such forms register a tool with `registerTool()` for now; raise it with the WebMCP group. |
| Firefox mixed-direction anchoring | anchored boxes whose anchor's direction differs from the page's land in the wrong place; worked around per element, to be filed upstream (contract §4.2). |

## Palette and themes
Sources, generator and the contrast gate live in `packages/tokens` (see its README). Values below are the shipped ones; the gate (`node packages/tokens/scripts/contrast.mjs`) must pass after any change.

| Topic | Decision | Rationale |
|---|---|---|
| Ramp model | 12 role steps; one lightness table shared by every hue; chroma = peak × a per-step curve | step *n* reads equally bright in every hue; vividness peaks at the solid step and fades at both ends |
| Lightness (light) | 0.993, 0.979, 0.958, 0.935, 0.91, 0.87, 0.81, **0.62**, 0.545, 0.505, 0.48, 0.245 | step 8 is the focus ring and control boundary, so it must reach 3:1 on every background; the big jump sits between 7 and 8 |
| Lightness (dark) | 0.165, 0.198, 0.232, 0.262, 0.293, 0.33, 0.39, 0.555, 0.535, 0.565, 0.77, 0.95 | solids keep white text (4.5:1); focus still 3:1 over hovered surfaces; steps 8–10 share a lightness band and differ in chroma |
| Runtime ramps | `--gray-*` and `--accent-*` are computed from `--{gray,accent}-{hue,chroma}` | a brand theme changes two numbers; the generator caps per-step factors so every shipped theme stays inside sRGB |
| Status ramps | red 25°, amber 70°, green 150°, blue 232°; chroma capped at 95% of sRGB per step; solid steps nudged darker where white text would drop below 4.5:1 or where black would beat white (so `contrast-color()` picks white on every tier) | every hue keeps the same share of what it can reach; info stays 25°+ from every shipped accent |
| Dark mode | backgrounds carry less chroma (curve 0.07–0.35); text steps lighter; hover lightens in dark and darkens in light | vividness drops in dark; hover stays within white-text contrast |
| Surfaces | page = step 1; surface and raised are white in light, steps 2 and 3 in dark; sunken is darker than its surroundings in both schemes | higher reads lighter in both schemes |
| Interaction fills | `--color-bg-hover/active` = gray alpha 3/4; `--color-bg-selected` = 12% accent tint; separators = gray alpha 6 | translucent fills work on every surface |
| Text on fills | one token per fill: `--color-text-on-accent`, `-on-danger`, `-on-warning`, `-on-success`, `-on-info`; `contrast-color()` where supported, static fallback per theme | a light brand accent gets dark text without breaking the status fills |
| Brand accents | a light accent (yellow, green, cyan) sets `--color-text-on-accent` explicitly and rechecks its solid-hover pair; `contrast.mjs --accent-hue --accent-chroma` flags failing pairs and suggests the maximum chroma per hue | browsers without `contrast-color()` fall back to the static white text |
| Disabled text | step 8 (about 3.6:1) | exempt from minimums, still legible |
| Default theme | accent 266° / 0.2, gray 262° / 0.012 | calm, slightly cool neutrals; one expressive blue-violet |
| Glass material | `--material-glass` 72% opaque (light) over `backdrop-filter: blur(var(--glass-blur)) saturate(var(--glass-saturate))` (20px, 180%) with the `--glass-edge` top highlight; bars carry primary text and icons only. Every theme can use it; it is no longer a theme of its own. | the bar opacity keeps primary text at 4.5:1 over any content |
| Mono recipe (removed 2026-11-13) | gray chroma 0, the accent and status ramps unchanged; secondary text = 70% step 11 + 30% step 12; subtle, default and strong borders at steps 7, 8 and 11; the invalid edge past step 11; shadow strength 0.8; radius-lg 6px | color appears only where it means something: the accent and the status fills (decided 2026-11-10) |
| Flat recipe (removed 2026-11-13) | shadow border = a plain 1px ring (black 10% / white 10%), no lift; shadow strength 0.35 | no elevation in the page, while menus and dialogs still read above it |
| Depth values | `--depth-convex` = `inset 0 1px 0` white 60% / 10% + `inset 0 -1px 0` black 8% / 30%; `--depth-concave` = `inset 0 1px 2px` black 10% / 40% + `inset 0 -1px 0` white 50% / 6%; sheens are vertical gradients of white and black at 4–16%; floating layers take a convex `--material-edge` (white 60% / 8%) | alpha over the fill keeps one hue on any surface, accent fills included, with no relative color syntax |
| Theme mechanics | each theme file declares every token any theme sets, under `:is(:root:not([data-theme]), [data-theme="…"])`; derived tokens are re-declared on `:where([data-theme])` | themes win over the base whatever the import order, work standalone and nest without leaking |
| `prefers-contrast: more` | text, border and solid steps move 15+ lightness points further from backgrounds; materials opaque; stronger shadow border | the contrast preference is honored across themes and brand inputs |
| `forced-colors: active` | fills → `ButtonFace` with `ButtonText` labels; `Highlight` only for selection and focus; text → `CanvasText`/`LinkText`/`GrayText`; backgrounds and materials → `Canvas` | with the UA backplate (`forced-color-adjust: auto`), `HighlightText` labels turn invisible |
| `prefers-reduced-transparency` | materials opaque, backdrop blur 0, scrim more opaque | 🌱 Chromium only; translucency is the fallback |
| `prefers-reduced-motion` | entrance scales → 1, `--stagger-step` → 0ms, release spring → default spring, spinners turn three times slower; press scale and durations stay | gentler, not zero; a spinner keeps turning because it reports status |
| One design | the library and the site ship one look, built on depth (Surfaces and depth above). The flat, depth and mono recipes and the theme picker are gone; a brand changes the accent and gray inputs, and `data-theme="default"` restores the base values inside a rebranded region. The site keeps the accent and type pickers. | one considered look is easier to learn, test and keep accessible than a set of recipes, and depth carries meaning: what rises can be pressed, what sinks takes input, what floats sits on top. Supersedes the 2026-11-10 recipes decision (decided 2026-11-13) |
| Color gamut tiers (v1) | OKLCH stays the source; chroma is capped per gamut. Values are sRGB-safe by default and raised under `@media (color-gamut: p3)` (×1.2, capped at 95% of P3) and `(color-gamut: rec2020)` (×1.35, capped at 95% of Rec2020); neutrals and text stay put, so only the accent and status ramps widen. Caps for the runtime accent inputs are computed when they change. HDR (`dynamic-range`) is kept separate. The contrast gate runs per tier, and wide-tier solid text needs 4.65:1 so a display that clips still clears 4.5:1. | browsers clip out-of-gamut colors instead of mapping them (blues shift hue), so every tier must already be in gamut; wide gamut is not HDR |

## Starters, patterns and CSP

| Topic | Decision | Rationale |
|---|---|---|
| CSP delivery | response headers only (`_headers` or the server), never a meta tag. `script-src` lists the hashes of the inline scripts; `style-src` allows only `'self'` and the CDN, with no inline styles. | plan §7.1 |
| Speculation rules | allowed by their hash, not by `'inline-speculation-rules'`; this replaces plan §7.1 item 11 | tested: Chromium 153 ignores the keyword once a policy has a hash (the rules were blocked), and WebKit 26.6 logs it as an invalid source; hashes are clean in all three engines |
| Hashes | `npx webui.dev new` recomputes them; Vite starters hash the built inline scripts; Nuxt starters write them after `nuxt generate` | a changed inline script needs a new hash |
| Polyfill styles | `interestfor`'s injected `<style>` (three `@property` rules for the interest delays) moves into a constructable stylesheet, so starters keep a strict `style-src` with no style hash | strict `style-src` blocks the `<style>` in the engines that load the polyfill (Firefox and WebKit); without the registrations the polyfill reads its delays as 0 |
| Theme colors | the `theme-color` metas (one per scheme) and the manifest colors use the default theme's page background, computed when the starters are built | Chromium tints its toolbar with them; Safari samples the page |
| Validated form | built from `form-field` (which owns `aria-invalid`, the message, `aria-describedby`, the timing and the announcements). The pattern's optional script adds only the form-level parts: after a failed submit (an `invalid` event on a `:user-invalid` control), an error summary lists every message as a link to its control and takes focus instead of the browser's bubble; while a valid form is sending, the submit button stays enabled and shows a spinner beside its label. Server errors render as `aria-invalid="true"` plus the message in the error part. | native constraint validation and each field's message work without the script; the summary is built after the browser's `invalid` events, once each field has written its message |

## Feedback, sounds and haptics
| Topic | Decision | Rationale |
|---|---|---|
| Sounds | synthesized with Web Audio (tick, pop, swish, success, error; ~1–2 kB, no audio files). Off by default behind one global toggle; played only after a user action; never the only signal; `--sound-volume` (0.35) and `--sound-pitch` (1) are tokens, and so are the vibration lengths `--haptic-tap` (8 ms), `--haptic-confirm` (16 ms) and `--haptic-warning` (24 ms, twice) | many people keep sound off, and autoplaying audio is blocked anyway; synthesis keeps it tiny and themeable |
| Haptics | `navigator.vibrate()` where supported (Chromium on Android). On iOS, the hidden `<input type="checkbox" switch>` trick runs only inside a user gesture, feature-detected, and is documented as working up to iOS 26.4 | Safari has no vibration API; the trick was patched in iOS 26.5, so it can't be relied on |

## Website identity
| Topic | Decision | Rationale |
|---|---|---|
| Direction | a "tactile instrument": precise and physical, with springs, optional sound and live readouts of what the platform is doing; every interaction teaches something | the site is the proof of the library and should feel unlike a template |
| Looks | one depth design; the visitor picks the accent (OKLCH sliders) and the type set, both restored before paint by the head script | the brand inputs show the range; depth is the identity |
| Type | a self-hosted variable sans + variable mono pair with `font-size-adjust` fallbacks | identity through type, without layout shift on swap |
| Wordmark and icons | "webui.dev" set in the display face beside today's square mark. Favicons come from `@realfavicongenerator/generate-favicon`: ICO 16/32/48, SVG with dark mode, 96 px PNG, 180 px touch icon, 192/512 `any` + maskable | the 2026 favicon checklist; Google Search ignores SVG favicons |
| Code | HTML5 logo (CC BY 3.0, credited), CSS logo (CC0), JS logo (MIT) on code blocks; official Baseline icons, unmodified (CC BY-ND) | show how close the library sits to the platform, within each mark's terms |
| Pages as Markdown | every docs, element and pattern page has a prerendered `/<page>.md` twin, written from the parsed page (`shared/markdown.ts`): components become what they show (API, keyboard, platform and token tables; demos as code; cards as links; callouts as GitHub alerts), links become absolute, one package manager stands for all. "Copy page" copies it; a `<link rel="alternate" type="text/markdown">` announces it | people paste pages into assistants and agents read docs; Markdown generated from the same tree can't drift from the page. The copy hands the clipboard a promise of the text, because Safari allows a write only while the click is handled |
| Docs for agents | `/llms.txt` lists every page in sidebar order (shared order: `shared/navigation.ts`), `/llms-full.txt` holds every page's Markdown; a request with `Accept: text/markdown` gets the Markdown at the page's own address (Vercel routes that run before the filesystem, `Vary: Accept`); `/mcp` serves four read-only MCP tools | one source (the parsed page) feeds the page, its twin, both llms files and the MCP server. The MCP route is the site's one function: everything else stays prerendered |
| Page actions | Copy page plus a menu (`<dropdown-menu>`): View as Markdown, Open in ChatGPT, Claude or Cursor with "Read <page>.md, I want to ask questions about it.", Connect to Cursor or VS Code (MCP install links) | the formats docs sites use today (Fumadocs, Nuxt UI, Cursor and VS Code docs, 2026-11); links, so they work without script and stay out of the CSP |
| Page footer | last commit date of the page's source (git at build, UTC), "Edit this page" for hand-written Markdown, "View the source" for generated pages (the element's `schema.ts`, the pattern's `meta.json`), "Report a problem" as a prefilled GitHub issue | no feedback widget and no tracking: an issue is where a report gets fixed |
| Code blocks | a wrap toggle per block; blocks over 28 lines start as an 18-line window that still scrolls without script, with "Show all N lines"; Shiki notation comments (`[!code ++]`, `--`, `focus`, `hl`, `word:`) mark lines and leave the copied code and the Markdown. Added and removed lines carry a sign as well as a tint | long blocks stop pushing the prose away, and a diff reads without color |
| Diagrams | ```` ```mermaid ```` blocks become SVG at build time (beautiful-mermaid, no browser); the renderer's `<style>` (a Google Fonts import) and root `style` are dropped and tokens color it; the source stays under each diagram as its text alternative and is what the Markdown carries. Mermaid's own renderer needs a browser and inline styles; pie, gantt and the like stay code | strict CSP, no runtime, follows the scheme and forced colors |
| Link previews | a link to another page shows its title and description in one shared `<hint-popover>` (interest invokers) on hover or keyboard focus; the list is `/api/pages.json`, loaded on the first link someone points at | a hint holds text only, which is all a preview needs; one element serves every link |
| Page transitions | client navigation crossfades in 200 ms (`--duration-menu`) through a view transition; header and docked sidebar keep their own names so they stay still; Nuxt skips it under reduced motion | within the 100–200 ms rule; only what changed moves |
| Social cards | 1200×630 per docs, element and pattern page (`app/components/OgImage/Page.takumi.vue`), rendered while prerendering (nuxt-og-image, Takumi, `zeroRuntime`); Inter, the renderer's bundled face, and the light scheme's tokens as hex | static PNGs, no image function; the renderer reads neither the site CSS nor `oklch()` |
| Demos elsewhere | "Edit in CodePen" and "Edit in StackBlitz" post the demo's files with plain forms; the project loads the design system and elements from the site's `/ui` (sent with CORS) | no SDK, no script; works before the npm package is published |
| CSP for the site | when the site's CSP lands: `form-action https://codepen.io https://stackblitz.com`, `img-src 'self' data:` (file tree icons are CSS masks), `connect-src 'self'` covers the page list and search | recorded here so the policy matches what the pages do |

## Size budgets
Budgets are gzip sizes on the CDN build, measured by `tooling/scripts/size.mjs` from the build's module graph and by `.size-limit.json` for shared chunks. They describe the first element on a page, where nothing is cached. This is the only budget table; `docs/plan.md` §8 and `docs/contracts/element-api.md` §11 link here.

The v1 engine (`docs/plan.md` §3.4, `docs/decisions/engine.md`) dropped Vue's renderer from the elements: the eager path went from 30.4–31.9 kB to 15.8–17.2 kB. The next target, an eager path of about 9 kB, needs the props store and the session moved into the mount chunk (Phase 1).

| Budget | Value | Why |
|---|---|---|
| Eager path | ≤ 18 kB | autoloader + element entry + `@vue/reactivity` (≈ 6.3 kB) + runtime (≤ 8 kB) |
| First interaction, `sheet-view` | ≤ 21 kB until the v1 bundle pass | detents, physics, the keyboard inset and the shared strings chunk all arrive with the first open |
| Language packs | ≤ 2 kB each, left out of every element number | a page loads at most the pack for its language, and the pack map is its own 0.3 kB chunk that English pages never fetch |
| Eager path, `context-menu` | ≤ 21 kB | the native `contextmenu` event must be cancelled while it fires, so the trigger code (class, long press, modality) can't wait for a lazy chunk |
| First interaction | ≤ 12 kB, ≤ 20 kB for complex elements | at 200 kB/s (a slow mobile link), 20 kB arrives in about 100 ms |
| On demand | ≤ 3 kB per feature | chunks that load only when a page uses a feature (a shortcut hint, picture-in-picture) |
| On demand, `pop-over` sheet | ≤ 12 kB | the sheet presentation is the whole gesture engine (snap engine, pointer drag, springs, motion); it loads only when `adaptive` matches |
| Engine-conditional chunks | capped separately | fallbacks that load only where the platform lacks a feature, like the polyfills |
| Shared chunks (`.size-limit.json`) | reactivity (`@vue/reactivity`, no renderer) ≤ 7 kB; element runtime ≤ 8 kB; autoloader ≤ 1 kB; polyfill loader ≤ 2 kB before any polyfill loads; `webui.dev/transitions` ≤ 2 kB; `webui.dev/hotkeys` ≤ 3 kB; `webui.dev/tools` ≤ 1.5 kB; motion ≤ 20 kB; drag and drop ≤ 40 kB | each module pays only for itself; an element that needs `motion` or `@dnd-kit/dom` loads them lazily |
| Element code | ≤ 5 kB, or ≤ 12 kB for complex elements (listed in `tooling/scripts/size.mjs`) | most behavior is the platform's; complex elements are the gesture engines |
| First element, all-in | ≤ 35 kB (`sortable-list`: 75 kB with its drag and drop chunk) | the eager path plus the first interaction |
| Dormant elements | 1,000 dormant `interest` elements connect in ≤ 50 ms at 4× CPU throttle | lazy activation must keep pages with many hints cheap |
| Field Core Web Vitals (the website) | p75 LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1, from Vercel Speed Insights; Lighthouse (Unlighthouse) ≥ 95 in every category on previews | the site is the library's proof |
