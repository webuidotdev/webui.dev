---
title: Signals
summary: A value that knows who reads it. The form follows the proposal for JavaScript itself.
for: A value that updates the page
is: signal()
platform: the TC39 Signals proposal
---

```html demo
<div class="stepper">
  <button id="less" aria-label="Fewer">−</button>
  <output id="seats" style="min-inline-size: 3rem; text-align: center; align-self: center"></output>
  <button id="more" aria-label="More">+</button>
</div>
<p id="price"></p>

<script type="module">
  import { Signal, effect } from 'webui.dev'

  const seats = new Signal.State(2)
  const price = new Signal.Computed(() => seats.get() * 300)

  document.getElementById('less').onclick = () => seats.set(Math.max(1, seats.get() - 1))
  document.getElementById('more').onclick = () => seats.set(seats.get() + 1)
  effect(() => {
    document.getElementById('seats').value = seats.get()
    document.getElementById('price').textContent = `¥${price.get()}`
  })
</script>
```

| | |
| --- | --- |
| `new Signal.State(value)` | A value. `get()` and `set()` |
| `new Signal.Computed(fn)` | Counted from others, only when someone asks |
| `effect(fn, signal)` | Runs now, and after something it read changes. What it returns cleans up before the next run |

When browsers have [signals of their own](https://github.com/tc39/proposal-signals), this module leaves the package and your code stays the same.
