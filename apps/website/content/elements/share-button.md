---
title: Share button
description: Opens the system share sheet from its button, falls back to copying the link, and announces the result.
tag: share-button
category: Feedback
wave: W1
status: experimental
apg: https://www.w3.org/WAI/ARIA/apg/patterns/button/
---

`<share-button>` wraps your button. A press opens the system share sheet with the page, or with the `url`, `text` and `share-title` you give it. Where there is no share sheet (most desktop browsers), the same press copies the link and says "Link copied", and the host matches `:state(unsupported)` so the button can read "Copy link" there. Closing the sheet counts as canceled and shows nothing.

::demo{title="Share a page" height="200"}
```html
<share-button share-title="Release notes" text="What changed this week">
  <button type="button">Share</button>
  <span data-part="status"></span>
</share-button>
```
::

## Anatomy

::anatomy{tag="share-button"}
```html
<share-button url="/notes" share-title="Release notes">   <!-- defaults: this page, its title -->
  <button type="button">Share</button>                   <!-- the press that shares -->
  <span data-part="status"></span>                       <!-- optional: "Link copied" -->
</share-button>
```
::

- **`share-title`, not `title`.** `title` stays the tooltip of the element.
- **Relative URLs** resolve against the page, so `url="/notes"` shares a full link.
- **The status bubble is for eyes.** The element hides it from assistive technology and announces the result instead.

## API

::api{tag="share-button"}
::

## Styling

| State | When |
| --- | --- |
| `:state(unsupported)` | there is no share sheet: a press copies the link |
| `:state(copied)` | the link was copied, for `feedback` milliseconds |
| `:state(failed)` | neither sharing nor copying worked |

```css
/* Say what the button does where it copies instead. */
share-button:state(unsupported) .share-label { display: none; }
share-button:not(:state(unsupported)) .copy-label { display: none; }
```
