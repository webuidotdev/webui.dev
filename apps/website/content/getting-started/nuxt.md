---
title: Nuxt module
description: One line in nuxt.config adds the design system, the exact custom element list, polyfills, the autoloader and template types.
order: 4
---

```ts [nuxt.config.ts]
export default defineNuxtConfig({
  modules: ['webui.dev/nuxt'],
})
```

That's the whole setup. The module:

- tells Vue's compiler the **exact** list of element tags (and new native tags such as `<search>` and `<selectedcontent>`), so kebab-case Vue components keep resolving as components;
- adds the design system CSS, and any theme stylesheets you pick;
- loads the polyfills on the client, and starts the autoloader **after hydration**, so elements never change server-rendered markup while Vue is still claiming it;
- generates `GlobalComponents` declarations from the Custom Elements Manifest, so templates autocomplete and type-check element attributes, properties and events.

This site runs on the same module.

## Options

Options go under the `elements` key:

```ts [nuxt.config.ts]
export default defineNuxtConfig({
  modules: ['webui.dev/nuxt'],
  elements: {
    themes: ['default', 'glass', 'mono'],
    hotkeys: true,
  },
})
```

::props-table{name="Option"}
---
rows:
  - name: css
    type: boolean | string | string[]
    default: "true"
    description: The design system stylesheet. false leaves styling to you (headless elements); a specifier or a list adds exactly those files, such as webui.dev/css/reset.css.
  - name: themes
    type: ("default" | "glass" | "mono")[]
    default: "[]"
    description: Theme stylesheets added after the CSS. One theme styles the whole page; with several, data-theme picks one, and default loads last so a page without data-theme gets it.
  - name: autoloader
    type: boolean
    default: "true"
    description: Defines elements lazily as their tags appear, starting after hydration.
  - name: polyfills
    type: boolean
    default: "true"
    description: Loads invoker commands, interest invokers, dialog closedby and CloseWatcher, only where the browser lacks them.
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

The chosen themes are also available at runtime, as `useRuntimeConfig().public.elements.themes`, for a theme switcher.

## A color scheme without a flash

The boilerplate's inline script applies a stored light or dark choice before the first paint. In Nuxt, render it and the tags it rewrites on the server only, so hydration never resets them:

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

Unhead orders the head the way the [boilerplate](/boilerplate) does: charset, viewport, the color-scheme meta (its priority puts it right after the viewport), the title, then the inline script, before any stylesheet. The Nuxt [starters](/boilerplate/starters) include this plugin, the full head and security headers.

## Server-side rendering

Elements render only a slot around your content, so the server's HTML is the page people see and assistive technology reads before the script loads. Skins style undefined elements with `:not(:defined)` rules that approximate the final layout, so nothing jumps when they upgrade.
