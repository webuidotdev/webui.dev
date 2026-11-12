# Surfaces, weight, persistence and the arbiter

## The surface ladder

From lightest to heaviest:

| Rung | Examples | Costs |
|---|---|---|
| **in flow** | prose, lists, inline forms | none: it's part of the page |
| **inline region** | `<details>`, inline validation, expandable rows | shifts layout below it |
| **floating affordance** | FAB, new‑items pill, skip link | covers a corner; no trigger needed |
| **anchored layer** | `hint-popover`, `pop-over`, menus | covers nearby content; dismissed with a step |
| **persistent panel** | mini player, compose panel | stays across navigation; takes permanent space |
| **non‑modal sheet** | `sheet-view` in a non‑modal dialog or `popover="manual"` | covers part of the page; the page stays usable |
| **modal** | `sheet-view` in a modal dialog, `<dialog>` | blocks the page until dismissed |
| **route** | a new page or a `view-stack` view | full context switch; history entry |
| **system UI** | share sheet, OS file picker, notification | leaves our control |

## Rules

- Climb a rung only when the lighter one can't do the job.
- Allow one modal at a time.
- Allow one accent action per view.
- A surface's transition follows the gesture that opened it and plays in reverse when it closes.
- An anchored layer becomes a sheet on a coarse pointer (`pop-over` `adaptive`).
- Everything modal dismisses the native way: `closedby`, Escape, the back gesture.
- Declare persistence for every surface: per view, per session, or across routes.

## Weight

Weight is what a surface costs the person: how much attention it takes, whether it blocks the page, and how many steps it takes to get rid of it. Use the lightest weight that does the job. Common mistakes:
- an error toast for a single field: put the error inline instead;
- a modal for a reversible action: offer undo instead;
- a tooltip that holds a link: use a popover instead.

## The arbiter

Layers stack, and something has to decide who comes first. The **arbiter** is the one document‑wide authority for that. Its contract is in `docs/contracts/architecture.md` §4. It owns:
- the order of open layers;
- where Escape, outside presses and the back gesture go (the topmost layer first);
- where focus returns when a layer closes;
- scroll lock and `inert` while a modal is open;
- moving toasts and announcements into the topmost modal, so they stay visible and audible.

So you never have to coordinate a toast with an open dialog, a sheet with a nested sheet, or a menu inside a dialog: each element registers with the arbiter, and the arbiter keeps the stack consistent.

```mermaid [Escape with a menu open inside a modal sheet]
sequenceDiagram
  participant P as Person
  participant A as Arbiter
  participant M as Menu
  participant S as Sheet
  P->>A: Escape
  A->>M: close, the topmost layer
  M-->>A: closed
  A->>S: focus returns to the menu button
  P->>A: Escape again
  A->>S: close
  S-->>A: closed
  A-->>P: scroll lock and inert lifted, focus back on the page
```
