---
title: Navigation
summary: A bar, breadcrumbs, page numbers and steps. The current one is marked with aria-current, so everyone knows where they are.
for: Know where you are and where to go
is: class="bar"
also: navbar, breadcrumbs, pagination, steps
platform: aria-current, position: sticky, backdrop-filter
---

```html demo
<div class="stack" style="gap: 2rem">
  <nav class="bar card" aria-label="Main">
    <strong>Ferries</strong>
    <a href="#" aria-current="page">Routes</a>
    <a href="#">Tickets</a>
    <button class="solid sm end">Sign in</button>
  </nav>
  <nav aria-label="Breadcrumbs">
    <ol class="crumbs">
      <li><a href="#">Japan</a></li>
      <li><a href="#">Kagawa</a></li>
      <li><a href="#" aria-current="page">Naoshima</a></li>
    </ol>
  </nav>
  <ol class="steps">
    <li>Route</li>
    <li aria-current="step">Passengers</li>
    <li>Payment</li>
  </ol>
  <nav aria-label="Pages">
    <ol class="pages">
      <li><a href="#">1</a></li>
      <li><a href="#" aria-current="page">2</a></li>
      <li><a href="#">3</a></li>
    </ol>
  </nav>
</div>
```

| Class    | On                                                  | Marked with           |
| -------- | --------------------------------------------------- | --------------------- |
| `bar`    | `<nav>` or `<header>`, `sticky` keeps it at the top | `aria-current="page"` |
| `crumbs` | `<ol>`                                              | `aria-current="page"` |
| `pages`  | `<ol>`                                              | `aria-current="page"` |
| `steps`  | `<ol>`                                              | `aria-current="step"` |
