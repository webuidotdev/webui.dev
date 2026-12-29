---
title: Types for React
summary: The tags and attributes of the library in JSX, checked and completed by your editor.
for: Tags and attributes in JSX
is: JSX
platform: @types/react 19
---

```tsx
import 'webui.dev/build/react'

<swipe-sheet id="trip" popover="auto" ondetentchange={(event) => setDetent(event.detail.detent)}>
  <button commandfor="trip" command="hide-popover">Done</button>
</swipe-sheet>
```

One import in one file is enough for the whole project. It has only types, so a browser downloads nothing.

| It knows | |
| --- | --- |
| The five tags | With their attributes and events: `selected` and `ontabchange` on `<swipe-tabs>` |
| New HTML | `command`, `commandfor`, `interestfor`, `focusgroup`, `toolname`, `tooldescription` |
| Forms | `async`, `optimistic`, `undo`, and `search`, `autosubmit` and `all` on an input |

An attribute with a hyphen, such as `drag-sort`, needs no type. The events in `addEventListener` have types without it: `reorder` gives you `detail.item`, `detail.from` and `detail.to`.

[In your project](/docs/use) shows React, Vue and Svelte.
