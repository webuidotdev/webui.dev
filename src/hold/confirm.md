---
title: Hold to confirm
summary: For what can't be undone. The button fills while you hold it, and only a full one counts.
platform: pointer events, CSS transitions
touch: Hold until it is full
cursor: Press and hold
keyboard: Hold Enter or Space
knobs: --hold 0.4 3 0.1 s 1
---

```html demo
<button class="solid danger" hold-confirm command="--toast" commandfor="done" value="The trip is cancelled">
  Hold to cancel the trip
</button>

<swipe-toast id="done" popover="manual" aria-label="Notifications">
  <template><p></p><button class="plain">Close</button></template>
</swipe-toast>
```

| | |
| --- | --- |
| `hold-confirm` | On a button. A short press does nothing |
| `--hold` | How long, `1s` if you don't say |
| `holding` | The attribute it has meanwhile, for your CSS |

When it is full the button is pressed for real, so `type="submit"`, `command` and your click listeners need no change. A screen reader and voice control can't hold, for them one press is enough. If it can be undone, prefer [`undo`](/type/form) to asking.
