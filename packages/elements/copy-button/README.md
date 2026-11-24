# copy-button

Copies the text of another element, or a literal value, from its button. The Clipboard API runs inside the press; where it is missing or refused, the element copies a selection of the text in place, and when even that fails it leaves the text selected so people can copy it by hand. The result is announced, shown for a moment through `:state(copied)` or `:state(failed)`, and written into an optional status bubble.

```html
<copy-button for="install">
  <button type="button" aria-label="Copy the install command">…icon…</button>
  <span data-part="status"></span>
</copy-button>
<pre><code id="install">npx webui.dev init</code></pre>
```

- `for`: the id of the element to copy (a field copies its value); `value`: literal text, wins over `for`.
- `feedback`: how long the result shows, 2000 ms by default.
- `copyresult` event: `{ text, outcome: 'copied' | 'selected' | 'failed' }`.
- `--copy` command: `<button commandfor="…" command="--copy">` copies from anywhere.
- An icon-only button without a name gets one in the page's language ("Copy"), with a warning: name it for what it copies.
- The button stays enabled during feedback: copying again is harmless, and disabling would drop focus.

Pattern: [APG button](https://www.w3.org/WAI/ARIA/apg/patterns/button/). Platform: Async Clipboard (widely available), `document.execCommand('copy')` as the fallback.
