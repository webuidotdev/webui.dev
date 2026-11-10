---
title: Frameworks
description: Elements are native custom elements, so React, Vue, Svelte, Angular and server-rendered pages use them without wrappers.
order: 3
---

Elements behave like built-in HTML elements. Their properties are defined on the class before any instance exists, their events are lowercase and bubble, and they keep your content in the light DOM. Frameworks don't need wrappers: set properties or attributes, listen to events, and render children as usual.

Load the elements once, in the entry of your app:

```js
import 'webui.dev/css'
import 'webui.dev/polyfills'
import 'webui.dev/autoloader'
```

## React 19

React 19 sets properties on custom elements and attaches lowercase `on…` props as event listeners.

```jsx [Share.jsx]
export function Share({ onDetent }) {
  return (
    <dialog id="share" closedby="any" aria-labelledby="share-title">
      <sheet-view detents="medium large" ondetentchange={(event) => onDetent(event.detail.detent)}>
        <article>
          <h2 id="share-title">Share</h2>
        </article>
      </sheet-view>
    </dialog>
  )
}
```

- Open the dialog with a native invoker, `<button commandfor="share" command="show-modal">`, or with `dialogRef.current.showModal()`.
- Properties set before the element is defined are kept and applied when it upgrades.
- For types, add `/// <reference types="webui.dev/jsx" />` to a declaration file. It types every element's attributes, properties and events, for React, Preact and Solid alike.

## Vue

Tell the compiler which tags are custom elements. Use the exact list the package ships, so kebab-case Vue components keep working:

```js [vite.config.js]
import vue from '@vitejs/plugin-vue'
import tags from 'webui.dev/tags.json' with { type: 'json' }

export default {
  plugins: [
    vue({ template: { compilerOptions: { isCustomElement: (tag) => tags.includes(tag) } } }),
  ],
}
```

```vue [Share.vue]
<script setup>
import { ref } from 'vue'

const detent = ref('medium')
</script>

<template>
  <sheet-view detents="medium large" :detent="detent" @detentchange="detent = $event.detail.detent">
    <article>…</article>
  </sheet-view>
</template>
```

Vue sets a binding as a property when the element has one, which every element prop does, even before the element is defined. For template types, add `/// <reference types="webui.dev/vue" />`. In Nuxt, the [module](/getting-started/nuxt) does all of this for you.

## Svelte 5

Svelte 5 sets properties on custom elements when they exist, and `on…` attributes listen to events of the same name.

For types, add `/// <reference types="webui.dev/svelte" />` to `src/app.d.ts`: it types every element's attributes, properties and events, both `on…` attributes and `on:` directives.

```svelte [Share.svelte]
<script>
  let detent = $state('medium')
</script>

<sheet-view detents="medium large" detent={detent} ondetentchange={(event) => (detent = event.detail.detent)}>
  <article>…</article>
</sheet-view>
```

## Angular

Allow custom elements in the components that use them, then bind properties and events with the usual syntax:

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

## Server-rendered pages

Any server that outputs HTML works: templates in Rails, Laravel, Django, Phoenix, Go or a static site generator. Add the two tags from [Installation](/getting-started/installation) to your layout and write the markup. Elements render only a slot around your content, so the server's HTML is what people see and what assistive technology reads, before and after the script loads.

Pages that swap HTML after load, restore cached snapshots or morph their markup keep working: elements rebuild their state whenever they reconnect. [Server-rendered pages and partial updates](/guides/server-rendered-pages) covers the details.

## What elements change in your markup

To stay safe inside frameworks that own the DOM, elements write only a few things on your nodes: ARIA states, `id`, `tabindex`, `hidden`, and an `anchor-name` on an invoker where implicit anchors aren't available. They never write `class` or `style`, and they never move your nodes, apart from a few documented cases such as a sortable list in its DOM mode.
