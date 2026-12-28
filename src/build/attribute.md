---
title: Your own attribute
summary: A behavior for any element, now and later. Most of the library is made this way.
for: A behavior for any element
is: attribute()
platform: MutationObserver, AbortSignal
---

```html demo
<input count-letters="24" aria-label="Your name" value="Maya" style="max-inline-size: 16rem">
<output class="muted"></output>

<script type="module">
  import { attribute } from 'webui.dev'

  attribute('count-letters', (input, most, signal) => {
    const say = () => (input.nextElementSibling.value = `${input.value.length} of ${most}`)
    input.addEventListener('input', say, { signal })
    say()
  })
</script>
```

| Argument | |
| --- | --- |
| `name` | The attribute. Use a hyphen, so it never meets a future one of HTML |
| `connect` | Runs for every element that has it, also for those that come later, and again when the value changes. It gets the element, the value and a signal |
| `signal` | Aborts when the element leaves or loses the attribute. Give it to your listeners, and there is nothing to clean up |

`hold-select`, `drag-sort` and `toolname` are each one call of it.
