---
title: Confirm
summary: For what can't be undone. The button fills while you hold it, or asks and waits for a second press.
for: Agree to what can't be undone
is: confirm
also: delete, long press
platform: pointer events, CSS transitions
touch: Hold until it is full, or tap twice
cursor: Press and hold, or click twice
keyboard: Hold Enter or Space, or press twice
default: `hold`, for one second
values: `hold` or `twice`
yours: `--hold: 2s`; `part="question"`, what `twice` asks
clash: `undo` on its form, which would ask two times
knobs: --hold 0.4 3 0.1 s 1
---

```html demo
<div class="card stack" style="max-inline-size: 22rem">
  <span><strong>Cancel the trip?</strong><br><small class="muted">You get ¥600 back on the same card</small></span>
  <button class="solid danger" confirm command="--toast" commandfor="done" value="The trip is cancelled">
    Hold to cancel
  </button>
</div>

<toast-region id="done" aria-label="Notifications">
  <template><p></p><button class="plain">Close</button></template>
</toast-region>
```

| | |
| --- | --- |
| `confirm` | On a button. A short press does nothing |
| `confirm="twice"` | The first press asks, the second one within 4 seconds counts |
| `holding`, `asking` | The attribute it has meanwhile, for your CSS |

When it is full the button is pressed for real, so `type="submit"`, `command` and your click listeners need no change. A screen reader and voice control can't hold, for them one press is enough. If it can be undone, prefer [`undo`](/input/form) to asking.

## Press twice

```html demo
<button class="solid danger" confirm="twice" command="--toast" commandfor="done" value="The trip is cancelled">
  <span>Cancel the trip</span>
  <span part="question">Really cancel?</span>
</button>
```

A double click by accident is still one press.
