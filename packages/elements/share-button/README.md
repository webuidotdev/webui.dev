# share-button

Opens the system share sheet from its button with the page, or the `url`, `text` and `share-title` you give it. Where the platform has no share sheet (most desktop browsers), the press copies the link instead and says so; the host then matches `:state(unsupported)`, so the button can read "Copy link" there.

```html
<share-button share-title="Release notes">
  <button type="button">Share</button>
  <span data-part="status"></span>
</share-button>
```

- `url` (resolved against the page; the page's URL by default), `text`, `share-title` (the document title by default; `title` stays the tooltip).
- `feedback`: how long "Link copied" or a failure shows, 2000 ms by default.
- `shareresult` event: `{ outcome: 'shared' | 'copied' | 'canceled' | 'failed', url }`. Closing the share sheet is `canceled` and shows nothing.
- `--share` command: `<button commandfor="…" command="--share">` shares from anywhere.
- An icon-only button without a name gets "Share" in the page's language.

Platform: Web Share (Safari, Chrome on Android, Windows and ChromeOS), Async Clipboard as the fallback.
