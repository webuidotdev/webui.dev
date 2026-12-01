---
title: Solid
description: "Use `prop:` and `on:` to reach properties and events exactly; types come through JSX."
order: 6
---

```js [src/index.jsx]
import 'webui.dev/css'
import 'webui.dev/polyfills'
import 'webui.dev/autoloader'
```

`prop:` sets a property and `on:` listens to an event by its exact name:

```jsx [Share.jsx]
import { createSignal } from 'solid-js'

export function Share() {
  const [detent, setDetent] = createSignal('medium')
  return (
    <sheet-view detents="medium large" prop:detent={detent()} on:detentchange={(event) => setDetent(event.detail.detent)}>
      <article>…</article>
    </sheet-view>
  )
}
```

For types, add `/// <reference types="webui.dev/jsx" />` to a declaration file. In SolidStart, import the polyfills and the autoloader inside `onMount`.
