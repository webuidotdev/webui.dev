---
title: Dialog
summary: A question that waits for an answer, and a small panel that doesn't. Both are the browser's own.
for: Ask, and wait for the answer
is: <dialog>
also: modal, popover, alert
platform: dialog, popover, closedby, @starting-style
touch: Tap outside to close
cursor: Click outside to close
keyboard: Escape closes, Tab stays inside
knobs: --radius 0 1.5 0.05 rem 0.75
---

```html demo
<div class="card stack" style="max-inline-size: 22rem">
  <span><strong>Uno to Naoshima</strong><br><small class="muted">Tomorrow at 9:22</small></span>
  <div class="row">
    <button class="grow" commandfor="trip-info" command="toggle-popover">Details</button>
    <button class="danger" commandfor="cancel-trip" command="show-modal">Cancel trip</button>
  </div>
</div>
<dialog id="cancel-trip" role="alertdialog" closedby="any">
  <form method="dialog" class="stack">
    <h2>Cancel the trip?</h2>
    <p class="muted">You get ¥600 back on the same card.</p>
    <div class="row">
      <button class="grow" autofocus>Keep it</button>
      <button class="solid danger grow" value="cancel">Cancel trip</button>
    </div>
  </form>
</dialog>
<div id="trip-info" popover>
  <p>Uno to Naoshima, 9:22, two people</p>
</div>
```

| Markup                                    | When                                                                     |
| ----------------------------------------- | ------------------------------------------------------------------------ |
| `<dialog>` with `command="show-modal"`    | The page must wait. Focus stays inside and returns to the button         |
| `popover` with `command="toggle-popover"` | The page goes on. It hangs from the button and closes on a press outside |
| `closedby="any"` on a dialog              | A press outside closes it too                                            |
| `role="alertdialog"` on a dialog          | It warns. A screen reader says its first paragraph with the name         |

The first heading names a dialog for a screen reader. Without a heading give it an `aria-label`.

`dialog.returnValue` is the `value` of the button that closed it.
