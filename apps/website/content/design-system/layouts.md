---
title: Layouts
description: Nine layout primitives as attributes on semantic elements. They adapt to the space they're given, not to the screen.
order: 5
---

A layout is a `data-layout` attribute on any element, configured with custom properties on the same element. The layouts are intrinsic: they respond to the space available, so the same markup works in a narrow sidebar and a wide main column, with no media queries.

```html
<ul data-layout="cluster" style="--gap: var(--space-2)">…</ul>
```

Each layout sets its own defaults, so a nested layout never inherits its parent's `--gap` or `--min`.

## Stack

Children one above the other, with even space between them.

::demo{title="Stack" align="start"}
```html
<div data-layout="stack" style="--gap: var(--space-3); max-inline-size: 24rem">
  <article class="card"><h3>Draft</h3><p>Saved 2 minutes ago.</p></article>
  <article class="card"><h3>Review</h3><p>Two comments to resolve.</p></article>
  <article class="card"><h3>Published</h3><p>Live since Monday.</p></article>
</div>
```
::

::props-table{name="Property"}
---
rows:
  - name: --gap
    type: length
    default: var(--space-4)
    description: Space between children.
---
::

## Cluster

A row that wraps, for tags, buttons and toolbars.

::demo{title="Cluster" align="start"}
```html
<div data-layout="cluster" style="--gap: var(--space-2)">
  <span class="badge">Design</span>
  <span class="badge">Engineering</span>
  <span class="badge" data-tone="accent">Research</span>
  <span class="badge">Support</span>
  <span class="badge">Marketing</span>
  <span class="badge" data-tone="success">Sales</span>
</div>
```
::

::props-table{name="Property"}
---
rows:
  - name: --gap
    type: length
    default: var(--space-3)
    description: Space between items, in both directions.
  - name: --justify
    type: justify-content
    default: flex-start
    description: Horizontal alignment.
  - name: --align
    type: align-items
    default: center
    description: Vertical alignment.
---
::

## Grid

As many equal columns as fit, each at least `--min` wide.

::demo{title="Grid" align="start"}
```html
<div data-layout="grid" style="--min: 10rem">
  <article class="card"><h3>Tokens</h3><p>The values.</p></article>
  <article class="card"><h3>Base</h3><p>The defaults.</p></article>
  <article class="card"><h3>Layouts</h3><p>The structure.</p></article>
  <article class="card"><h3>Components</h3><p>The details.</p></article>
</div>
```
::

::props-table{name="Property"}
---
rows:
  - name: --min
    type: length
    default: 16rem
    description: The narrowest a column may get before the grid drops a column.
  - name: --gap
    type: length
    default: var(--space-4)
    description: Space between cells.
---
::

## Sidebar

A side next to the content, which stacks under it when the content would get narrower than `--content-min`. Add `data-side="end"` for a trailing side.

::demo{title="Sidebar" align="start"}
```html
<div data-layout="sidebar" style="--side: 12rem">
  <nav aria-label="Settings" class="card" data-variant="concave">
    <ul role="list" data-layout="stack" style="--gap: var(--space-2)">
      <li><a href="#profile">Profile</a></li>
      <li><a href="#billing">Billing</a></li>
      <li><a href="#team">Team</a></li>
    </ul>
  </nav>
  <article class="card">
    <h3>Profile</h3>
    <p>The content takes the rest of the row, and moves under the side when the row gets too narrow for both.</p>
  </article>
</div>
```
::

::props-table{name="Property"}
---
rows:
  - name: --side
    type: length
    default: 20rem
    description: The side's width when they sit next to each other.
  - name: --content-min
    type: percentage
    default: 50%
    description: The narrowest the content may get before the side stacks.
  - name: --gap
    type: length
    default: var(--space-5)
    description: Space between side and content.
---
::

## Center

A centered column with a maximum width and a gutter on each side.

::demo{title="Center" align="start"}
```html
<div data-layout="center" style="--max: 32ch">
  <h2>A readable measure</h2>
  <p>Long lines tire the eye. The center layout keeps text near 65 characters per line, and keeps a gutter on narrow screens.</p>
</div>
```
::

::props-table{name="Property"}
---
rows:
  - name: --max
    type: length
    default: var(--measure)
    description: The column's maximum width.
  - name: --gutter
    type: length
    default: var(--space-4)
    description: The least space on each side.
---
::

## Cover

A block at least `--min-block` tall whose main element, an `h1` or anything with `data-centered`, sits in the middle, with the rest above and below.

::demo{title="Cover" height="360"}
```html
<section data-layout="cover" style="--min-block: 20rem" class="card" data-variant="concave">
  <p>Chapter one</p>
  <h1>The platform keeps getting better</h1>
  <p><a href="#read">Start reading</a></p>
</section>
```
::

::props-table{name="Property"}
---
rows:
  - name: --min-block
    type: length
    default: 100svh
    description: The smallest height.
  - name: --gap
    type: length
    default: var(--space-4)
    description: The padding, and the least space around the centered element.
---
::

## Switcher

Children side by side above a container width, all stacked below it. No in-between state where one item wraps alone. More than four children always stack.

::demo{title="Switcher" align="start"}
```html
<div data-layout="switcher" style="--threshold: 32rem">
  <article class="card"><h3>Free</h3><p>For trying things out.</p></article>
  <article class="card"><h3>Pro</h3><p>For people who ship.</p></article>
  <article class="card"><h3>Team</h3><p>For everyone at once.</p></article>
</div>
```
::

Switch the preview to the phone size to see the cards stack.

::props-table{name="Property"}
---
rows:
  - name: --threshold
    type: length
    default: var(--container-lg)
    description: The container width at which children switch from a column to a row.
  - name: --gap
    type: length
    default: var(--space-4)
    description: Space between children.
---
::

## Frame

A fixed aspect ratio that crops images and video to fit.

::demo{title="Frame" align="start"}
```html
<div data-layout="frame" style="--ratio: 16 / 9; max-inline-size: 28rem">
  <img src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 400'%3E%3Crect width='400' height='400' fill='%2393c5fd'/%3E%3Ccircle cx='200' cy='200' r='120' fill='%23dbeafe'/%3E%3C/svg%3E" alt="A pale circle on a blue square, cropped to 16:9" width="400" height="400">
</div>
```
::

::props-table{name="Property"}
---
rows:
  - name: --ratio
    type: aspect-ratio
    default: 16 / 9
    description: Width to height.
---
::

## Lanes

Masonry: items of different heights packed into columns. Where `display: grid-lanes` exists it keeps reading order across rows; elsewhere CSS columns give a similar result, ordered down each column.

::demo{title="Lanes" align="start"}
```html
<div data-layout="lanes" style="--min: 9rem">
  <article class="card"><h3>One</h3><p>Short.</p></article>
  <article class="card"><h3>Two</h3><p>A little longer, so it takes two lines or three.</p></article>
  <article class="card"><h3>Three</h3><p>Short.</p></article>
  <article class="card"><h3>Four</h3><p>The longest of them all, to show how the lanes pack items of different heights without leaving gaps.</p></article>
  <article class="card"><h3>Five</h3><p>Medium length text.</p></article>
  <article class="card"><h3>Six</h3><p>Short.</p></article>
</div>
```
::

::props-table{name="Property"}
---
rows:
  - name: --min
    type: length
    default: 16rem
    description: The narrowest a lane may get.
  - name: --gap
    type: length
    default: var(--space-4)
    description: Space between items.
---
::

## Platform

::tiers{features="flexbox-gap,grid,container-queries,aspect-ratio,logical-properties,grid-lanes"}
::
