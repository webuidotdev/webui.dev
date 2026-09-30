# view-stack

A navigation stack for author-owned views: push and pop with transitions, an edge swipe to go back on touch, focus that follows the navigation, collapsing large titles and optional history entries. User docs live in `apps/website/content/elements/view-stack.md`; the behavior spec is `docs/specs/view-stack.md`.

- **APG pattern:** none. Each view is a named region (`<section>` with `aria-labelledby`); the invokers are ordinary buttons. Focus management follows the drill-down practice of native navigation stacks.
- **Headless pattern:** B, enhance native children (docs/plan.md §3.2)
- **Status:** experimental (Soon lab 🔮: element-scoped view transitions)

## Anatomy

```html
<view-stack id="settings">                               <!-- the host: a plain block -->
  <section data-view="root">                             <!-- a view: shown -->
    <div data-part="header">                             <!-- optional bar -->
      <span data-part="title" aria-hidden="true">Settings</span>
    </div>
    <h2 data-part="large-title">Settings</h2>            <!-- optional; collapses into the bar -->
    <button commandfor="settings" command="--push" data-view="wifi">Wi-Fi</button>
  </section>
  <section data-view="wifi" hidden>                      <!-- a view: hidden until pushed -->
    <div data-part="header">
      <button commandfor="settings" command="--back">Settings</button>
      <h2 data-part="title">Wi-Fi</h2>                   <!-- the view's heading when it has no large title -->
    </div>
    …
  </section>
</view-stack>
```

Shadow template: the default slot, then `[part=scrim]` (shown only while swiping).

## Files

