---
title: Server-rendered pages and partial updates
description: Swapped fragments, cached page snapshots and morphed markup under running elements. How elements stay correct, and the few rules that help.
order: 5
---

Some apps render on the server and replace parts of the page as people use it. A response swaps one fragment, a cached snapshot of a page is restored on Back, or a morphing step patches the DOM in place. Elements are built for all three. They keep their state in the markup you send and in the platform, not in a framework's memory, so replacing HTML never leaves them half-updated.

## What elements promise

- **State comes back from the markup.** On every connection, an element reads its attributes and its children again, and rebuilds everything else: ARIA wiring, ids, listeners.
- **They write little on your nodes.** Only ARIA states, `id`, `tabindex`, `hidden`, and an `anchor-name` where implicit anchors aren't supported. Never `class` or `style`. A morph that drops one of these gets it back on the next update.
- **Their own state is invisible to the DOM.** `:state(open)` and friends live in the element's internals, so a swap can't copy a stale value or strip a fresh one.
- **Moves keep state.** Elements handle `moveBefore()`, so a node moved in the tree keeps running instead of restarting, where the browser supports it.
- **Removal is forgiving.** An element that's taken out and put back within the same task keeps its state; it only tears down once it stays disconnected.

## Swapping a fragment

Swapped fragments just work: elements in the old fragment disconnect, and the ones in the new fragment connect and read their attributes. Render the state you want in the HTML:

```html
<dialog id="share" open>
  <sheet-view detents="medium large" detent="large">…</sheet-view>
</dialog>
```

To keep an element running across a swap, such as a carousel mid-slide or a player, keep it out of the replaced markup. Give it an `id` and use your tool's way of preserving an element. If you assemble the new content yourself, move the live element into it with `moveBefore()`, which keeps it connected, instead of replacing it:

```js
const live = document.getElementById('gallery')
const slot = next.querySelector('#gallery')
slot.parentNode.moveBefore(live, slot)
slot.remove()
```

## Restoring a cached snapshot

Tools that restore pages from cached snapshots restore clones. A cloned element is a fresh instance that reads its attributes, like any other. Mark elements that should survive navigation as permanent, with an `id`.

The snapshot is taken as people leave the page. If an overlay is open at that moment, close it first, or it will be open again when they come back. Do it in your tool's "before cache" hook, or on `pagehide` for the browser's own back/forward cache:

```js
addEventListener('pagehide', () => {
  for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close()
})
```

## Morphing

Morphing compares the new HTML with the page and patches the differences. Two things help:

- **Let elements keep what they write.** A morph may remove an `aria-expanded` or an `id` an element added. Elements restore them on the next update, but you can also skip them: morph the element as permanent, or ignore attributes you didn't render.
- **Render what the server knows.** If a menu should be open after the update, render it open. Morphing sets attributes, and elements follow attributes.

## Properties set from script

Properties set from JavaScript, such as `el.value = [...]`, live on the instance. When a swap replaces the node, the new instance starts from its attributes. For state that should survive server updates, render it as an attribute, or set it again after the swap, in your tool's "after swap" event or a `MutationObserver`.

## Checklist

- Render state as attributes: `open`, `value`, `detent`, `index`.
- Give long-lived elements an `id` and keep them out of swaps.
- Close overlays before a snapshot is cached.
- Don't copy an element's own ARIA states into your templates; it sets them.
