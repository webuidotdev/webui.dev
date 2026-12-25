---
title: In your project
summary: A page without a build, a bundler, React, Vue, Svelte, and pages made on a server.
for: Put it into your project
also: install, npm, React, Vue, Svelte, SSR, CDN
---

## A page without a build

```html
<script type="module" src="https://webui.dev"></script>
<link rel="stylesheet" href="https://webui.dev">

<body class="ui">
```

This is always the newest build, so it is for trying things out. A site of your own takes a version, which never changes. Every version on npm has such an address on a public CDN:

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/webui.dev@VERSION/dist/webui.min.js"></script>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/webui.dev@VERSION/dist/index.css">
```

## With a bundler

```js
import 'webui.dev' // or a part: 'webui.dev/swipe/sheet'
import 'webui.dev/index.css' // or a part: 'webui.dev/swipe/sheet.css'
```

A part brings what it needs, and the [polyfills](/build/polyfill) of this browser. The styles of a part expect `webui.dev/look/theme.css` and `webui.dev/look/base.css` beside them. Vite may print a warning about `::scroll-marker` or `:interest-source`: its CSS minifier doesn't know them yet and leaves them as they are.

## React

```tsx
import 'webui.dev'
import 'webui.dev/build/react' // types for JSX

<button commandfor="trip" command="show-popover">Trip details</button>
<swipe-sheet id="trip" popover="auto">
  <h2>Uno to Naoshima</h2>
</swipe-sheet>

<swipe-tabs selected={day} ontabchange={(event) => setDay(event.detail.index)}>…</swipe-tabs>
```

A tag takes its events as `on` and the name. On an ordinary element, such as `<ol drag-sort>`, listen with a `ref`:

```tsx
useEffect(() => {
  const stop = new AbortController()
  list.current.addEventListener('reorder', ({ detail }) => move(detail.from, detail.to), stop)
  return () => stop.abort()
}, [])
```

React writes `autosave` as `autoSave`.

## Vue

Tell the compiler that a tag with a hyphen belongs to the browser. The rest is ordinary Vue:

```js
vue({ template: { compilerOptions: { isCustomElement: (tag) => tag.includes('-') } } })
```

```html
<swipe-tabs :selected="day" @tabchange="day = $event.detail.index">…</swipe-tabs>
<ol drag-sort @reorder="move($event.detail)">…</ol>
```

## Svelte

Nothing to set up. Events are `ontabchange={…}` and `onreorder={…}`, on any element. Write `popover="auto"`, not `popover` alone.

## Pages made on a server

Importing the library on a server does nothing and breaks nothing. The HTML is yours, so it is complete before any script arrives: buttons, fields, cards and dialogs work at once, sheets and tabs when the script is there.

A framework that takes over ready HTML compares it first, and the library has added roles to it by then. Let the framework finish, then load the library:

```tsx
useEffect(() => void import('webui.dev'), [])
```

On such a page listen to `tabchange` with a `ref` too: React 19 gives a tag that came from the server its `on…` events only with the next render.
