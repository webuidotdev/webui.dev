---
title: Copy button
description: Copies the text of another element, or a value, from its button, falls back to selecting the text, and announces the result.
tag: copy-button
category: Feedback
wave: W1
status: experimental
apg: https://www.w3.org/WAI/ARIA/apg/patterns/button/
---

`<copy-button>` wraps your button. A press copies the text of the element named by `for`, or the literal `value`, through the Clipboard API, inside the press that asked for it. Where the API is missing or refused, it copies a selection of the text in place; when even that fails, it leaves the text selected so people can copy it by hand. The outcome is announced, shown for a moment as `:state(copied)` or `:state(failed)`, and written into an optional status bubble.

::demo{title="Install command" height="200"}
```html
<div data-layout="cluster">
  <pre><code id="install-command">npx webui.dev init</code></pre>
  <copy-button for="install-command">
    <button type="button" aria-label="Copy the install command">
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><rect x="5" y="5" width="8" height="8" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M3 10V4a1 1 0 0 1 1-1h6" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>
    </button>
    <span data-part="status"></span>
  </copy-button>
</div>
```
::

## Anatomy

::anatomy{tag="copy-button"}
```html
<copy-button for="install-command">            <!-- or value="text to copy" -->
  <button type="button" aria-label="Copy the install command">…</button>  <!-- the press that copies -->
  <span data-part="status"></span>             <!-- optional: the visible result -->
</copy-button>
```
::

- **Name the button for what it copies.** Several icon buttons that are all called "Copy" can't be told apart by a screen reader. An unnamed button gets "Copy" in the page's language, with a warning in development.
- **The status bubble is for eyes.** The element hides it from assistive technology and announces the result instead, so it is never read twice.
- **The button stays enabled.** Copying again is harmless, and disabling it during the feedback would drop keyboard focus.

## API

::api{tag="copy-button"}
::

## Styling

| State | When |
| --- | --- |
| `:state(copied)` | the last copy reached the clipboard, for `feedback` milliseconds |
| `:state(failed)` | the last copy failed; the text may be left selected |
| `:state(unsupported)` | neither the Clipboard API nor the selection fallback exists |

The default skin shows the bubble above the button, fading and rising 2px (only fading under reduced motion), and colors the button with the success or danger text color while the result shows. `--copy-button-bubble-radius-override` changes the bubble's corners.
