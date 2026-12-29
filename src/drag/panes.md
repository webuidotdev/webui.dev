---
title: Panes
summary: Two parts of a screen and a border between them that you can move.
for: Give one part of the screen more room
is: hr tabindex="0"
also: splitter, split view, resizable
platform: hr, aria-orientation, pointer capture
touch: Drag the border
cursor: Drag the border, double-click hides the part
keyboard: Arrows, Home, End, Enter hides the part
default: The parts lie side by side, and the part before the border changes its size
values: `aria-orientation="horizontal"` on the border: one under the other
yours: `inline-size`, `min-inline-size` and `max-inline-size` of a part, plain CSS
clash: `<hr>` without `tabindex="0"`, which is only a line
---

```html demo
<div class="panes card" style="block-size: 15rem; padding: 0">
  <nav aria-label="Letters" style="inline-size: 9rem; padding: 0.75rem">
    <p><a href="#yuki">Yuki</a></p>
    <p><a href="#marta">Marta</a></p>
    <p><a href="#sam">Sam</a></p>
  </nav>
  <hr tabindex="0" aria-label="Width of the list">
  <article style="padding: 0.75rem 1rem">
    <h2 id="yuki">Yuki</h2>
    <p>The ferry to Naoshima leaves at nine. I have the tickets, bring something warm.</p>
  </article>
</div>
```

`<hr>` is the separator HTML has had since the beginning. With `tabindex="0"` it takes the focus, and by the standard such a separator is a control. It moves the end of the part before it.

| Attribute                         | On     | What it does                                  |
| --------------------------------- | ------ | --------------------------------------------- |
| `tabindex="0"`                    | `<hr>` | The border can be moved                       |
| `aria-label`                      | `<hr>` | What it changes, for a screen reader          |
| `aria-orientation`                | `<hr>` | `horizontal`: the parts lie one under the other |
| `hidden`                          | a part | The part is put away, Enter brings it back    |

How small or large a part may get is plain CSS on the part: `min-inline-size`, `max-inline-size`. Pushed far beyond the smallest size, the part goes away, and comes back as large as it was.

The size is an inline style on the part, so an app can keep it. `change` comes from the border when a move ends:

```js
border.addEventListener('change', () => {
  localStorage.width = list.style.inlineSize
})
```

## One under the other

```html demo
<div class="panes card" style="block-size: 18rem; padding: 0">
  <div style="block-size: 8rem; padding: 0.75rem 1rem">
    <h2>Map</h2>
    <p>Three islands, two ferries.</p>
  </div>
  <hr tabindex="0" aria-orientation="horizontal" aria-label="Height of the map">
  <div style="padding: 0.75rem 1rem">
    <h2>Places</h2>
    <p>Chichu, Benesse House, the pumpkin.</p>
  </div>
</div>
```

On a phone there is seldom room for two parts. Put the second one in a [drawer](/swipe/drawer).
