---
title: Page transitions
description: Navigations that slide forward into a page and back out of it while the header stays, between documents and inside one.
---

Open a message and the content slides in from the end while the header stays put; go back and it slides the other way. The direction comes from the Navigation API: a traversal to an earlier page, or a link up a level, is back.

::demo{pattern="page-transitions" height="420"}
::

## Built from

- Cross-document view transitions: `@view-transition { navigation: auto }`, which the design system's base already declares under `prefers-reduced-motion: no-preference`.
- The `pageswap` and `pagereveal` events, which add the types `page` and `forward` or `back` to the transition, read from `navigation.activation`.
- The [Navigation API](https://developer.mozilla.org/docs/Web/API/Navigation_API) inside one document: the `navigate` event, `intercept()` and `document.startViewTransition()` with the same types.
- Two named snapshots: `page-header`, which stays, and `page-content`, which slides inside its own box.

## The code

The HTML, CSS and JavaScript are in the demo above. Add them to your project with the CLI:

```sh
npx webui.dev add page-transitions
```

Load the script in `<head>`, so the `pagereveal` listener is registered before the first paint, and put the two names on your own header and `<main>`:

```html
<script type="module" src="/ui/page-transitions/page-transitions.js" blocking="render"></script>
```

```css
.site-header { view-transition-name: page-header; }
main { view-transition-name: page-content; }
```

### Between documents

As a page leaves, `pageswap` tells the transition where it is going; as the next page arrives, `pagereveal` does the same from its side. The script compares history entries for traversals and URL depth for links (`/inbox/42` is deeper than `/inbox`), and skips the transition for reloads:

```js
addEventListener('pagereveal', (event) => {
  const { viewTransition } = event
  const activation = navigation.activation
  if (!viewTransition) return
  viewTransition.types.add('page')
  viewTransition.types.add(directionOf(activation.navigationType, activation.from, activation.entry))
})
```

### Inside one document

The demo's views are sections named by their `id`, and links to them are ordinary fragment links. The script intercepts those navigations and shows the view in a transition; data-depth on the sections decides forward or back. Where the Navigation API is missing, or won't intercept the URL, it follows `hashchange` instead. A router for real paths works the same way: intercept the navigation and render inside the transition.

In Nuxt, run the same idea from the router: start `document.startViewTransition()` in a `router.beforeResolve` hook and add the types from the navigation's direction.

## Variants

- **A push, as on iOS.** Slide the new content in from 100% and move the old one a third of the way out, on the default spring (the [navigation stack](/patterns/navigation-stack) does this for views inside a page).
- **Per page.** A page can always use one type: `@view-transition { navigation: auto; types: back; }`.
- **No header.** Remove `page-header` and the whole page slides.

## Accessibility

- After a navigation inside the document, focus moves to the new view's heading (`tabindex="-1"`), so keyboard and screen reader users start at the top of the new content. Between documents the browser handles focus as for any page load.
- Without the script the views read as one page with in-page links: nothing is hidden from anyone.
- The page stays usable while it moves: the transition's layer lets presses through.

## Motion

- The old content leaves in 150 ms and the new content arrives in 250 ms, both on `--ease-out`, moving 1.5rem toward the start going forward and toward the end going back (mirrored in right-to-left pages). Only opacity and translate change.
- The header and the rest of the page crossfade in place in 150 ms.
- Reloads don't transition. Under reduced motion pages change at once: the base declares `@view-transition` only under `no-preference`, and the script skips the in-document transition.

## Platform

::tiers{pattern="page-transitions"}
::

Cross-document transitions are Chromium and Safari only; Firefox loads the next page as usual. Inside one document every engine with view transitions slides.

## Learned from

The direction from the Navigation API follows the Chrome team's view transition guides and Bramus Van Damme's demos; the header that stays comes from native app navigation.
