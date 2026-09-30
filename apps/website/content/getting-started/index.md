---
title: Introduction
description: What webui.dev is, how its layers fit together, and where to start.
order: 1
---

webui.dev extends HTML and CSS where the platform stops, and adds nothing the platform already does. One package, `webui.dev`, holds four layers. Use one of them or all four.

::card-grid
:link-card{title="Design system" to="/design-system" icon="layers" description="A reset, a classless base that finishes native HTML, tokens, three themes, layouts and CSS-only components."}
:link-card{title="Elements" to="/elements" icon="package" description="Headless custom elements that add behavior, accessibility and gestures to the HTML you write."}
:link-card{title="Patterns" to="/patterns" icon="grid" description="Recipes that compose HTML, CSS and elements into real interfaces, copied into your project."}
:link-card{title="Starters" to="/boilerplate/starters" icon="book" description="The recommended HTML boilerplate, a content site and an installable app shell."}
::

## How it works

- **You write HTML.** A `<dialog>`, a `<select>`, a `<button>` with a command. The design system styles native elements without classes, and elements add behavior around markup you keep control of.
- **Elements are headless.** They ship state, keyboard support, ARIA and gestures, and no visual CSS. The default look is a separate stylesheet you can replace or eject.
- **The platform goes first.** Popover, dialog, invoker commands, anchor positioning, scroll snap and view transitions do the heavy lifting. Script fills the gaps, and each gap closes as browsers ship.
- **Support is explicit.** Every page lists the platform features it relies on, their Baseline status and what happens where they're missing. The [support policy](/guides/support-policy) explains the tiers.

## A page in one minute

Two tags load the design system and every element, straight from a CDN. The page below has no class names; the dialog opens with an invoker command and closes on Escape or a click outside.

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
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/webui.dev/dist/css/index.css">
  <script type="module" src="https://cdn.jsdelivr.net/npm/webui.dev/dist/cdn/autoloader.js"></script>
</head>
<body>
  <!-- the markup above -->
</body>
</html>
```

For a production head (icons, a color scheme that remembers the visitor's choice without a flash, security headers), start from the [boilerplate](/boilerplate).

## Where it's going

webui.dev is in preview, and APIs may change until 1.0. Every element is here to try, and marked experimental until its release is out:

- **0.1** ships the design system, the boilerplate and the starters.
- **0.2** adds the first seven elements: sheet, popover, tooltip, select, form field, carousel and scroll area.
- **0.3 and 0.4** add menus, toasts, combobox, tabs, scroll scenes, sortable lists and swipe actions.

The [Soon lab](/guides/soon-lab) holds experiments on APIs that only some browsers have.

## Next steps

::card-grid
:link-card{title="Install" to="/getting-started/installation" icon="package" description="CDN, npm or Vite, and how to pick single files."}
:link-card{title="Headless and styling" to="/guides/headless-and-styling" icon="layers" description="Cascade layers, states, parts and skins."}
:link-card{title="Tokens" to="/design-system/tokens" icon="palette" description="Colors, type, space and motion, drawn live."}
:link-card{title="The boilerplate" to="/boilerplate" icon="code" description="Every line of a modern index.html, explained."}
::
