---
title: Svelte and SvelteKit
description: Svelte 5 sets properties on custom elements and listens with on… attributes.
order: 4
---

```svelte [Share.svelte]
<script>
  let detent = $state('medium')
</script>

<sheet-view detents="medium large" {detent} ondetentchange={(event) => (detent = event.detail.detent)}>
  <article>…</article>
</sheet-view>
```

For types, add `/// <reference types="webui.dev/svelte" />` to `src/app.d.ts`. It covers attributes, properties and events, both `on…` attributes and `on:` directives.

## Svelte with Vite

```js [src/main.js]
import 'webui.dev/css'
import 'webui.dev/polyfills'
import 'webui.dev/autoloader'
```

## SvelteKit

Load the CSS in the root layout and the elements on mount, so they run only in the browser:

```svelte [src/routes/+layout.svelte]
<script>
  import 'webui.dev/css'
  import { onMount } from 'svelte'

  let { children } = $props()

  onMount(() => {
    import('webui.dev/polyfills')
    import('webui.dev/autoloader')
  })
</script>

{@render children()}
```
