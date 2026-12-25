---
group: Press
title: Tabs
summary: Buttons on top, one panel below. Arrows move between them, and a link to something inside opens the right one.
platform: hidden="until-found", focusgroup, anchor positioning
---

```html demo
<tab-group style="max-inline-size: 30rem">
  <div aria-label="Route">
    <button>Boats</button>
    <button>Prices</button>
    <button>Map</button>
  </div>
  <section class="card">Every hour from 6:10 to 20:25.</section>
  <section class="card">¥300 for adults, ¥150 for children.</section>
  <section class="card">Uno Port, pier 2, across from the station.</section>
</tab-group>
```

|                |                                                                                |
| -------------- | ------------------------------------------------------------------------------ |
| First child    | Holds the buttons. `class="segmented"` makes them a [segmented track](#choice) |
| Other children | Panels, in the same order                                                      |
| `selected="1"` | The open tab, from 0. Also a property                                          |
| `tabchange`    | Event, `detail.index`                                                          |

Find in page looks into closed panels and opens the right one.
