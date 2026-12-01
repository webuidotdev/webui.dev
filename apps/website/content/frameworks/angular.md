---
title: Angular
description: Allow custom elements in the components that use them, then bind as usual.
order: 5
---

```ts [src/main.ts]
import 'webui.dev/css'
import 'webui.dev/polyfills'
import 'webui.dev/autoloader'
```

Add `CUSTOM_ELEMENTS_SCHEMA` to each component that renders elements. Property and event bindings work as they do on built-in elements:

```ts [share.component.ts]
import { Component, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core'

@Component({
  selector: 'app-share',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `
    <sheet-view detents="medium large" [detent]="detent" (detentchange)="detent = $event.detail.detent">
      <article>…</article>
    </sheet-view>
  `,
})
export class ShareComponent {
  detent = 'medium'
}
```

With server-side rendering, import the polyfills and the autoloader inside `afterNextRender()` instead of `main.ts`, so they run only in the browser.
