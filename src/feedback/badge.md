---
title: Badge
summary: A word or a number about the thing next to it.
for: Show a state or a number
is: class="badge"
also: tag, label, status
platform: color tokens
---

```html demo
<div class="row">
  <span class="badge">Draft</span>
  <span class="badge dot success">Delivered</span>
  <span class="badge dot warning">Delayed</span>
  <span class="badge danger">Cancelled</span>
  <span class="badge solid">12</span>
</div>
```

| Class         | Look                         |
| ------------- | ---------------------------- |
| `badge`       | Pale fill in the tone        |
| `badge solid` | Full fill, for a count       |
| `badge dot`   | A status dot before the word |
