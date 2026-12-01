# toast-region

Maintainer notes: anatomy and decisions. User docs live in `apps/website/content/elements/toast-region.md`; the behavior spec is `docs/specs/toast-region.md`.

- **APG pattern:** none fits exactly. Announcements follow the [status message](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html) and [alert](https://www.w3.org/WAI/ARIA/apg/patterns/alert/) guidance; the host is a named `region` landmark.
- **Headless pattern:** A, the host is the popover (docs/plan.md §3.2), a manual one.
- **Status:** experimental

## Anatomy

```html
<toast-region id="toasts" position="bottom-end" max="3" label="Notifications">
  <template>                                   <!-- optional: one toast; without it a default toast is built -->
    <div class="toast">                         <!-- root: gets id, data-type, data-index -->
      <strong data-field="title"></strong>      <!-- fields: text only; empty ones are hidden -->
      <p data-field="description"></p>
      <button data-field="action"></button>     <!-- runs options.action.onClick, then closes -->
      <button command="--dismiss" aria-label="Dismiss">×</button>  <!-- gets commandfor -->
    </div>
  </template>
</toast-region>

<button commandfor="toasts" command="--toast" data-title="Saved" data-type="success">Save</button>
```

```js
const id = toasts.show({ title: 'Deleted', action: { label: 'Undo', onClick: undo } })
toasts.show({ promise: save(), loading: 'Saving…', success: 'Saved', error: 'Could not save' })
toasts.update(id, { title: 'Restored' })
toasts.dismiss(id) // or dismiss() for all
```

The default toast (no template) is `div > [data-part=icon][aria-hidden] + [data-part=content](strong[data-field=title] + p[data-field=description]) + button[data-field=action] + button[data-part=dismiss][command=--dismiss][aria-label=Dismiss]`. The skin draws the icon per `data-type` and the X.

## Decisions

- **Host.** `popover="manual"` (set on connect; any other value is replaced), `role="region"` and the label through `ElementInternals`, `aria-keyshortcuts` from `hotkey`, `tabindex="-1"` so the hotkey can focus it. It is open while toasts exist (leaving ones included) and closed when empty, so an empty region isn't a landmark.
- **Live region.** The spec asks for one stable, initially empty live region. The element uses the document's shared one (`useLiveRegion`: a polite `status` and an `alert`, created on first use, following focus into a modal) instead of a node inside the host: the host is `display: none` whenever it is empty, so a region inside it would not exist in the accessibility tree before the first message, and a live region that appears together with its message is often not announced. Toasts carry no live role, so nothing is read twice. `alert` is used only for `type: 'error'` with `urgent: true`.
- **Announcement text** is the title and description joined as sentences ("Saved. Your changes are live."), from the options, or from the fields of your own element, or its text.
- **Bursts.** `useLiveRegion` writes shortly after its last call (100 ms, longer right after it moved into a modal) and speaks only the last message of a burst. The element collects the messages of toasts shown before the region writes and announces them together ("File saved. Sync finished."); a toast that changes inside the burst (a promise that settles at once) replaces its own message. The burst ends when the region's `announce` promise settles, so the two windows always match.
- **Text only.** Fields are filled with `textContent`; nothing is parsed as HTML.
- **`show()` returns the id synchronously** even while the behavior loads (`activate: 'idle'`): the subclass in `schema.ts` makes the id (`toast-region-toast-<n>`) before the call is queued. Showing an id that is on screen updates that toast.
- **Stack order.** Newest first in the DOM and at the front. `max` toasts are visible; older ones are `hidden` and wait with their timers stopped, and come back (with the time they had left) when a newer one closes. So a new message is always seen at once. Changing `max` re-lays the stack at once.
- **Into the queue.** A visible toast pushed out by a newer one leaves like a closing toast: it loses `data-index`, keeps its stack rule, gets `aria-hidden="true"` a frame later, and becomes `hidden` once its transitions end. The frame is for WebKit, which starts no transition on a slotted element in the style update that slots a new sibling in.
- **Stack variables.** `--toast-index`, `--toast-offset`, `--toast-height` per toast and `--toast-count`, `--front-height`, `--stack-height` on the host. The per-toast ones are rules keyed by the toast's id through `::slotted(#id)` in one sheet the element adopts into its shadow root (replaced with `replaceSync`, only when the stack or a height changes); the host ones go through `setVar`. Keyed by id rather than `[data-index]`, so a leaving toast keeps its own values while it animates out.
  - The spec's "`sibling-index()` where supported" isn't used for position: leaving toasts stay in the DOM during their exit, which would shift sibling indices mid-animation. The measured values are needed anyway for offsets and heights.
  - A new toast is measured by the `ResizeObserver` (after layout, before paint), not in `show()`: measuring there would compute its first style before its rule exists, and every value that changed after that would transition in with the entrance. Until then its rule has no `--toast-height`, and the skin's fallbacks leave it unclamped.
  - Heights are natural heights. A toast that isn't clamped reports its `offsetHeight`. One the skin clamps (collapsed, behind the front one) reports the bottom of its lowest child plus its end padding and border: `scrollHeight` leaves the end padding out in some layouts, and a height measured under its own clamp would keep the toast short when its text grows. A `ResizeObserver` watches each toast and its element children, since a clamped box doesn't change when its text grows.
- **Leaving.** A closing toast gets `aria-hidden="true"` (out of the accessibility tree, out of the stack order) and loses `data-index`; it is removed once its running animations finish (at most 2 s). The toast that had focus hands it on first (see Keyboard). It is not `hidden`: Firefox can't transition `display`, so a `hidden` toast couldn't animate out there.
- **Timers.** At least 5000 ms (`duration` and per-toast `duration` are clamped); `Infinity` keeps a toast. Toasts with an action, errors and promises in flight (whatever their `type`) never time out (WCAG 2.2.1). Timers stop while the pointer is over the stack, focus is inside, the stack is tapped open or pinned with `--expand`, a swipe is in progress, the page is hidden or another window is in front; they resume with the time left. Focus pauses only when it came from the keyboard (or a script): a click that focuses a toast button, or the region itself in WebKit, is already covered by hover, and that pause ends when the pointer leaves. `paused` and `expanded` watchers flush synchronously, so a pause stops the clocks in the same task.
- **Touch.** No hover: a tap on a toast (not on its buttons) expands and pauses the stack until a press outside.
- **Swipe.** `usePointerDrag` on the host (10 px axis lock, pointer capture, click suppression). The dismiss direction follows the position: vertical toward the stack's edge, horizontal toward its side (`end` is right in LTR, left in RTL); centered stacks only rubber-band sideways. The toast follows through `createScrub` (a paused animation of `translate` and `opacity`) in `swipe.ts`, which is loaded when the first toast shows, so the motion chunk stays out of the first load. A release faster than 0.11 px/ms toward the edge dismisses (reason `swipe`); so does a slow release past half the toast, and anything else springs back. Against the direction the toast gives 24 px at most. A drag that grabs a toast while it springs back takes over the same track from where the toast is on screen (`Scrub.value`, mapped back to pixels through the inverse of the rubber band, `unrubberband` from `@ui/core`), so nothing jumps. A toast swiped away keeps `data-swiping` while it leaves: CSS transitions outrank animations in the cascade, so the skin turns its transitions off on `[data-swiping]`, and the exit transition can't take over from the release spring. Under reduced motion the track moves `translate` only; a committed swipe leaves the toast where the finger let go, drops `data-swiping`, and the skin's opacity exit fades it.
- **Promises.** `loading` (`data-type="loading"`, `aria-busy="true"`), then `success` or `error` in the same element (`aria-busy="false"`, which the skin uses for a one-time icon swap and text crossfade). An outcome can be a string, options, or a function of the value; no outcome closes the toast.
- **Modals.** A top-layer popover outside an open modal is inert (whatwg/html#10811). A `MutationObserver` on `open` attributes tracks modal dialogs in the order they opened; the region moves into the topmost one (`moveBefore` where available, else `insertBefore`), shows itself again so it's above the modal in the top layer, and moves back to where it was when the modal closes or is removed. `:state(instant)` is on for two frames around each move. This is the element's documented re-parenting (contract §1.1).
- **Keyboard.** `hotkey` (default `Alt+T`, `aria-keyshortcuts` syntax) focuses the region, and pressed again returns focus to where it was. It is matched by `matchesShortcut` from `@ui/core`, with the rules of `useHotkeys` (Meta is Ctrl off Apple platforms; letters and digits also match by physical key); the display tables live in their own module, so matching doesn't load them. Escape closes the focused toast (or the front one when the region itself has focus) and is consumed, so a dialog around the region stays open. When the focused toast leaves, focus moves before the toast is marked `aria-hidden`:
  - from the keyboard, to the next toast's first control, else the region;
  - when no toast is left (also when the region itself had focus), back to where focus came from (the hotkey, or the element focus came from on entering), else the first control of the modal dialog that holds the region, else it is let go;
  - after a pointer press, it is let go (blurred), so the stack doesn't stay paused.
  Focus the element moves itself uses `focusVisible: true`, so the region shows its ring after Alt+T even when the last input was a click. Focus entering or leaving the stack from the keyboard spreads or folds it without motion (`:state(instant)` for two frames).
- **Commands.** `--toast` reads `data-title`, `data-description`, `data-type`, `data-action` (a label; the toast closes with reason `action`), `data-duration` and `data-urgent` from the invoker. `--dismiss` closes the toast that holds the invoker, or all toasts. `--expand` pins the stack open and keeps `aria-expanded` on the invoker.
- **Command buttons in toasts.** The region's command buttons (`--dismiss`, `--expand`, `--toast`) without `commandfor` in a toast, a template clone, the default toast or your own `element`, get `commandfor` pointing at the region (which gets an id if it has none): the invokers polyfill throws on a command without a target. A `--dismiss` button added to a toast after it showed still closes it through a click handler.
- **Writes.** On toast roots: `id`, `hidden` (queued), `aria-hidden` (leaving, or on its way to the queue), `data-type`, `data-index`, `data-swiping`, `aria-busy`; on fields: text and `hidden`; `commandfor` on the region's command buttons in toasts; `aria-expanded` on `--expand` invokers; on the host: `popover`, `tabindex`, `id` (only when a command needs one). Never `class` or `style`. The contract's §1.1 table doesn't list the toast-root data attributes, `commandfor` or `aria-expanded` yet (reported).
- **Removal.** Taking the region out of the page for longer than a task unmounts it: timers stop and its toasts are removed.
