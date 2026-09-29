# `<swipe-actions>` — row swipe actions

Wave 3 · pattern B (mechanics via named slots). Plan §6.8.

## Anatomy
```html
<ul class="mail">
  <li>
    <swipe-actions name="inbox">
      <div slot="leading"><button data-action="read">Mark read</button></div>
      <a href="/m/42" class="row">…message preview…</a>
      <div slot="trailing"><button data-action="archive">Archive</button><button data-action="delete" data-primary>Delete</button></div>
    </swipe-actions>
  </li>
</ul>
```
- The host is a horizontal scroll-snap scroller. The shadow template is `<slot name="leading">`, then the default slot, then `<slot name="trailing">`, in that order because the mechanics require it.
- Mechanics:
  - `display: flex; overflow-x: auto; scroll-snap-type: x mandatory; overscroll-behavior-x: contain; scrollbar-width: none`;
  - the content (default slot) is `flex: 0 0 100%` with `scroll-snap-align: start`;
  - action groups have `scroll-snap-align: end`/`start`.
- On load, the initial scroll position shows the content (instant scroll to the content, RTL aware).

## Behavior
- **Swiping is native scroll.** Snap points: leading actions open, closed (content), trailing actions open. A full swipe past the actions width with enough velocity commits the primary action (`data-primary`):
  - it fires `action` (`detail: { action, reason: 'full-swipe' }`);
  - the recipe removes the row with a collapse animation (height + opacity 200 ms);
  - the element never removes it itself.
- **Clicking an action button** fires `action` (`detail: { action: button.dataset.action, reason: 'click' }`) and closes.
- **Group:** swipe-actions with the same `name` behave like `<details name>`: opening one closes the others. An outside tap closes it.
- **Keyboard/AT alternative (WCAG 2.5.7):**
  - actions stay reachable: when focus enters an action button, the row reveals that side;
  - an optional `[data-part=menu-button]` inside the content can open a `dropdown-menu` with the same actions (recipe);
  - Esc closes.
- **Mouse:** `usePointerDrag` on desktop scrolls the snap container.
- **States:** `open-leading`, `open-trailing`, `swiping`. **Commands:** `--close`, `--open` (`data-side`). **Timeline:** `--swipe` (scroll timeline, x), so skins can reveal the action colors progressively.

## API
- **Attributes:** `name`, `open` (`leading` | `trailing` | empty), `full-swipe` (Boolean, default true).
- **Events:** `action`, `openchange` (`detail: { side }`).
- **Commands:** `--close`, `--open`.

## Tests
- The initial position shows the content.
- Swipe (mouse drag steps) opens the trailing side.
- Full swipe fires `action` with reason full-swipe.
- Clicking an action fires `action`.
- Group exclusivity.
- Focusing an action reveals the side.
- Esc closes.
- RTL.
- axe passes.

## Docs demos
Mail list (leading read/unread, trailing archive/delete), full-swipe delete with row collapse, RTL, keyboard alternative with a menu.

## Patterns
`swipe-list`.
