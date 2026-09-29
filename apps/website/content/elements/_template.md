---
# Copy to content/elements/<tag>.md. Files starting with "_" are not published.
# Front-matter per docs/contracts/element-api.md §10.
title: Sheet view
description: Turns a native dialog or popover into a draggable sheet with detents.
tag: sheet-view
category: Overlays # Overlays, Forms, Scroll, Navigation, Feedback, Collections, Gestures or Lab
wave: W1
status: experimental # experimental or stable
apg: https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/
---

<!-- 1. Overview: one paragraph, then the primary live demo. -->

One paragraph: what the element does and which native element it enhances.

::demo{title="Share sheet" device="phone"}
```html
<button commandfor="share" command="show-modal">Share</button>
<dialog id="share" closedby="any" aria-labelledby="share-title">
  <sheet-view detents="medium large">
    <article class="sheet">
      <h2 id="share-title">Share</h2>
    </article>
  </sheet-view>
</dialog>
```
::

## Anatomy

<!-- 2. Annotated HTML. Parts come from the schema's `anatomy` when tag is set. -->

::anatomy{tag="sheet-view"}
```html
<dialog>            <!-- native modality, commands and focus -->
  <sheet-view>      <!-- gestures and detents -->
    <article>       <!-- your panel: any markup, any CSS -->
```
::

## Examples

<!-- 3. Three to six demos: variants, adaptive behavior, form usage, framework usage. -->

### Detents

::demo{title="Detents" device="phone"}
```html
…
```
::

## API

<!-- 4. Generated from the Custom Elements Manifest. -->

::api{tag="sheet-view"}
::

## Styling

<!-- 5. States, parts, timelines, CSS variables and skin tokens, with examples. -->

## Accessibility

<!-- 6. Keyboard map, screen reader notes and the APG pattern. -->

::keyboard-map
---
keys:
  - keys: [Escape]
    action: Closes the sheet and returns focus to the button that opened it.
---
::

## Platform

<!-- 7. Tiers of the platform features in the schema's `platform` list. -->

::tiers{tag="sheet-view"}
::

## Patterns

<!-- 8. Patterns that use the element. -->

::pattern-grid{category="overlays"}
::
