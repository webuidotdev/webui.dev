---
title: Server-driven DOM
description: htmx swaps, Turbo snapshots and morphing libraries replace markup under running elements. How elements stay correct, and the few rules that help.
order: 5
---

Some apps render on the server and replace parts of the page as people use it: htmx swaps a fragment, Turbo restores a cached snapshot, a morphing library patches the DOM in place. Elements are built for this. They keep their state in the markup you send and in the platform, not in a framework's memory, so replacing HTML never leaves them half-updated.

## What elements promise

- **State comes back from the markup.** On every connection, an element reads its attributes and its children again, and rebuilds everything else: ARIA wiring, ids, listeners.
- **They write little on your nodes.** Only ARIA states, `id`, `tabindex`, `hidden`, and an `anchor-name` where implicit anchors aren't supported. Never `class` or `style`. A morph that drops one of these gets it back on the next update.
- **Their own state is invisible to the DOM.** `:state(open)` and friends live in the element's internals, so a swap can't copy a stale value or strip a fresh one.
- **Moves keep state.** Elements handle `moveBefore()`, so a node moved in the tree keeps running instead of restarting, where the browser supports it.
- **Removal is forgiving.** An element that's taken out and put back within the same task keeps its state; it only tears down once it stays disconnected.

## htmx

Swapped fragments just work: elements in the old fragment disconnect, the ones in the new fragment connect and read their attributes. Render the state you want in the HTML:

```html
<dialog id="share" open>
  <sheet-view detents="medium large" detent="large">…</sheet-view>
</dialog>
```

To keep an element running across a swap, such as a carousel mid-slide or a player, give it an `id` and `hx-preserve`:

```html
<scroll-carousel id="gallery" hx-preserve>…</scroll-carousel>
```

## Turbo

Turbo Drive restores pages from snapshots, which are clones. A cloned element is a fresh instance that reads its attributes, like any other. Mark elements that should survive navigation with `data-turbo-permanent` and an `id`:

```html
<toast-region id="toasts" data-turbo-permanent></toast-region>
```

Turbo takes the snapshot before it leaves the page. If an overlay is open at that moment, close it first, or it will be open again when people come back:

```js
document.addEventListener('turbo:before-cache', () => {
  for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close()
})
```

## Morphing

Morphing libraries such as idiomorph (used by Turbo 8, and an extension for htmx) compare the new HTML with the page and patch the differences. Two things help:

- **Let elements keep what they write.** A morph may remove an `aria-expanded` or an `id` an element added. Elements restore them on the next update, but you can also skip them: morph with the element as permanent, or ignore attributes you didn't render.
- **Render what the server knows.** If a menu should be open after the update, render it open. Morphing sets attributes, and elements follow attributes.

## Framework properties

Properties set from JavaScript, such as `el.items = [...]`, live on the instance. When a swap replaces the node, the new instance starts from its attributes. For state that should survive server updates, render it as an attribute, or set it again after the swap:

```js
document.body.addEventListener('htmx:afterSwap', () => {
  document.querySelector('sortable-list').value = savedOrder
})
```

## Checklist

- Render state as attributes: `open`, `value`, `detent`, `index`.
- Give long-lived elements an `id` and keep them out of swaps (`hx-preserve`, `data-turbo-permanent`).
- Close overlays before a snapshot is cached.
- Don't copy an element's own ARIA states into your templates; it sets them.
