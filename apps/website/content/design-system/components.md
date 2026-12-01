---
title: Components
description: Buttons, badges, cards, callouts, fields and more, in CSS alone. Native markup plus a class or a data attribute; no script.
order: 6
---

These components need no JavaScript. Each one is native markup plus a class or a data attribute, configured with `data-variant`, `data-size` and `data-tone`. Colors come from system tokens, so every theme and color scheme applies, and each component has override hooks for its sizes, such as `--card-radius-override`.

## Button

The classless `<button>` is the neutral one. `data-variant` sets the emphasis, `data-tone` the color family and `data-size` the height. Keep one filled button per view.

::demo{title="Variants and tones"}
```html
<button type="button" data-variant="solid">Save</button>
<button type="button">Cancel</button>
<button type="button" data-variant="soft">Soft</button>
<button type="button" data-variant="outline">Outline</button>
<button type="button" data-variant="ghost">Ghost</button>
<button type="button" data-variant="solid" data-tone="danger">Delete</button>
<button type="button" data-variant="soft" data-tone="success">Confirm</button>
```
::

::demo{title="Sizes, icons, toggles and loading"}
```html
<button type="button" data-size="sm">Small</button>
<button type="button">Medium</button>
<button type="button" data-size="lg">Large</button>
<button type="button" data-variant="solid">
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
  <span>New project</span>
</button>
<button type="button" data-icon-only aria-label="Add">
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
</button>
<button type="button" aria-pressed="true">Bold</button>
<button type="button" data-variant="solid" aria-busy="true" disabled>Saving</button>
<a href="#start" data-variant="outline">A link that looks like a button</a>
```
::

Buttons scale to 97% while pressed; `data-press="static"` turns that off. `aria-busy="true"` shows a spinner next to the label. A row of attached buttons is a `.button-group`:

::demo{title="Button group"}
```html
<div class="button-group" role="group" aria-label="Pages">
  <button type="button">Previous</button>
  <button type="button">Today</button>
  <button type="button">Next</button>
</div>
```
::

## Badge

A short status or count next to other content.

::demo{title="Badges"}
```html
<span class="badge">Draft</span>
<span class="badge" data-tone="accent">New</span>
<span class="badge" data-tone="success">Paid</span>
<span class="badge" data-tone="warning">Due soon</span>
<span class="badge" data-tone="danger">Overdue</span>
<span class="badge" data-variant="solid">12</span>
<span class="badge" data-variant="outline" data-tone="success">Live</span>
<span class="badge" data-size="sm">Small</span>
```
::

## Chips

Compact choices that filter a view, and tags people can remove. Checkboxes choose any number, radios exactly one. The inputs stay native, so Space toggles, arrow keys move between radios and the form submits the values. A selected chip shows a check as well as a tint.

::demo{title="Filter chips and a tag"}
```html
<fieldset class="chips">
  <legend>Show</legend>
  <label class="chip"><input type="checkbox" name="show" value="unread" checked> Unread</label>
  <label class="chip"><input type="checkbox" name="show" value="starred"> Starred</label>
  <label class="chip"><input type="checkbox" name="show" value="files"> With files</label>
</fieldset>
<div class="chips">
  <span class="chip">Design <button type="button" aria-label="Remove Design"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.5" fill="none"/></svg></button></span>
</div>
```
::

## Card

A surface that groups content, convex by default. `data-variant="floating"` lifts it off the page and `"concave"` sinks it in; media marked `data-bleed` runs to its edges and follows its corners.

::demo{title="Cards" align="start"}
```html
<div data-layout="grid" style="--min: 12rem">
  <article class="card">
    <h3>Convex</h3>
    <p>Rises from the page: a bright top edge and a glint.</p>
  </article>
  <article class="card" data-variant="floating">
    <h3>Floating</h3>
    <p>Detached above the page, with a cast shadow.</p>
  </article>
  <article class="card" data-variant="concave">
    <h3>Concave</h3>
    <p>Sunk into the page: darker, shaded along the top.</p>
  </article>
  <a class="card" href="#card">
    <h3>Link card</h3>
    <p>The whole surface is one link.</p>
  </a>
</div>
```
::