- `ViewStack.ce.vue`: the behavior (renderless).
- `shared.ts`: module-level helpers: gesture constants, focus and scroll helpers, history records, and the names forwarded to document transitions. Attribute `fill`/`unfill` and input modality come from `@ui/core`.
- `swipe.ts`: the swipe-back scrub, loaded on the first touch in the edge zone (it pulls in Motion's spring maths through `createScrub`).

## Decisions

- **The model is synchronous, the views switch in the transition's update.** `--push`, `--back`, `--reset`, the methods and property writes change the stack, `view`, `stack`, `:state(can-go-back)`, the invokers' `aria-disabled` and the history entry at once. The views swap (and `viewchange` fires) inside the view transition's update, so a listener sees the new view on screen. A change that arrives while an earlier update is still pending runs that update first, so events keep their order and the next change starts from what is on screen.
- **One DOM node per view.** Pushing a view that is already in the stack goes back to it. Hidden views keep their DOM, form state and scroll position; a pushed view starts at the top, a popped-to view is restored where it was.
- **Transitions:** types `view-stack` + `push`|`pop` (+ `zoom`, `rtl`) for `:active-view-transition-type()`. The view on screen is named `view-stack-view` through document mechanics while `:state(pushing)` or `:state(popping)` is on (view-transition names are tree-scoped, so a `::slotted()` rule can't set them). Zoom morphs the invoker into the view through `webui.dev/transitions` (`morph`) and back on pop, when the invoker is still in the view below. The morph name is generated, so the pair carries `view-transition-class: view-stack-morph`, written by the transitions module (`className`) with the name on both elements while the morph runs, and the skin styles `::view-transition-*(.view-stack-morph)`, never `(*)`, which would reach every named element on the page.
- **Element-scoped transitions only for views that don't scroll.** Chromium 153 aborts element-scoped transitions at random ("Transition was aborted because of invalid state. Prepaint layout check failed") when a named element is a scroll container (overflowing or not; measured in a shadow-host harness without the element too), and more often when any style targets the scope's `::view-transition`. Document transitions are reliable there, so a stack whose views are scroll containers (every skinned stack: the skin lets views scroll) takes a document transition (`scoped: false`), with its transition tokens forwarded to the root through the transitions module's `forward` (their pseudo-elements inherit from the root). The module also falls back to document transitions once a scope aborts (`InvalidStateError`), but measured on scrolling views (Chromium 153, September 2026) the first abort came after the update in every measured run, so that change would jump without an animation; the check stays.
- **Instant, with no animation:** reduced motion (the transitions module), keyboard-initiated navigation (DESIGN.md: keyboard-initiated actions never animate), a hidden stack, forward history traversals, multi-step traversals, a traversal the browser animated itself (`NavigateEvent.hasUAVisualTransition`), and `stack` writes.
- **A press during an element-scoped transition skips it**, so the next tap lands on the live view: its pseudo-elements cover the stack while it plays. Document transitions (every skinned stack) keep the page live (`pointer-events: none` on the root's `::view-transition`) and play on, so scrolling the incoming view doesn't make it jump.
- **Swipe back is a pointer drag + scrub**, not a scroll-snap pager: a pager would need the previous view laid out beside the current one (views stay `hidden`, and the element never re-parents author nodes). `usePointerDrag` locks the horizontal axis after 10 px; `createScrub` moves the current view by its width and the previous one from `--view-stack-parallax` (30%) toward the start, and fades the scrim. The release commits past 50% or with a flick over 0.11 px/ms, on the default spring without bounce (an overshoot would open a gap at the far edge). A finger can catch the views mid-release. Touch and pen only; the mouse and the keyboard use the back button.
- **The edge zone** is 20 px wide at the inline-start edge, and starts 12 px in when the stack is flush with the screen edge, which belongs to the browser's own back swipe (Safari). The swipe is off while `history` is on: the browser's gesture already goes back. While there is somewhere to go back to, the host and its views get `touch-action: pan-y pinch-zoom` (mechanics), so horizontal pans don't start native scrolling. The views need it too: touch-action is reset at each scroll container, and skinned views scroll. The swipe module is prefetched in idle time once there is somewhere to go back to on a coarse pointer, so the first swipe tracks from its first move.
- **Implicit touch capture.** A touch is captured by the element under the finger. When the drag moves capture to the host, that element's `lostpointercapture` bubbles to `usePointerDrag`, which reads it as a cancel (core bug, reported). The element releases the implicit capture in the drag filter, so the loss arrives before the axis locks, and stops any later descendant `lostpointercapture` at the host while a swipe runs. A trusted-touch test (Chromium) covers a swipe that starts on a heading in a scrolling view.
- **During the swipe** the previous view is un-hidden and made `inert` (it is out of reach under the current one: no Tab stops, nothing for assistive technology; `aria-hidden` alone left its buttons focusable), positioned under it by mechanics (`::slotted()`), and the host clips it (`overflow: clip`). `inert` isn't in the §1.1 list of allowed writes; it is reported as an exception to add there.
- **Focus:** a push moves focus to the new view's heading (its large title, else its first heading, else the view), filling `tabindex="-1"`; a pop returns focus to the invoker that pushed the popped view, when it is still in the view shown. Commands and swipes always move focus; method calls, property writes and history traversals only when focus was in the stack or nowhere in particular. Jumps without a transition (`stack` writes, history restores, views removed by a framework) move focus to the new view's heading when it was in a view that is now hidden or gone; the last focused element is remembered, because removing a focused node drops focus to `<body>` without a focusout in some engines. Focus never scrolls the page unless the target is out of view. Every view needs a heading (a large title, or the bar title as a heading); otherwise the view itself takes focus, and the skin insets its ring.
- **History:** entries go through the History API (`pushState`/`replaceState`, which the Navigation API observes), under the key `view-stack:<id>` in `history.state`: `{ stack, depth, entry }`, next to a shared `view-stack:entry` id of the stack that wrote the entry. Every write copies the state already there, so each entry is a snapshot of every stack (and the router's state). `depth` counts this stack's own chained entries. `--back` and `--reset` traverse (`history.go`) only when the entry on screen is this stack's own (its record's `entry` matches the shared id: nothing was pushed after it by another stack or the router) and enough entries are chained behind; otherwise they pop in memory and replace the entry, which keeps its owner. A push from an entry that isn't ours starts a new chain, and first records where the stack was when the entry lacks our record. `popstate` applies the recorded stack. The Navigation API (🆕) tells when the browser animated the traversal itself. `history="hash"` also writes `#<view>` and opens that view on load; a hash the stack didn't write (an in-page link, an edited URL) opens the view it names too, with nothing behind it to traverse. The URL a page loaded with is kept until the first navigation.
- **Deep links** (the `view` attribute, a restored hash, a view left visible in the markup) get their path from the `--push` invokers inside the views, so back works as if a person had come that way.
- **Large titles:** an IntersectionObserver on the view's `[data-part=large-title]`, rooted at its scroll container with the header's height as the top margin, sets `:state(collapsed)` once the title has gone under the bar. The skin shows the small title and the bar's material then. A discrete state (not a scroll-driven animation) matches the platform: the large title scrolls with the content and the small one crossfades in.
- **Writes on author nodes (§1.1):** `hidden` and, during a swipe, `inert` on views (the exception above); `aria-labelledby` on unnamed views and an `id` on their heading; `tabindex="-1"` on a heading that takes focus; `aria-disabled` on this stack's `--back`/`--reset` invokers while there is nowhere to go back to (removed on unmount). Values the author wrote are never replaced.
- **Scroll anchoring is off on the host** (`overflow-anchor: none`): swapping views must not shift the page toward a node in the view being hidden.
- **Not done:** vertical writing modes; a stack of more than one DOM node per view (list → detail → list); interactive pop via the history gesture on engines without `hasUAVisualTransition` animates twice.
