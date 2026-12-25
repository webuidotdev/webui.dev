---
title: Tabs
summary: Buttons on top, one panel below. Swipe the panel, and the next one follows your finger.
for: Switch between views of one thing
is: <swipe-tabs>
also: pager
platform: hidden="until-found", focusgroup, anchor positioning
touch: Swipe the panel, or tap a tab
cursor: Click a tab, or scroll with two fingers
keyboard: Arrows
---

```html demo
<swipe-tabs style="max-inline-size: 30rem">
  <div aria-label="Route">
    <button>Boats</button>
    <button>Prices</button>
    <button>Map</button>
  </div>
  <section class="card">Every hour from 6:10 to 20:25.</section>
  <section class="card">¥300 for adults, ¥150 for children.</section>
  <section class="card">Uno Port, pier 2, across from the station.</section>
</swipe-tabs>
```

|                |                                                                                |
| -------------- | ------------------------------------------------------------------------------ |
| First child    | Holds the buttons. `class="segmented"` makes them a [segmented track](/input/choice) |
| Other children | Panels, in the same order                                                      |
| `selected="1"` | The open tab, from 0. Also a property                                          |
| `tabchange`    | Event, `detail.index`                                                          |

The panels lie side by side in a native scroller, so a swipe has the feel of the system. Find in page looks into closed panels and opens the right one, and so does a link to something inside.
