---
title: Button
summary: A key. It is raised, it goes down when you press it, and its look is one word.
for: Do one thing
is: <button class="solid">
platform: :active, aria-pressed, aria-busy
touch: Tap
cursor: Click
keyboard: Enter or Space
default: A raised key
values: `solid`, `soft` or `plain`, one tone, one size
yours: `--hue`, `--radius` and `--size`
clash: Two looks, such as `solid plain`. One of them wins, and you can't see why
knobs: --hue 0 360 1 "" 281; --radius 0 1.5 0.05 rem 0.75; --size 2 3.25 0.05 rem 2.5
---

```html demo
<div class="row">
  <button class="solid">Book a seat</button>
  <button>Share</button>
  <button class="soft">Add to plan</button>
  <button class="plain">Skip</button>
</div>
```

| Class                        | Look                                  |
| ---------------------------- | ------------------------------------- |
| none                         | A raised key                          |
| `solid`                      | The main action, filled with the tone |
| `soft`                       | A pale fill                           |
| `plain`                      | No key, only a label                  |
| `danger` `success` `warning` | The tone, with any look               |
| `sm` `lg`                    | Size                                  |
| `icon`                       | Square, give it `aria-label`          |
| `round`                      | Round ends                            |

`class="button"` gives a link the same look.

## States

```html demo
<div class="row">
  <button class="solid danger">Delete</button>
  <button aria-busy="true" class="solid">Saving</button>
  <button aria-pressed="true">Bold</button>
  <button disabled>Sold out</button>
</div>
```

States are the browser's own: `aria-busy="true"` shows a spinner and keeps the width, `aria-pressed` is a key that stays down, `disabled` is disabled.
