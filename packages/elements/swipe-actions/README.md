# swipe-actions

Maintainer notes: anatomy and decisions. User docs live in `apps/website/content/elements/swipe-actions.md`; the behavior spec is `docs/specs/swipe-actions.md`.

- **APG pattern:** none. The actions are ordinary buttons; the row's alternative is keyboard focus plus an optional menu button ([Menu button](https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/)).
- **Headless pattern:** B, enhance native children, with mechanics through named slots (docs/plan.md §3.2)
- **Status:** experimental

## Anatomy

```html
<li>
  <swipe-actions name="inbox">                    <!-- the host is a horizontal scroll-snap container -->
    <div slot="leading">                           <!-- revealed by swiping toward the end -->
      <button data-action="read" data-primary>Read</button>
    </div>
    <a href="/m/42">…message preview…</a>         <!-- the content: one element, as wide as the row -->
    <div slot="trailing">                          <!-- revealed by swiping toward the start -->
      <button data-action="archive">Archive</button>
      <button data-action="delete" data-primary>Delete</button>  <!-- primary: at the outer edge -->
    </div>
  </swipe-actions>
</li>
```

Shadow template, in this order because the scroll positions depend on it: `[part=spacer-leading]`, `<slot name="leading">`, the default slot, `<slot name="trailing">`, `[part=spacer-trailing]`.

## Files

- `SwipeActions.ce.vue`: the behavior (renderless).
- `shared.ts`: module-level helpers: the resting-point names, `name` groups per tree root, one MutationObserver per root that restores rows moved in one task, and the haptic tick. Input modality and the spring come from `@ui/core`.
- `timeline.ts`: the `--swipe` fallback where scroll-driven animations are missing, loaded lazily and only when an action group has a CSS animation (it pulls in Motion through `useScrollScrub`).

## Decisions

