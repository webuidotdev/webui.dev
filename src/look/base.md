---
title: Base
summary: Plain HTML that already looks finished. No classes to learn before the first page.
for: Headings, text, links and tables
is: <body class="ui">
also: typography, table, reset
platform: :where(), logical properties, text-wrap
---

```html demo
<article class="stack" style="max-inline-size: 34rem; gap: 1rem">
  <h2>Ferry to Naoshima</h2>
  <p>Boats leave from <a href="#">Uno Port</a> every hour. The trip takes 20 minutes, and bicycles go free.</p>
  <div class="scroll">
    <table>
      <tr>
        <th>Leaves</th>
        <th>Arrives</th>
        <th>Price</th>
      </tr>
      <tr>
        <td>9:22</td>
        <td>9:42</td>
        <td>¥300</td>
      </tr>
      <tr>
        <td>10:30</td>
        <td>10:50</td>
        <td>¥300</td>
      </tr>
    </table>
  </div>
  <p class="muted">Press <kbd>/</kbd> to search another port.</p>
</article>
```

Styled inside `.ui`: headings, paragraphs, links, lists, `table`, `code`, `pre`, `kbd`, `hr`, images, `fieldset` and the focus ring. Margins are zero, because [layouts](/look/layout) set the space between things.

A table goes into a [`.scroll`](/look/scroll), so with many columns or large text it scrolls and not the page.

## Classes

| Class             | What it does                            |
| ----------------- | --------------------------------------- |
| `muted`           | Quieter text that still passes contrast |
| `small`           | The size of `<small>`, 15 px            |
| `visually-hidden` | Only for screen readers                 |
