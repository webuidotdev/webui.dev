# `<tab-group>` — tabs, segmented pages, swipeable pages

Wave 2 · pattern B. Plan §6.7.

## Anatomy
```html
<tab-group value="monthly" activation="auto">
  <div role="tablist" aria-label="Billing period">
    <button role="tab" data-value="monthly">Monthly</button>
    <button role="tab" data-value="yearly">Yearly</button>
  </div>
  <div role="tabpanel">…</div>
  <div role="tabpanel" hidden="until-found">…</div>
</tab-group>
```
- The element adds missing roles, ids and `aria-controls`/`aria-labelledby`, and manages `aria-selected`, `tabindex` and `hidden="until-found"` on panels.

## Behavior (APG tabs)
- **Keys:** ←/→ (↑/↓ when `orientation=vertical`) with wrap, Home/End. `activation="auto"` selects on focus; `manual` requires Enter/Space. RTL aware.
- **Find in page:** panels use `hidden="until-found"` (🆕). `beforematch` on a panel selects its tab.
- **Value:** the `value` prop (`data-value`, or the index) plus a `change` event (`detail: { value, previous }`). The optional `sync` attribute (`hash`) updates `location.hash` without scrolling.
- **Indicator:** pure CSS in the skin (`[aria-selected=true] { anchor-name: --tab }` and an indicator positioned with `position-anchor`). The element exposes nothing extra.
- **Swipe mode** (`swipe`): on touch, the panels container becomes a horizontal scroll-snap pager. The panels must be siblings inside an author element `[data-part=panels]`, and the snap index syncs with the selected tab (`useSnapEngine`).
- **Transitions:** switching panels runs a directional view transition (`forward`/`back` types from the tab order), element-scoped where available (`useViewTransition` with `scope: this`). Instant under reduced motion or when `animate="false"`.

## API
- **Attributes:** `value`, `activation` (`auto` | `manual`), `orientation`, `swipe`, `sync`, `animate`.
- **Events:** `change`.
- **States:** `swipe`, `vertical`.

## Tests
- Roles/ids wiring.
- Keyboard incl. RTL.
- Manual activation.
- The `change` event.
- `hidden=until-found` + find-in-page (dispatch `beforematch`).
- Hash sync.
- Swipe pager sync.
- axe passes.

## Docs demos
Basic tabs with a sliding indicator, segmented control look, vertical tabs, swipeable pages on phone (device frame), directional transitions.

## Patterns
`tabs`, `paged-tabs`.
