---
title: Your design
summary: Four steps from a new color to a new look. You never fight the library, because any CSS of yours wins.
for: Make it look like yours
also: customize, style
knobs: --hue 0 360 1 "" 155; --radius 0 1.5 0.05 rem 1.2; --depth 0 2 0.1 "" 0
---

```html demo
<style>
  .shop { --hue: 155; --radius: 1.2rem; --depth: 0; --font: Georgia, serif }
  .shop .price { margin-inline-start: auto; font-size: 1.5rem }
  .shop .card { border: 2px solid var(--text) }
</style>
<div class="shop ui" style="padding: 1.25rem; border-radius: 1.5rem">
  <article class="card stack" style="max-inline-size: 17rem">
    <strong>Matcha from Uji</strong>
    <p class="muted">Stone ground, 40 g</p>
    <div class="row">
      <button class="solid">Add</button>
      <span class="price">¥1,800</span>
    </div>
  </article>
</div>
```

1. **Inputs.** `--hue`, `--chroma`, `--radius`, `--size`, `--space`, `--depth`, `--font` and `--mono` on `:root` or on any `.ui`. [Theme](/look/theme) lists what each one moves.
2. **Your CSS.** The whole library is in one cascade layer, and its selectors have almost no weight. One class of yours is enough, never `!important`:

```css
.checkout .card { border: 2px solid var(--text) }
```

3. **States.** Style them with the platform's words, there are no class names to learn:

```css
button[aria-pressed="true"] { --fill: gold }
swipe-actions:state(open) { outline: 2px solid var(--tint) }
```

4. **Inside our elements.** `::part()` reaches the pieces of a shadow tree: `swipe-actions::part(track) { border-radius: 0 }`.

## Not all of it

Leave a module out and nothing else breaks. Import `webui.dev/look/theme.css`, `webui.dev/look/base.css` and the parts you use. Keep the scripts and drop all the styles, and the behaviors still work.

To change a part more than CSS allows, copy it from `src`. It is one short file of script and one of styles with the same name.
