# tab-group

Maintainer notes: anatomy and decisions. User docs live in `apps/website/content/elements/tab-group.md`; the behavior spec is `docs/specs/tab-group.md`.

- **APG pattern:** [Tabs](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/), automatic and manual activation
- **Headless pattern:** B, enhance native children (docs/plan.md §3.2)
- **Status:** experimental

## Anatomy

```html
<tab-group value="monthly" activation="auto" sync="hash" swipe>
  <div role="tablist" aria-label="Billing period">       <!-- or data-part="tablist"; may sit inside a header -->
    <button type="button" data-value="monthly">Monthly</button>   <!-- role=tab, id, aria-controls, aria-selected, tabindex -->
    <button type="button" data-value="yearly">Yearly</button>
  </div>
  <div data-part="panels">                                <!-- optional; required for swipe (the pager) -->
    <div>…</div>                                          <!-- role=tabpanel, id, aria-labelledby, hidden="until-found", tabindex -->
    <div hidden="until-found">…</div>
  </div>
</tab-group>
```

- **Tabs:** `[role=tab]` elements in the tab list, or else its `<button>` children (which get the role). **Panels:** the element children after the tab list (or of `[data-part=panels]`); when some have `role=tabpanel` or `data-part=panel`, only those. Tabs and panels pair up in order; an `aria-controls` the author wrote wins.
- **Nested groups** own their own parts: every lookup checks `closest(tag) === host`.

## Decisions

- **Value** follows input semantics (`value` attribute = default, property = current). It is the tab's `data-value`, else its index. An unknown value reads back as the selected tab. The runtime marks the value dirty on every write through the accessor, the group's own included, so the group keeps its own dirty flag (set by user changes and property sets) and applies `value` attribute changes itself until then. The first selection reads, in order: a hash naming a panel or something inside one (always, since the browser may have followed a fragment link before the mount; with `sync="hash"` also a value or tab id), the value, a tab the author marked `aria-selected="true"`, the first enabled tab.
- **`change`** fires for what a person did (pointer, keys, swipe, commands, find-in-page, `hashchange`), never for the value property or attribute, like native inputs. It is a native name, so it goes out as a bubbling, non-composed, non-cancelable `CustomEvent('change')` with `detail: { value, previous }`. Form fields in panels bubble their own `change` through the group: listeners check `event.target`.
- **Keyboard** is `useRovingFocus` on the tab list (wrap, Home/End, RTL from the list's direction, ↑/↓ when vertical). Auto activation selects in `onFocusChange`; manual waits for the click that Enter/Space produce on buttons (non-button tabs get Enter/Space from the group). When focus leaves the list, the tab stop returns to the selected tab.
- **Panels:** inactive ones get `hidden="until-found"` (feature-detected per mount through `onbeforematch`; plain `hidden` elsewhere). `beforematch` selects the panel's tab without a transition. A visible panel with no focusable content gets `tabindex="0"` (APG); hidden ones never do, because an until-found panel keeps its own box and would stay focusable.
- **Hidden panels take no space.** `hidden="until-found"` keeps the box (content-visibility), so the document mechanics zero its block margins, padding, borders and shadow with `!important` in `@layer ui.mechanics` (outside swipe mode).
- **Hash sync** writes `data-value` (else the panel id) with `history.replaceState`: no scroll, no history entry, no `hashchange`. It reads the hash at the first selection and on `hashchange`; a hash naming anything inside a panel selects that panel.
- **Transitions:** pointer and programmatic changes run `useViewTransition().run(showPanels, { scope: host, types })` with types `tab-group` + `forward|back` (+ `vertical` or `rtl`). While it runs, `:state(transitioning)` gives the visible panel `view-transition-name: tab-panel` (document mechanics), so only one panel carries the name at a time and no two groups collide. `::view-transition` gets `pointer-events: none`, so a second click during a transition goes through and wins. Keyboard, reduced motion, `instant` and an invisible host switch instantly. `aria-selected` changes at once; only the panel swap waits for the transition's update.
- **Swipe:** `swipe` (`none` by default; empty or `touch` → `(pointer: coarse)`; `always`; or a media query) turns `[data-part=panels]` into an inline scroll-snap pager (document mechanics, since the pages are beyond `::slotted()`), synced by `useSnapEngine`. Inactive pages stay `hidden="until-found"`, which keeps their box; `:state(swiping)` (touch, scroll, a tab click's smooth scroll) makes them render with `content-visibility: visible; contain: size`, so the visible page's neighbors (sibling combinators and `:has()`) show while the pager moves without growing its height. Only neighbors: `scroll-snap-stop: always` stops a swipe at the next page, and a programmatic change to a far page jumps next to it first and slides the last page (as native pagers do). Without until-found, inactive pages get `aria-hidden="true"` and `visibility: hidden` at rest.
- **Only gestures select from the pager.** `useSnapEngine` attributes every scroll: a pager scroll is a person's only while a finger or a press is down, or within 250 ms of an input that can scroll it (a sideways `wheel`, arrow/Home/End keys outside text fields); the claim lasts until the pager rests. The group selects a tab only for `user` changes; its own page changes are the engine's, and a re-snap the browser does on its own (resize, rotation) is undone by the engine (`userOnly`). A tap, typing or a click inside a page therefore never turns a later re-snap into a page change.
- **The strip follows a released swipe** (Chromium): the engine's `onPending` (`scrollsnapchanging`) after the finger lifts selects the page the swipe is heading for, while it still glides, so the indicator moves with the page. Elsewhere the tab changes when the pager rests.
- **Commands** `--next`/`--prev` (no wrap) and `--go` (`data-value` or `data-index`) are user changes. Invokers known by `commandfor` or met through `event.source` get `aria-disabled` at the ends and `aria-current` on the `--go` of the selected tab.
- **Tabs in forms:** a `<button>` tab without `type="button"` would submit; its click default is prevented (and a dev warning asks for the type). Implicit submission (Enter in a field) clicks the first submit button, which may be a tab: a click with `detail` 0 right after Enter while focus is elsewhere is treated as that, and the group submits with the form's first non-tab submit button (or, without one, as implicit submission would: only with a single blocking field).
- **Invokers added later** are found by one `MutationObserver` per root (added `[commandfor]` buttons, `commandfor`/`command` changes), shared by all groups with an id.
- **aria-disabled tabs** are reachable with the arrow keys (APG: focusable disabled items in composites) but never selected; natively `disabled` tabs are skipped.
- **Document transitions** (Firefox, Safari, and a scope the engine aborted) inherit from `:root`, not the group: the transition's `forward` option copies the group's computed `--duration-tab` and `--tab-shift` onto the document's `::view-transition` while it runs. `--duration-tab: 0ms` on the group means no transition.
- **Writes on author nodes:** roles, ids, `aria-controls`, `aria-labelledby`, `aria-orientation`, `aria-selected`, `tabindex`, `hidden`, `aria-hidden` (legacy swipe only), and `aria-disabled`/`aria-current` on invokers. Author values are never overwritten (`fill`/`unfill`/`authored` from `@ui/core`). On unmount they stay: they are valid without behavior, and a re-inserted group shows the same tab without a flash.
- **Indicator** is pure CSS in the skin: the selected tab is `anchor-name: --tab`, the tab list's `::after` follows it, and `anchor-scope: --tab` on the group keeps nested groups apart. The element exposes nothing extra.