## Callout

A highlighted note inside content. An icon as the first child gets its own column. Use `role="note"` for asides, and `role="status"` or `role="alert"` only for live messages.

::demo{title="Callouts" align="start"}
```html
<div data-layout="stack" style="--gap: var(--space-3); max-inline-size: 30rem">
  <aside class="callout" role="note">
    <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M12 11v5M12 8h.01" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
    <strong>Heads up</strong>
    <p>Content wraps beside the icon.</p>
  </aside>
  <aside class="callout" data-tone="warning" role="note">
    <strong>Trial ends in 3 days</strong>
    <p>Add a payment method to keep your projects.</p>
  </aside>
  <aside class="callout" data-tone="danger" data-variant="outline" role="note">
    <strong>Deleting is permanent</strong>
    <p>Export anything you want to keep first.</p>
  </aside>
</div>
```
::

## Field

A label, its control, a hint and an error, laid out by CSS. The error shows once the control is invalid after interaction, with an icon, so color is never the only cue. See [Forms](/guides/forms).

::demo{title="Field" height="240" align="start"}
```html
<div class="field" style="max-inline-size: 20rem">
  <label for="username">Username</label>
  <input id="username" value="taken" aria-invalid="true" aria-describedby="username-error">
  <small data-part="error" id="username-error">That username is taken. Try another one.</small>
</div>
```
::

## Switch

A checkbox with `role="switch"`, drawn as a switch, so it submits like one. `.switch-row` puts a setting and its switch on one line.

::demo{title="Switch rows" align="start"}
```html
<div style="max-inline-size: 20rem">
  <label class="switch-row">Wi-Fi <input type="checkbox" role="switch" checked></label>
  <label class="switch-row">Bluetooth <input type="checkbox" role="switch"></label>
  <label class="switch-row">Airplane mode <input type="checkbox" role="switch" disabled></label>
</div>
```
::

## Segmented control

A few exclusive options as native radios, with a surface that slides between them where anchor positioning is supported. The [pattern](/patterns/segmented-control) explains it line by line.

::demo{title="Segmented control"}
```html
<fieldset class="segmented-control">
  <legend>View</legend>
  <label><input type="radio" name="view" value="list" checked> List</label>
  <label><input type="radio" name="view" value="board"> Board</label>
  <label><input type="radio" name="view" value="calendar"> Calendar</label>
</fieldset>
```
::

## Avatar

A person's picture or initials, in four sizes, and stacked with `.avatar-stack`.

::demo{title="Avatars"}
```html
<span class="avatar" data-size="sm" role="img" aria-label="Ada Lovelace">AL</span>
<span class="avatar" role="img" aria-label="Grace Hopper">GH</span>
<span class="avatar" data-size="lg" role="img" aria-label="Katherine Johnson">KJ</span>
<div class="avatar-stack">
  <span class="avatar" role="img" aria-label="Ada Lovelace">AL</span>
  <span class="avatar" role="img" aria-label="Grace Hopper">GH</span>
  <span class="avatar" role="img" aria-label="Alan Turing">AT</span>
  <span class="avatar" role="img" aria-label="3 more people">+3</span>
</div>
```
::

## Presence

Whether a person is available. Each status has its own shape as well as its color: a dot, a crescent, a dot with a bar and a ring. Name the status in text too. On an avatar the mark sits at the end corner with a ring cut from the page color.

::demo{title="Presence"}
```html
<p data-layout="cluster">
  <span class="presence" data-status="online" role="img" aria-label="Online"></span>
  <span class="presence" data-status="away" role="img" aria-label="Away"></span>
  <span class="presence" data-status="busy" role="img" aria-label="Busy"></span>
  <span class="presence" data-status="offline" role="img" aria-label="Offline"></span>
  <span class="avatar" role="img" aria-label="Ada Lovelace, online">AL<span class="presence" data-status="online"></span></span>
</p>
```
::

## Loading

