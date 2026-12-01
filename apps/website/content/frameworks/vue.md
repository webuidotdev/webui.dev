---
title: Vue and Nuxt
description: In Vue, mark the package's tags as custom elements. In Nuxt, add the module.
order: 2
---

## Nuxt

```ts [nuxt.config.ts]
export default defineNuxtConfig({
  modules: ['webui.dev/nuxt'], // [!code ++]
})
```

That's the whole setup. The module:

- compiles **exactly** the package's tags (and new native tags such as `<search>` and `<selectedcontent>`) as custom elements, so kebab-case Vue components still resolve;
- adds the design system CSS;
- loads the polyfills on the client and starts the autoloader **after hydration**, so elements never touch markup Vue is still claiming;
- generates `GlobalComponents` declarations from the Custom Elements Manifest, so templates autocomplete and type-check attributes, properties and events.

This site runs on the same module.

### Options

Options go under the `elements` key.

::props-table{name="Option"}
---
rows:
  - name: css
    type: boolean | string | string[]
    default: "true"
    description: The design system. false leaves styling to you; a specifier or a list adds exactly those files, such as webui.dev/css/reset.css.
  - name: autoloader
    type: boolean
    default: "true"
    description: Defines elements as their tags appear, starting after hydration.
  - name: polyfills
    type: boolean
    default: "true"
    description: Loads invoker commands, interest invokers, dialog closedby and CloseWatcher where the browser lacks them.
  - name: hotkeys
    type: boolean
    default: "false"
    description: Activates any element with aria-keyshortcuts when its shortcut is pressed.
  - name: tools
    type: boolean
    default: "false"
    description: Offers any control with data-tool-name and data-tool-description to AI agents as a tool, in browsers that have document.modelContext.
  - name: tags
    type: string[]
    default: "[]"
    description: More tags to compile as custom elements, such as elements you defined under another name.
  - name: types
    type: boolean
    default: "true"
    description: Generates GlobalComponents declarations for template type-checking.
---
::

### A color scheme without a flash

Render the boilerplate's inline script on the server only, so hydration never resets what it set:

```ts [app/plugins/color-scheme.server.ts]
const script = `(() => {
  document.documentElement.classList.replace('no-js', 'js')
  let scheme
  try { scheme = localStorage.getItem('color-scheme') } catch {}
  const meta = document.querySelector('meta[name="color-scheme"]')
  if (meta && (scheme === 'light' || scheme === 'dark')) meta.content = scheme
})()`

export default defineNuxtPlugin(() => {
  useHead({
    htmlAttrs: { class: 'no-js' },
    meta: [{ name: 'color-scheme', content: 'light dark', tagPriority: -14 }],
    script: [{ innerHTML: script, tagPriority: 'critical' }],
  })
})
```

Unhead orders the head the way the [boilerplate](/boilerplate) does. The Nuxt [starters](/boilerplate/starters) include this plugin, the full head and security headers.

## Vue with Vite

Tell the compiler which tags are custom elements. Use the list the package ships, never "every tag with a dash":

```js [vite.config.js]
import vue from '@vitejs/plugin-vue'
import tags from 'webui.dev/tags.json' with { type: 'json' }

export default {
  plugins: [vue({ template: { compilerOptions: { isCustomElement: (tag) => tags.includes(tag) } } })],
}
```

```js [src/main.js]
import 'webui.dev/css'
import 'webui.dev/polyfills'
import 'webui.dev/autoloader'
```

Bindings become properties, even before the element is defined:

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

For template types, add `/// <reference types="webui.dev/vue" />` to a declaration file.
