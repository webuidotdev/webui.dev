---
title: Accessibility
summary: What a person can change in their system and what follows it by itself, and the few things only you can write.
for: Make it work for everyone
also: a11y, wcag, screen reader, contrast, reduced motion, text size
---

## What a person asks for

| They have or want | What they get |
| --- | --- |
| Only a keyboard | Every swipe, hold, drag and pinch has a key and a button, a ring shows the focus, and [hotkeys](/press/keys) work in any alphabet |
| A screen reader | Roles, names and states are set. A toast, a copied text and the new place of a dragged row are spoken |
| Larger text | Every size is in `rem`. Text twice as large still fits a phone |
| Less motion | Nothing slides or springs, and a page that scrolls is there at once |
| More contrast | Quiet text becomes plain text, and lines become strong |
| Less transparency | The bar over the page is solid |
| Their own colors | What is chosen, filled or in focus takes them |
| A bigger target | 44 px on a touch screen, also when the button looks smaller |
| Right to left | Sides, swipes and arrows mirror, keys keep their order |

These are settings of the system or the browser, so there is nothing to turn on. How each is tested is in [quality](/docs/quality).

Each of the thirty [patterns of the W3C](https://www.w3.org/WAI/ARIA/apg/patterns/) has a part here that keeps its keys, roles and names, from an accordion to a [tree](/press/tree).

## A page to start from

```html
<html lang="en">
<head>
  <title>Ferry to Naoshima</title>
  <meta name="viewport" content="width=device-width">
  <meta name="text-scale" content="scale">
</head>
<body class="ui">
  <a class="skip" href="#content">To the content</a>
  <nav class="bar sticky" aria-label="Main">…</nav>
  <main id="content" tabindex="-1">
    <h1>Ferry to Naoshima</h1>
  </main>
</body>
```

`lang` chooses the voice and the hyphens. `text-scale` takes the text size from the settings of the phone, in Chrome and Edge so far. `skip` is for the [first Tab](/look/nav).

## What only you can write

| Write | Why |
| --- | --- |
| `aria-label` on a button with only an icon | The icon has no name. A [hint](/point/hint) gives it one too |
| `<label>` around or beside every field | A placeholder goes away with the first letter |
| `alt` on a picture, empty when it only decorates | |
| A heading in a dialog and a drawer | It becomes their name. With `role="alertdialog"` the first paragraph is read, too |
| `aria-label` on each `<nav>`, tab list and reel | There can be several on a page |
| `class="visually-hidden"` | Words that only a screen reader needs |

## Say what has changed

When something happens far from the focus, such as a price that is new, say it in one line of the browser's own:

```js
document.ariaNotify('Now ¥600')
```

[Toasts](/swipe/toast) do it by themselves.
