# mini-player

Maintainer notes: anatomy and decisions. User docs live in `apps/website/content/elements/mini-player.md`. Spec: `docs/specs/mini-player.md` (Soon lab 🔮, plan §5.2).

- **APG pattern:** none fits exactly; the closest is the [landmark region](https://www.w3.org/WAI/ARIA/apg/patterns/landmarks/examples/region.html). Floating, the host is a labelled `region` (through `ElementInternals`) that you can move with the keyboard; the content keeps its own semantics.
- **Headless pattern:** B, enhance native children, with the documented re-parenting exception (element contract §1.1): the children move into a Document Picture-in-Picture window and back.
- **Status:** experimental

## Anatomy

```html
<mini-player id="player" width="360" height="202" aria-label="Harbor live">
  <!-- optional: where the floating card is dragged from; a <button> handle is a grabber -->
  <button type="button" data-part="handle" commandfor="player" command="--corner" aria-label="Move to the next corner"></button>
  <video src="…"></video>                                   <!-- your content: moves and floats -->
  <button commandfor="player" command="--pop-in">Back to page</button>
  <div slot="placeholder">Playing in a window.</div>          <!-- optional: shown while in the window -->
</mini-player>
<button commandfor="player" command="--toggle" aria-pressed="false">Open mini player</button>
```

## Modes

| Mode | When | What moves |
|---|---|---|
| `inline` | at rest | nothing |
| `window` | `--pop-out` where `documentPictureInPicture` exists (Chromium desktop 116+, Firefox 151+) and `prefer` isn't `floating` | the host's child nodes (not the placeholder) move into a stand-in `<mini-player>` in the window's body |
| `floating` | no window API, the request was refused (a frame, no user gesture), or `prefer="floating"` / `popOut({ mode: 'floating' })` | nothing: the host becomes `popover="manual"` and pins itself to a corner |

## Decisions

- **One change at a time.** Mode changes run in a queue; `popOut()`, `popIn()`, `toggle()` and the commands decide from where the content is headed (`out`), not from the mode on screen, so rapid toggles end where the last one points. A pop-in asked for before a pending pop-out shows the card calls it off (the morph's update skips, a window that opens late is closed). `popchange` fires only when the mode really changes.
- **The request goes first.** `requestWindow()` runs synchronously inside the command's user gesture (the first queued change starts right away); `window.ts` (styles, stand-in, moves) loads while the window opens. `drag.ts` (the core's 2-D drag track and its springs) loads when the card first floats. Neither costs a page that never pops out.
- **Stand-in in the window.** A `<mini-player>` defined in the window's own registry (a class extending the window's `HTMLElement`, so it matches `:state(window)`) with the host's attributes minus `popover`, `tabindex` and `style`. Author selectors (`#player .title`, `mini-player > video`) keep matching, and `commandfor` buttons that moved with the content reach it through the shared id. Invoker commands are native in every engine with the window API, so no click fallback is needed there.
- **Styles.** Linked sheets become `<link>`s (their relative URLs keep resolving); inline and adopted sheets are rebuilt as constructed sheets in the window's realm. No `<style>` elements, so a strict `style-src` needs no exemption. The root's attributes (theme, scheme, `dir`, `lang`) and the `color-scheme` meta are copied.
- **What a move loses is restored:** media playback and the playhead, scroll offsets (again after the window's first frame), focus. Content returns before the placeholder, where it was. When the focused control hides in the window (a "pop out" button that shows only in the page), the first visible control in the window takes focus.
- **Late children.** While the content is out, a `MutationObserver` moves children a framework adds to the host (a `v-if` turning true) into the window, at the end. A framework that inserts *before* a node that already moved throws `NotFoundError`; the docs recommend rendering such controls always and hiding them with `:state()`.
- **Closing.** `pagehide` of the window (the person closed it, or "back to tab") returns the content. `--pop-in` returns it first, then closes the window. Removing the element returns it without an event.
- **Floating card.** Corner insets come from `corner-*` states in the mechanics (with the safe areas); the skin adds the edge gap. Mechanics give the card `--player-width` or `min(20rem, 100%)`, so media and aspect-ratio content never collapse without a skin. `popover="manual"`: no light dismiss, it stays while you use the page. A `toggle` to closed from outside (someone called `hidePopover()`, so `beforetoggle` fired) is treated as a pop-in.
- **Moved in the same task.** Removing the host and inserting it again before the microtask (a framework reordering) closes the popover without `beforetoggle`/`toggle`, and the component stays mounted. Mechanics hide a floating host that isn't `:popover-open`, a `ResizeObserver` sees the box collapse, and the element shows the popover again a frame later.
- **Drag.** `usePointerDrag` (10 px lock, pointer capture, one pointer, click suppression). One paused Web Animation on `translate` holds the card under the pointer, rubber-banded past the viewport. The corner is picked from the center plus momentum projection (d = 0.998). The release samples two independent springs (X and Y, per Apple's guidance), each starting at the finger's velocity, every 10 ms into one replace-mode keyframe list played linearly: Chromium composites it, which it refuses for `composite: 'add'` pairs. `SPRING_RELEASE` after a flick, `SPRING_DEFAULT` otherwise; under reduced motion `SPRING_DEFAULT` from rest (DESIGN.md: release spring → default spring). The track is `createTranslateTrack` from `@ui/core` (the spec's `createScrub` is one-dimensional).
- **Catching.** A press on a card in flight freezes it where it is (touching a moving object stops it); letting go without dragging finishes the trip, dragging picks it up from there.
- **Drag targets.** With a `[data-part=handle]`, only it; otherwise anywhere but controls (`a[href]`, buttons, fields, `label`, `summary`, media with `controls`, `[data-no-drag]`). `touch-action: none` on the floating host: the page doesn't pan under it, inner scrollers still scroll.
- **Keyboard and WCAG 2.5.7.** Arrows move between corners while focus is on the card or its handle (physical arrows, so RTL maps them); Escape (outside editable fields) pops in, unless a layer is open inside the card (an open `[popover]`, `dialog[open]` or a `useDismiss` layer): that layer takes Escape first. A card without a grabber gets `tabindex="0"` while it floats. A grabber button runs `--corner` (next corner clockwise), the single-pointer alternative to dragging; a grabber without a name gets `aria-label="Move to the next corner"` and a dev warning. Mechanics hide the grabber outside floating, so it is never a dead tab stop before activation.
- **Motion.** Three paths. After a key press: nothing animates. A change a person started (`navigator.userActivation.isActive`, or `morph: true`) where view transitions run: the host morphs between its page box and its corner (`types: ['mini-player']`; `:state(instant)` turns CSS transitions off meanwhile). Otherwise (`morph: false`, a scroll observer, reduced motion, no view transitions): the skin's enter and exit. `:state(starting)` holds the start values for one style change (`@starting-style` can't: the host already had a style inline), and `:state(ending)` runs the exit before the popover closes; the element waits for its CSS transitions (at most 600 ms). A morph blocks hit testing for its 500 ms, so changes nobody started don't morph.
- **Focus.** A control in the card that the change hides (a pop-out button shown only in the page) hands focus to the grabber, else the card, else the first visible control. Pop-in returns focus to the control that popped out when focus was inside the player or lost.
- **`aria-pressed`** is written on `--toggle` invokers at every mode change: those found by `commandfor` in the page and in the window, and every invoker that sent `--toggle` (shadow roots included). Before activation nothing writes it, so the markup should start with `aria-pressed="false"`.
- **Writes on author nodes:** `hidden` on grabber buttons outside floating mode, a default `aria-label` on unnamed grabbers, `aria-pressed` on `--toggle` invokers. On the host: `popover`, `tabindex`, `corner`. Never `class` or `style`.

## Known limits

- Document Picture-in-Picture needs a top-level page and a user gesture: inside frames (docs demos) and from timers, the floating card opens instead.
- Custom elements inside the content are moved as upgraded instances, but their constructed shadow stylesheets belong to the page's document; engines may drop them in the window. Prefer plain HTML in the moved content, or elements that re-adopt their sheets.
- The floating card lives where the host is in the DOM: if an ancestor gets `display: none` (a hidden tab panel, a route change), the card goes with it. Put a player meant to follow the person across views in persistent chrome.
- A top-layer card outside an open modal dialog is inert (whatwg/html#10811).
