---
title: Swipe actions
summary: Swipe a row to see what you can do with it. Swipe all the way to do it.
for: Archive or delete a row
is: <swipe-actions>
also: list row, delete
platform: scroll snap, slots
touch: Swipe the row
cursor: Drag it, or scroll with two fingers
keyboard: Tab slides them in
default: A swipe shows the actions
values: `full-swipe`: all the way presses the outermost one
yours: `slot="leading"` and `slot="trailing"`, your buttons
---

```html demo
<ul class="card" style="max-inline-size: 28rem">
  <li>
    <swipe-actions full-swipe id="mail-1">
      <button slot="leading" class="success">Read</button>
      <span class="avatar">MC</span>
      <span class="grow">Maya Chen<br><small class="muted">See you at the gate</small></span>
      <button class="icon plain" command="--reveal" commandfor="mail-1" aria-label="Actions for Maya Chen">⋯</button>
      <button slot="trailing" class="warning">Later</button>
      <button slot="trailing" class="danger">Delete</button>
    </swipe-actions>
  </li>
  <li>
    <swipe-actions full-swipe id="mail-2">
      <button slot="leading" class="success">Read</button>
      <span class="avatar success">LP</span>
      <span class="grow">Leo Park<br><small class="muted">Slides for Monday</small></span>
      <button class="icon plain" command="--reveal" commandfor="mail-2" aria-label="Actions for Leo Park">⋯</button>
      <button slot="trailing" class="danger">Delete</button>
    </swipe-actions>
  </li>
</ul>
```

|                                    |                                                                    |
| ---------------------------------- | ------------------------------------------------------------------ |
| `slot="leading"` `slot="trailing"` | Buttons or links behind the start and the end of the row           |
| `full-swipe`                       | A swipe all the way presses the outermost one                      |
| `--reveal`                         | Command for a visible button, `value="leading"` for the other side |
| `reveal(side)` `close()`           | The same from script                                               |
| `:state(open)`                     | The actions are in view                                            |

An action is a real button. In a [form](/input/form) a full swipe submits it. Tab reaches the actions and slides them in, and only one row is open at a time.
