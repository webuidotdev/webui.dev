# scroll-area

A scroll container that reports its edges, overflow and scroll direction as states, becomes focusable when nothing inside is, keeps chats and logs pinned to the latest content and publishes a `--scroll` timeline. User docs live in `apps/website/content/elements/scroll-area.md`; the behavior spec is `docs/specs/scroll-area.md`.

- **APG pattern:** none. A named, focusable scroll area is a [region landmark](https://www.w3.org/WAI/ARIA/apg/patterns/landmarks/examples/region.html); a chat or a log takes `role="log"`.
- **Headless pattern:** B, the host is the native scroller and the content is the author's (docs/plan.md §3.2)
- **Status:** experimental

## Anatomy

```html
<scroll-area aria-label="Recent activity" axis="y">   <!-- the scroller itself -->
  …any content…
</scroll-area>

<!-- optional: jump to the latest, or back to the start -->
<button commandfor="chat" command="--jump">Jump to latest</button>
<button commandfor="chat" command="--jump" data-to="start">Back to top</button>
```

Shadow template: `part="sentinel-start"`, the default slot, `part="sentinel-end"`. The sentinels are 1px, invisible, take no hit testing and give their pixel back with a negative margin, so they never change the layout.

## Files

| File | What |
|---|---|
| `schema.ts` | Props (`axis`, `stick-to-bottom`, `chain`), the `detachedchange` event, `--jump`, the states, the sentinel parts; the `--scroll` timeline is declared in document mechanics |
| `ScrollArea.ce.vue` | Behavior: states from `useScrollState`, the focusable region, stick to bottom, `--jump`, the timeline fallback |
| `mechanics.css` | Overflow per axis, overscroll containment on the axes that overflow, the sentinels, `overflow-anchor` for stick to bottom |

## Decisions

- **The host is the scroller.** No wrapper, no custom scrollbar: native scrolling, keyboard scrolling, momentum and scrollbars stay the browser's. The skin colors the scrollbars with `scrollbar-color`/`scrollbar-width`.
- **Edges come from sentinels** in the shadow root, watched by `useScrollState`'s IntersectionObserver, so no layout is read per scroll event. Sentinels sit before and after the slotted content: an edge counts as reached when the first or last line of content is in view. `axis="x"` makes the host a flex row so the end sentinel lands at the inline end; `axis="both"` sticks them to the inline start so sideways scrolling never moves them out of view. Edge and direction states follow the main axis (vertical for `y` and `both`).
- **`overflow-x`/`overflow-y`** follow the edges on the main axis (both edges in view means nothing to scroll) and a size measurement on the cross axis (only `axis="both"` has one), taken in a ResizeObserver callback.
- **Direction** flips after 8px of travel the other way (`useScrollState`), so jitter and elastic overscroll never flip it. The controller follows the axis (a getter) and reads the writing direction again when a scroll starts, so nothing restarts when they change.
- **`scrolling`** comes from `useScrollState` too: it ends on `scrollend`, or after 300 ms without a scroll event (browsers fire a lone `scroll` without `scrollend` when layout clamps the offset), and waits while a finger or the mouse button holds the area. `direction-left`/`direction-right` report the inline axis and follow the writing direction: in right-to-left text, forward is `direction-left`.
- **Overscroll** is contained only on an axis that overflows. A box that contains an axis it can't scroll would swallow the page's own wheel and touch scrolling (Chromium 144+, Firefox 150+). `chain` restores the page's scroll chaining; DESIGN.md: inner scrollers contain, except where chaining is the gesture.
- **Focusable region.** When the area overflows and nothing inside can take focus, the host gets `tabindex="0"` (an allowed host write) so keyboard users can scroll it; Chromium and Firefox make such scrollers focusable on their own, WebKit doesn't. An author `tabindex` is never touched. The element drops its own `tabindex` once the content fits or gains a control, but never while the host has focus: it waits for the blur, so focus doesn't fall to the page. Without an accessible name the element warns once in development. The scan for focusable content runs only while the area overflows, is batched to one per frame, reruns on `class` and `style` changes too (how frameworks show and hide controls), and skips mutations that add text only (streaming replies). It doesn't look inside shadow roots: a custom control without a `tabindex` on its host leaves the area a (redundant) tab stop.
- **Default role** is `region` through ElementInternals; the author's `role` attribute wins (`role="log"` for chats). A region without a name is not a landmark, so unnamed areas stay quiet.
- **Stick to bottom.**
  - Attached, the area pins to the end whenever content grows: ResizeObserver callbacks run after layout and before paint, so nothing flashes. In engines with scroll anchoring, the end sentinel is the only anchor while attached (`overflow-anchor: none` on slotted children), which keeps the end in view even before the callback runs.
  - Scrolling toward the start detaches (`:state(detached)`, `detachedchange` with `{ detached: true }`); reaching the end again, within 2px, re-attaches. Detached, anchoring works on the content again, so the reading position holds while messages arrive.
  - A pin never moves content under a finger or a held mouse button: pinning waits until release.
  - `--jump` re-attaches and scrolls to the latest. A smooth jump suppresses pinning until `scrollend` (or 1.5s), so the animation isn't cut short by new content.
  - Moving the element resets its scroll offset with no scroll event; an attached area notices (the end sentinel leaves view) and pins again.
- **`--jump`** scrolls to the end, or to the start with `data-to="start"` on the invoker. Smooth, except under reduced motion or when a key activated the invoker (keyboard-initiated actions don't animate). It works without `stick-to-bottom` too.
- **`--scroll` timeline.** Declared by a document-scoped rule (`documentMechanics`), because a timeline name declared in a shadow `:host` rule isn't visible to light-DOM animations in WebKit. Where scroll-driven animations are missing, `animation-timeline` doesn't parse, so an animation opts in to the fallback by repeating its timeline in the custom property `--animation-timeline: --scroll` (matched by index to `animation-name`, repeating like any animation list). The element pauses those animations and scrubs them from the scroll position, once per frame; animations on other timelines (`view()`) and `0s` animations are left alone. Scrubbed animations must declare a fill mode (`both`), element-api §4.1.
- **Writes on author nodes:** none. On the host: `tabindex` (only when needed, removed on unmount) and custom states.
- **Without JS** the mechanics are not there; the skin's `:not(:defined)` rules give the same overflow, so content stays reachable.