A spinner for unknown waits, a progress ring for known progress, and skeletons that hold the shape of content while it loads. Spinners keep turning under reduced motion; skeletons stop pulsing.

::demo{title="Spinner, progress ring and skeleton" align="start"}
```html
<div data-layout="stack" style="--gap: var(--space-5)">
  <div data-layout="cluster">
    <progress class="spinner" aria-label="Loading"></progress>
    <progress class="progress-ring" value="64" max="100" aria-label="Upload"></progress>
    <progress class="progress-ring" value="0.9" data-tone="success" aria-label="Nearly done"></progress>
  </div>
  <section aria-busy="true" aria-label="Profile" data-layout="cluster" style="--align: flex-start">
    <span class="skeleton avatar" data-size="lg" aria-hidden="true"></span>
    <div data-layout="stack" style="--gap: var(--space-2); flex: 1">
      <p class="skeleton" aria-hidden="true" style="inline-size: 10rem"><span>Loading the name</span></p>
      <p class="skeleton" aria-hidden="true"><span>Loading a longer line of profile text</span></p>
    </div>
  </section>
</div>
```
::

## Divider

A labelled separator between groups, horizontal or vertical.

::demo{title="Dividers" align="start"}
```html
<div data-layout="stack" style="max-inline-size: 24rem">
  <button type="button">Continue with a passkey</button>
  <div class="divider" role="separator">or</div>
  <button type="button">Continue with email</button>
</div>
```
::

## Keyboard keys

Nested `<kbd>` elements for a combination.

::demo{title="Keys"}
```html
<p>Press <kbd><kbd>⌘</kbd><kbd>K</kbd></kbd> to search, <kbd>Esc</kbd> to close.</p>
```
::

## Empty state

What a view shows before it has content, with the one action that fills it.

::demo{title="Empty state" height="320"}
```html
<section class="empty-state" data-variant="outline" aria-labelledby="empty-title">
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 13h5l1.5 3h5L16 13h5M5 5h14l2 8v6H3v-6z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>
  <h3 id="empty-title">No projects yet</h3>
  <p>Projects you create show up here. Start from a template or an empty project.</p>
  <button type="button" data-variant="solid">Create project</button>
</section>
```
::

## Navbar

The bar across the top of a page or app. With `data-sticky` it sticks and blurs what scrolls under it; when a theme sets `--scroll-edge-size`, content fades out under it instead of meeting a border.

::demo{title="Navbar" align="start"}
```html
<header class="navbar">
  <a href="#home">Product</a>
  <nav aria-label="Main">
    <ul>
      <li><a href="#overview" aria-current="page">Overview</a></li>
      <li><a href="#docs">Docs</a></li>
      <li><a href="#pricing">Pricing</a></li>
    </ul>
  </nav>
  <button type="button" data-variant="solid" data-size="sm">Sign in</button>
</header>
```
::

## Steps

Where someone is in a sequence such as a checkout. The list numbers the markers; `data-state="complete"` swaps the number for a check and `aria-current="step"` marks the current one. The check is drawn, not announced, so say "done" in text. `data-orientation="vertical"` stacks the steps.

::demo{title="Checkout steps"}
```html
<ol class="steps" style="max-inline-size: 24rem">
  <li data-state="complete"><a href="#steps">Cart <span class="visually-hidden">(done)</span></a></li>
  <li aria-current="step">Shipping</li>
  <li>Payment</li>
</ol>
```
::

## Breadcrumbs and pagination

::demo{title="Breadcrumbs and pagination" align="start"}
```html
<div data-layout="stack" style="--gap: var(--space-5)">
  <nav class="breadcrumbs" aria-label="Breadcrumb">
    <ol>
      <li><a href="#home">Home</a></li>
      <li><a href="#components">Components</a></li>
      <li><a aria-current="page">Breadcrumbs</a></li>
    </ol>
  </nav>
  <nav class="pagination" aria-label="Pagination">
    <ul>
      <li><a aria-disabled="true" aria-label="Previous page">‹</a></li>
      <li><a href="#1" aria-current="page">1</a></li>
      <li><a href="#2">2</a></li>
      <li><a href="#3">3</a></li>
      <li><span>…</span></li>
      <li><a href="#12">12</a></li>
      <li><a href="#2" aria-label="Next page">›</a></li>
    </ul>
  </nav>
</div>
```
::

