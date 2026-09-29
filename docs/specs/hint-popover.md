# `<hint-popover>` — accessible, customizable tooltip

Wave 1 · pattern A · flagship ★. Plan §6.2 (tooltip specifics).

## Anatomy
```html
<button interestfor="save-hint" aria-keyshortcuts="Meta+S">Save</button>
<hint-popover id="save-hint">Save changes</hint-popover>
```
- The host *is* the bubble. Text content only; no interactive content (use a `pop-over` hover card for that). An optional `[data-part=arrow]`.
- It uses `popover="hint"` where supported (🔮 Chrome 151 / Firefox 153), otherwise `popover="manual"`. The element sets the attribute if the author didn't.

## API
- **Attributes:** `placement` (default `block-start`), `offset` (default `6px`), `delay` (open delay in ms, default 500; uses `interest-delay-start` where supported, custom properties for the polyfill), `close-delay` (default 150), `open` (reflects).
- **Events:** native toggle events only. **States:** `open`, `starting`, `ending`, `instant`, `side-*`.
- **CSS vars:** `--transform-origin`.

## Behavior
- **Triggers.** `interestfor` covers hover (with delays), keyboard focus (immediately) and touch long-press. The `interestfor` polyfill is loaded conditionally by `webui.dev/polyfills`.
- **Delay group:** module-level. Once any hint has been open within the last 300 ms, the next opens instantly and without animation (`:state(instant)`). This is the "instant after the first" rule.
- **Dismiss:** Esc, loss of interest, and scrolling of the anchor. WCAG 1.4.13: the pointer can move into the hint without it closing (a hoverable bridge), and it persists until dismissed.
- **Description wiring.** Native `interestfor` adds the tooltip role and `aria-describedby`/`aria-details`; never duplicate them. In the polyfill path, set `role=tooltip` via ElementInternals and `ariaDescribedByElements` on the source.
- **Disabled controls:** natively `disabled` controls get no hint. Document `aria-disabled` instead.
- **Shortcuts:** if the source has `aria-keyshortcuts`, append the platform-formatted shortcut (using the `hotkeys` formatter) as a `<kbd>` inside the hint. The node is created by the element inside a `data-part="shortcut"` span that it owns (the only node it may add).
- **Sibling hints:** in the `manual` fallback path, only one hint is open at a time.

## Motion
- 125 ms, `scale(0.97)` + opacity from `--transform-origin`, `--ease-out`.
- `:state(instant)` → 0 ms.
- Under reduced motion: opacity only.

## Platform
- Features: `interest-invokers` 🧩, `popover-hint` 🔮, `popover` 🆕, `anchor-positioning` 🆕, `starting-style` 🆕.
- Guides: interest-triggered-tooltips, position-aware-tooltips.

## Tests
- Hover opens it after the delay; the second hint opens instantly.
- Focus opens it immediately; Esc closes it.
- The pointer can move into the hint.
- Description wiring exists (accessible description of the source).
- Only one hint is open at a time.
- Shortcut formatting.
- The polyfill project passes.
- 1,000 dormant hints connect in under 50 ms (perf test).
- axe passes.

## Docs demos
Toolbar with hints (the delay group), shortcut hints, placements, long text wrapping, dark/light, polyfill note.

## Patterns
`tooltip`.