- **Resting points are snap targets.** In scroll order: the leading full-swipe spacer, the leading group (`start`), the content (`start`, 100% of the row), the trailing group (`end`), the trailing full-swipe spacer (`end`). Each spacer is `100% - <group width>` wide, so at a full swipe the content is just out of view and the actions sit at the far side. The group widths are measured with a ResizeObserver and published as `--leading-size` and `--trailing-size` (discrete values, written only when they change).
- **A spacer exists only when its side can run a full swipe:** `full-swipe` is on, the group has a `[data-primary]` that isn't disabled or `aria-disabled`, and the group leaves room beside it (at least 48px and a quarter of the row). Otherwise it is `hidden` and the row stops at the actions. Without the room rule, actions as wide as the row (large text, zoom) put the full-swipe stop on top of the open one, and opening the side ran its primary action; ties between a full stop and its side's stop also resolve to the side.
- **Only an armed release runs a full swipe.** The spacers are snap points only under `:state(armed)` (mechanics), so a touch or trackpad fling that lets go short of halfway through the room snaps back to the actions, whatever its speed. After a finger lifts, `armed` keeps its value until the row rests, so momentum can't arm it. A mouse release that isn't armed never targets a full stop. As a last guard, a row that comes to rest on a full stop without having been armed glides back to the actions.
- **`scroll-snap-stop: always` on the groups and the content.** A native fling from closed stops at the actions and can't reach a full swipe in one throw; a full swipe needs a drag past the actions, released armed. That's the "past the actions width, with enough velocity" rule of the spec, left to the browser's own physics for touch and trackpads.
- **The full swipe runs at rest.** When the row comes to rest on a spacer (`scrollend`, or a 150 ms debounce where it is missing, and never while a finger is down), `action` fires with `reason: 'full-swipe'`. An earlier commit during the momentum (as the swipe-to-remove guide suggests) was left out: at that point a backward flick can still send the row back.
- **`action` is cancelable, and its default is closing the row.** A click on an action and a full swipe both close the row afterwards. `preventDefault()` keeps it where it is: open after a click (a confirmation anchored to the button), or swiped away after a full swipe, while the recipe collapses and removes the row. The element never removes a row. A button's own click listener that cancels the click cancels the action too.
- **Script motion turns snapping off.** A mouse drag (`:state(dragging)`, via `usePointerDrag` with `scroll: host`, only while the button is held) and every glide (`:state(moving)`: a drag's release, `open`, `--open`/`--close`, closing after an action, a group closing its other rows, an outside press) glide on DESIGN.md's default spring (`settleSpring` from `@ui/core`) with `scroll-snap-type: none`. A native smooth `scrollTo` would stop at every `scroll-snap-stop: always` point on the way (Chromium does), so closing from a full swipe would end at the actions. Instant moves (keyboard, reduced motion, the first paint) jump through the snap engine.
- **Mouse release:** a slow release goes to the nearest resting point; a flick (> 0.11 px/ms) goes to the next point beyond the release position the way it was thrown, the mouse equivalent of `scroll-snap-stop: always`, except a full stop the release didn't arm.
- **Interrupting a glide never jumps.** A mouse press grabs it where it is. A finger (touchstart) or a sideways wheel stops it in place with snapping still off (`:state(moving)`), so the native scroll carries on from the live position; once the finger lifts or the wheel stops, and the row has stopped scrolling, it glides to the nearest resting point and snapping comes back. A pen press stops it and settles the same way.
- **Who moved the row.** `useSnapEngine` attributes every scroll: its own instant jumps (their echo included) and re-snaps are `engine`, so a jump is never mistaken for someone swiping (which would close the rest of the group); a finger, a sideways wheel or a press on the row makes a scroll `user`. A glide of the row's own is not a swipe, even right after a press on a button inside it, unless a finger or a wheel caught it.
- **Before behavior mounts** (activation is `visible`, for long lists), the row is already a snap scroller at position 0, which would show the leading side. Mechanics keep the leading group out of flow (`position: absolute; inset-inline-end: 100%`) until the component marks its slot `data-mounted`, and the spacers start `hidden`. The first paint shows the content, and the leading actions stay in the accessibility tree.
- **`open` reflects** and is removed when the row closes (`open=""` also means closed). It changes when the row comes to rest, like `openchange`. Its watcher is synchronous so the component's own writes are told apart; an unusable value (a side without actions) reads back as the current side.
- **Groups** are per tree root and per `name`, like `<details name>`: a row that comes to rest open, or starts being swiped, closes the others.
- **Dismissal:** an outside press closes an open row (`useDismiss` with `escape: false`, `closeWatcher: false`; touch waits for the finger to lift). Escape is handled on the row itself, only while focus is in it and not inside a popover or dialog that lives in the row, so it never steals Escape from a menu or a modal. Scrolling any ancestor closes the row too, unless focus is inside it (revealing a focused action may scroll the page).
- **A tap on the content of an open row** closes it and is swallowed (no navigation), as in native lists, except on `[data-part=menu-button]`, which still opens its menu.
- **Keyboard (WCAG 2.5.7):** keyboard focus on an action reveals its side at once, keyboard focus on the content closes the row, and tabbing out closes it. "Keyboard" is `:focus-visible` or the last input being a key, since WebKit and Firefox don't match `:focus-visible` on programmatically focused links. Escape and a keyboard-activated action close the row and move focus to the content's first focusable element, never leaving it on a button that scrolled out of view; content with nothing focusable gets `tabindex="-1"` (§1.1: a managed part) and takes focus itself. Keyboard focus that reached an action before behavior mounted (dormant rows, the async import) opens that side at mount. `--open` from a button inside the row, pressed from the keyboard, moves focus to the first action. None of this animates (DESIGN.md).
- **Writes on author nodes:** only `tabindex="-1"` on content with nothing focusable, when the keyboard closes the row (removed on unmount unless it holds focus). Otherwise the element writes only on its own shadow nodes (`hidden` on the spacers, `data-mounted` on the leading slot) and its host (`open`, states, the `:host` rule).
- **Armed:** `:state(armed)` is on while a release would land on a full swipe (past halfway from the actions to the spacer) and while a canceled full swipe holds the row there. It is computed once a frame while the row scrolls; on Android it plays an 8 ms vibration when a finger arms it.
- **Moves:** a row removed and inserted in one task keeps its behavior but the browser resets its scroll; the root observer puts it back before the next frame.
- **Timeline:** `--swipe` is declared in `documentMechanics`, because WebKit doesn't resolve a timeline name declared in a shadow `:host` rule for light-DOM `animation-timeline`.
- **Escape is scoped to focus in the row.** After a swipe or a mouse drag opened it, focus is elsewhere; an outside tap or scrolling the list closes it then. A document-level Escape would steal the key from modals and popovers outside the layer stack.
- **Not done:** vertical writing modes; an `undo` built into the element (a recipe concern: show a toast); rubber-banding a mouse drag past the ends of the scroll range (the scroller clamps it; a translate needs a wrapper the mechanics don't have).
