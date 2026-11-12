---
title: Introduction
description: Headless elements and a CSS design system on the modern web platform. You write HTML; the platform and a little script do the rest.
order: 1
---

webui.dev is one package in four parts. Each works alone.

::card-grid
:link-card{title="Design system" to="/design-system" icon="layers" description="A stylesheet that finishes native HTML without classes: tokens, depth, layouts and components."}
:link-card{title="Elements" to="/elements" icon="package" description="Headless custom elements that add behavior, keyboard support and gestures to your markup."}
:link-card{title="Patterns" to="/patterns" icon="grid" description="Recipes that combine HTML, CSS and elements, copied into your project."}
:link-card{title="Starters" to="/boilerplate/starters" icon="book" description="The HTML boilerplate, a content site and an installable app."}
::

## How it works

- **You write HTML.** A `<dialog>`, a `<select>`, a `<button>` with a command. The design system styles them as they are.
- **Elements are headless.** They bring state, keyboard support, ARIA and gestures, and no visual CSS. Their look is a separate stylesheet you can replace.
- **The platform goes first.** Popover, dialog, invoker commands, anchor positioning and view transitions do the work. Script fills only the gaps.
- **Support is explicit.** Every page lists the platform features it uses, their Baseline status and the fallback. See the [support policy](/guides/support-policy).

## A page in one minute

Two tags load everything from a CDN. The page below has no class names; the dialog opens with an invoker command and closes on Escape or a click outside.

::demo{title="A first page" height="420" align="start"}
```html
<main data-layout="center" style="--max: 32rem">
  <div data-layout="stack">
    <h1>Hello</h1>
    <p>Native HTML, finished by the design system. Headings, text, forms and dialogs all have a considered default.</p>
    <label>Email <input type="email" autocomplete="email" placeholder="name@example.com"></label>
    <p><button type="button" commandfor="about" command="show-modal" data-variant="solid">About this page</button></p>
  </div>

  <dialog id="about" closedby="any" aria-labelledby="about-title">
    <form method="dialog" data-layout="stack">
      <h2 id="about-title">Plain HTML</h2>
      <p>This dialog opens with <code>command="show-modal"</code>. Nothing here needs JavaScript.</p>
      <button value="close" autofocus>Close</button>
    </form>
  </dialog>
</main>
```
::

The whole document:

```html [index.html]
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light dark">
  <title>Hello</title>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/webui.dev@0/dist/css/index.css">
  <script type="module" src="https://cdn.jsdelivr.net/npm/webui.dev@0/dist/cdn/autoloader.js"></script>
</head>
<body>
  <!-- the markup above -->
</body>
</html>
```

For a production head (icons, a color scheme that remembers the visitor's choice without a flash, security headers), start from the [boilerplate](/boilerplate).

## Status

webui.dev is in preview: APIs may change until 1.0. Each element page says whether it is stable or experimental, and the [roadmap](/roadmap) lists what comes next.

## Next steps

::card-grid
:link-card{title="Install" to="/getting-started/installation" icon="package" description="A CDN, npm or Vite, the whole system or single files."}
:link-card{title="The method" to="/method" icon="book" description="How to choose the right piece for each part of an interface."}
:link-card{title="Inputs" to="/guides/inputs" icon="code" description="The right control, keyboard and autofill for every kind of data."}
:link-card{title="Frameworks" to="/frameworks" icon="layers" description="Vue and Nuxt, React and Next.js, Svelte, Angular, Solid, Astro."}
::