## List

Rows of related items: settings, destinations, people. A row is the `li` itself, or one link, button or label that fills it, so the whole row is the target. Parts mark the leading icon, the label with an optional supporting line, the trailing value and a chevron that mirrors in right-to-left. `data-variant="inset"` groups rows on a rounded surface. Separators start where the text starts.

::demo{title="An inset list"}
```html
<ul class="list" data-variant="inset" role="list" style="max-inline-size: 22rem">
  <li>
    <a href="#list" data-part="row">
      <span data-part="label">Network <small>Home</small></span>
      <span data-part="value">On</span>
    </a>
  </li>
  <li><span data-part="label">Version</span><span data-part="value">2.4</span></li>
  <li><label data-part="row"><span data-part="label">Sounds</span> <input type="checkbox" role="switch" checked></label></li>
</ul>
```
::

`role="list"` keeps the list semantics that Safari drops from lists without markers.

## Selection bar

The actions for what someone selected, floating at the bottom of the view while anything is selected. Toggle `hidden` as the selection changes and the bar fades and rises in. The count is an `<output>`, so screen readers hear it change. Keep each action reachable elsewhere too, such as a menu on the item, because the bar exists only during a selection.

::demo{title="A selection bar"}
```html
<div class="selection-bar" role="toolbar" aria-label="Selected messages">
  <output data-part="count">3 selected</output>
  <button type="button">Archive</button>
  <button type="button" data-part="clear" aria-label="Clear selection"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.5" fill="none"/></svg></button>
</div>
```
::

## Table

The classless table, with `data-variant="striped"` or `"grid"`, `data-size`, and `data-numeric` on cells that hold numbers. Wrap wide tables in `.table-scroll`, which keeps the header in view.

::demo{title="Table" align="start"}
```html
<table data-variant="striped">
  <caption>Invoices</caption>
  <thead>
    <tr><th scope="col">Customer</th><th scope="col">Status</th><th scope="col" data-numeric>Amount</th></tr>
  </thead>
  <tbody>
    <tr><th scope="row">Northwind</th><td><span class="badge" data-tone="success">Paid</span></td><td data-numeric>1,280.00</td></tr>
    <tr><th scope="row">Contoso</th><td><span class="badge" data-tone="warning">Due</span></td><td data-numeric>320.50</td></tr>
    <tr><th scope="row">Fabrikam</th><td><span class="badge" data-tone="danger">Overdue</span></td><td data-numeric>12,004.10</td></tr>
  </tbody>
</table>
```
::

## Override hooks

Every component reads its measurements through variables with an empty override hook. Set one on any ancestor, or on the element itself:

```css
:root {
  --button-radius-override: var(--radius-full);
  --card-padding-override: var(--space-6);
}
```

| Component | Hooks |
| --- | --- |
| Button | `--button-height`, `--button-padding`, `--button-radius` |
| Field | `--field-height`, `--field-padding`, `--field-radius` |
| Card | `--card-radius`, `--card-padding`, `--card-gap` |
| Callout | `--callout-radius`, `--callout-padding` |
| Badge | `--badge-height`, `--badge-radius` |
| Avatar | `--avatar-size`, `--avatar-ring` |
| Spinner | `--spinner-size`, `--spinner-duration` |
| Progress ring | `--progress-ring-size`, `--progress-ring-thickness` |
| Segmented control | `--segmented-height`, `--segmented-padding`, `--segmented-radius` |
| Switch | `--switch-width`, `--switch-height` |
| Navbar, pagination | `--navbar-height`, `--pagination-size` |
| Dialog, popover | `--dialog-radius`, `--dialog-padding`, `--popover-radius`, `--popover-padding` |

Add `-override` to the name to set it.
