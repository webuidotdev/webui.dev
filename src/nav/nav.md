---
group: Look
title: Navigation
summary: A bar, breadcrumbs, page numbers and steps. The current one is marked with aria-current, so everyone knows where they are.
platform: aria-current, position: sticky, backdrop-filter
---

```html demo
<div class="stack" style="gap: 2rem">
  <nav class="bar card" aria-label="Main">
    <strong>Ferries</strong>
    <a href="#nav" aria-current="page">Routes</a>
    <a href="#nav">Tickets</a>
    <button class="solid sm end">Sign in</button>
  </nav>
  <nav aria-label="Breadcrumbs">
    <ol class="crumbs">
      <li><a href="#nav">Japan</a></li>
      <li><a href="#nav">Kagawa</a></li>
      <li><a href="#nav" aria-current="page">Naoshima</a></li>
    </ol>
  </nav>
  <ol class="steps">
    <li>Route</li>
    <li aria-current="step">Passengers</li>
    <li>Payment</li>
  </ol>
  <nav aria-label="Pages">
    <ol class="pages">
      <li><a href="#nav">1</a></li>
      <li><a href="#nav" aria-current="page">2</a></li>
      <li><a href="#nav">3</a></li>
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
