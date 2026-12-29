---
title: Types for React
summary: The tags and attributes of the library in JSX, checked and completed by your editor.
for: Tags and attributes in JSX
is: JSX
platform: @types/react 19
---

```tsx
import 'webui.dev/build/react'

<zoom-view max={8} onzoomchange={(event) => setZoom(event.detail.zoom)}>
  <img src="/map.webp" alt="The islands" />
</zoom-view>
<ol className="card" sortable="">…</ol>
```

One import in one file is enough for the whole project. It has only types, so a browser downloads nothing.

| It knows | |
| --- | --- |
| The three tags | With their attributes and events: `max` and `onzoomchange` on `<zoom-view>` |
| New HTML | `command`, `commandfor`, `interestfor`, `focusgroup`, `toolname`, `tooldescription` |
| Our words | `sortable`, `selectable`, `confirm`, `async`, `optimistic`, `undo`, and `search`, `autosubmit` and `all` on an input |

`sortable` alone is an error in the editor, because React would leave it out of the page: write `sortable=""`, or `data-sortable`. The events in `addEventListener` have types without it: `reorder` gives you `detail.item`, `detail.from` and `detail.to`.

[In your project](/docs/use) shows React, Vue and Svelte.
