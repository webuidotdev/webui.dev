---
title: HTML boilerplate
description: A modern index.html, line by line. What each tag does, how widely browsers support it, and where the practice comes from.
navTitle: The boilerplate
order: 1
---

This is the `index.html` of the blank starter: every tag a new page should have in its head, in the order that loads fastest, and nothing it doesn't need. It's checked against browsers and current recommendations before every release, because head practices change.

```sh
npx webui.dev new my-site --template blank
```

## The file

```html [index.html]
<!doctype html>
<html lang="en" dir="ltr" class="no-js">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="color-scheme" content="light dark">
  <meta name="text-scale" content="scale">
  <title>Example</title>
  <script>
    (() => {
      document.documentElement.classList.replace('no-js', 'js')
      let scheme
      try {
        scheme = localStorage.getItem('color-scheme')
      } catch {}
      const colorScheme = document.querySelector('meta[name="color-scheme"]')
      if (!colorScheme || (scheme !== 'light' && scheme !== 'dark')) return
      colorScheme.content = scheme
      document.addEventListener('DOMContentLoaded', () => {
        for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
          meta.dataset.media ??= meta.media
          meta.media = meta.dataset.media.includes(scheme) ? 'all' : 'not all'
        }
      })
    })()
  </script>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/webui.dev@0/dist/css/index.css">
  <link rel="stylesheet" href="/styles.css">
  <link rel="modulepreload" href="https://cdn.jsdelivr.net/npm/webui.dev@0/dist/cdn/autoloader.js">
  <script type="module" src="https://cdn.jsdelivr.net/npm/webui.dev@0/dist/cdn/autoloader.js"></script>
  <script type="speculationrules">
    {
      "prerender": [{
        "where": { "and": [{ "href_matches": "/*" }, { "not": { "selector_matches": "[rel~=nofollow], [data-no-prerender]" } }] },
        "eagerness": "moderate"
      }]
    }
  </script>
  <meta name="description" content="A page on the recommended HTML boilerplate.">
  <link rel="canonical" href="https://example.com/">
  <link rel="icon" href="/favicon.ico" sizes="32x32">
  <link rel="icon" href="/icon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
  <link rel="manifest" href="/manifest.webmanifest">
  <meta name="theme-color" content="#fcfdfe" media="(prefers-color-scheme: light)">
  <meta name="theme-color" content="#0d0e12" media="(prefers-color-scheme: dark)">
  <meta property="og:type" content="website">
  <meta property="og:url" content="https://example.com/">
  <meta property="og:title" content="Example">
  <meta property="og:description" content="A page on the recommended HTML boilerplate.">
  <meta property="og:image" content="https://example.com/og-image.png">
  <meta property="og:image:alt" content="The Example icon">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="stylesheet" href="/print.css" media="print">
</head>
<body>
  <main id="main">…</main>
</body>
</html>
```

## Line by line

The order follows [capo.js](https://rviscomi.github.io/capo.js/): what the browser needs to start rendering comes first, metadata last. Two lines move up on purpose, the color scheme and the text scale, because they change the first paint.

::annotated{tier="widely" source="HTML Living Standard" href="https://html.spec.whatwg.org/multipage/syntax.html#the-doctype"}
#code
```html
<!doctype html>
```
#default
Puts the page in standards mode. Without it, browsers fall back to quirks mode and lay out boxes the way they did in the nineties.
::

::annotated{tier="widely" source="HTML5 Boilerplate" href="https://html5boilerplate.com/"}
#code
```html
<html lang="en" dir="ltr" class="no-js">
```
#default
`lang` picks the screen reader's voice, the hyphenation rules and the translation offer. `dir` makes logical properties flip for right-to-left languages. `no-js` becomes `js` as soon as the inline script runs, so CSS can tell the difference.
::

::annotated{tier="widely" source="HTML Living Standard" href="https://html.spec.whatwg.org/multipage/semantics.html#charset"}
#code
```html
<meta charset="utf-8">
```
#default
First, so the browser decodes the document right from the start. It has to be within the first 1024 bytes.
::

::annotated{tier="widely" feature="safe-area-inset" source="MDN" href="https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/meta/name/viewport"}
#code
```html
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
```
#default
Lays the page out at the device's width. `viewport-fit=cover` lets the page draw under the notch and the home indicator, and enables `env(safe-area-inset-*)` to keep content clear of them. Never add `user-scalable=no` or `maximum-scale`: people must be able to zoom. The app starter adds `interactive-widget=resizes-content`, so the on-screen keyboard resizes the layout in Chromium and Firefox; Safari ignores it.
::

::annotated{tier="widely" feature="color-scheme" source="web.dev" href="https://web.dev/articles/color-scheme"}
#code
```html
<meta name="color-scheme" content="light dark">
```
#default
Tells the browser the page supports both schemes before any CSS arrives, so the canvas, scrollbars and form controls start in the right one, with no white flash in dark mode. Placed early on purpose. The inline script below rewrites it when a visitor has pinned a scheme.
::

::annotated{tier="soon" feature="meta-text-scale" source="Manuel Matuzović" href="https://www.matuzo.at/"}
#code
```html
<meta name="text-scale" content="scale">
```
#default
Scales text with the operating system's text size setting, not only with browser zoom (Chromium 146 and later). It relies on type set in `rem`, which the design system uses throughout. Test pages at 200%.
::

::annotated{tier="widely" source="WCAG 2.2" href="https://www.w3.org/WAI/WCAG22/Understanding/page-titled"}
#code
```html
<title>Example</title>
```
#default
The words that tell tabs, bookmarks and screen readers where people are. Put the page first and the site last: "Pricing · Example".
::

::annotated{tier="widely" source="web.dev" href="https://web.dev/articles/prefers-color-scheme"}
#code
```html
<script>
  (() => {
    document.documentElement.classList.replace('no-js', 'js')
    let scheme
    try {
      scheme = localStorage.getItem('color-scheme')
    } catch {}
    const colorScheme = document.querySelector('meta[name="color-scheme"]')
    if (!colorScheme || (scheme !== 'light' && scheme !== 'dark')) return
    colorScheme.content = scheme
    // …theme-color follows once the document has parsed
  })()
</script>
```
#default
A classic, blocking script, on purpose: it runs before the first paint, so a visitor who pinned a scheme never sees the other one flash. The CSS defaults to the system scheme, so if the script fails, the page is still themed. Storage can throw in private modes, hence the `try`. Allow it in your Content Security Policy by its hash, not with `'unsafe-inline'`; the starters compute the hash for you.
::

::annotated{tier="widely" feature="cascade-layers" source="capo.js" href="https://rviscomi.github.io/capo.js/"}
#code
```html
<link rel="stylesheet" href="…/css/index.css">
<link rel="stylesheet" href="/styles.css">
```
#default
The design system first: its first line declares every cascade layer, it holds `:not(:defined)` rules that give elements their final shape before they upgrade, and it opts in to cross-document view transitions. Your styles come after, unlayered, so they win over every layer without specificity tricks.
::

::annotated{tier="widely" feature="modulepreload" source="capo.js" href="https://rviscomi.github.io/capo.js/"}
#code
```html
<link rel="modulepreload" href="…/cdn/autoloader.js">
```
#default
Starts downloading the element loader while the parser is still busy with the head. Preload at most one or two fonts the same way, with `crossorigin`.
::

::annotated{tier="widely" feature="js-modules" source="HTML Living Standard" href="https://html.spec.whatwg.org/multipage/scripting.html#the-script-element"}
#code
```html
<script type="module" src="…/cdn/autoloader.js"></script>
```
#default
Module scripts are deferred by default: they never block rendering, and they run in order once the document has parsed. No `defer`, no `type="text/javascript"`, no `nomodule` fallback.
::

::annotated{tier="enhancement" feature="speculation-rules" source="Chrome for Developers" href="https://developer.chrome.com/docs/web-platform/prerender-pages"}
#code
```html
<script type="speculationrules">
  { "prerender": [{ "where": { "href_matches": "/*" }, "eagerness": "moderate" }] }
</script>
```
#default
Chromium prerenders a same-site page when the pointer rests on its link, so the next page appears at once. Other browsers ignore it. Links marked `rel="nofollow"` or `data-no-prerender` are skipped. Allow it in your Content Security Policy by its hash: browsers ignore `'inline-speculation-rules'` once a policy lists hashes.
::

::annotated{tier="widely" source="Google Search Central" href="https://developers.google.com/search/docs/appearance/snippet"}
#code
```html
<meta name="description" content="A page on the recommended HTML boilerplate.">
<link rel="canonical" href="https://example.com/">
```
#default
The summary search engines show under the title, and the one address this page should be known by, whatever query parameters it's reached with.
::

::annotated{tier="widely" source="Evil Martians" href="https://evilmartians.com/chronicles/how-to-favicon-in-2021-six-files-that-fit-most-needs"}
#code
```html
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
```
#default
Three icons cover every browser: a 32px ICO for tools that ask for `/favicon.ico`, a scalable SVG that can carry its own dark mode style, and a 180px PNG with an opaque background for iOS home screens. `sizes="32x32"` stops Chromium from preferring the ICO over the SVG.
::

::annotated{tier="enhancement" feature="manifest" source="MDN" href="https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Manifest"}
#code
```html
<link rel="manifest" href="/manifest.webmanifest">
```
#default
Makes the site installable: its name, colors, icons and how it opens. A service worker isn't required to install; add one only for offline support. Screenshots in the manifest get the richer install dialog.
::

::annotated{tier="enhancement" feature="meta-theme-color" source="web.dev" href="https://web.dev/articles/add-manifest"}
#code
```html
<meta name="theme-color" content="#fcfdfe" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0d0e12" media="(prefers-color-scheme: dark)">
```
#default
Chromium tints its toolbar with the page background of each scheme. Safari samples the page itself instead, so keep `html`, `body` and any sticky header on one opaque background. The inline script switches these when a scheme is pinned.
::

::annotated{tier="widely" source="The Open Graph protocol" href="https://ogp.me/"}
#code
```html
<meta property="og:title" content="Example">
<meta property="og:image" content="https://example.com/og-image.png">
<meta name="twitter:card" content="summary_large_image">
```
#default
How the page looks when it's shared: a title, a description, a 1200×630 image with alternative text, and the large card layout.
::

::annotated{tier="widely" source="HTML5 Boilerplate" href="https://html5boilerplate.com/"}
#code
```html
<link rel="stylesheet" href="/print.css" media="print">
```
#default
Print styles download without blocking the page, because the browser knows it doesn't need them to render the screen.
::

## Left out on purpose

These still appear in many templates. They do nothing in current browsers, or the platform now does their job:

- `<meta http-equiv="X-UA-Compatible">` and `shrink-to-fit=no`: for browsers that no longer exist.
- `msapplication-*` metas and `mask-icon`: replaced by the manifest and the SVG icon.
- `apple-mobile-web-app-capable`: the manifest's `display` covers it.
- `<meta http-equiv="Content-Type">`: `charset` says the same.
- `type="text/javascript"`, `nomodule`, `rel="prerender"`: defaults, dead ends, or replaced by speculation rules.
- A referrer meta: the default policy, `strict-origin-when-cross-origin`, is already right.
- A Content Security Policy in a meta tag: send it as a header, where it covers more.
- `keywords`: ignored by search engines.
- `user-scalable=no` or `maximum-scale`: they stop people from zooming.

## Companion files

| File | Why |
| --- | --- |
| `favicon.ico` | 32×32, for browsers and tools that ask for `/favicon.ico` |
| `icon.svg` | The scalable icon, with its own dark mode style |
| `apple-touch-icon.png` | 180×180, opaque, for iOS home screens |
| `icon-192.png`, `icon-512.png`, `icon-mask.png` | Manifest icons; the maskable one keeps the mark in the safe zone |
| `manifest.webmanifest` | `id`, `start_url`, `scope`, `display: standalone`, colors, icons, screenshots |
| `robots.txt`, `sitemap.xml` | Crawling rules and the list of pages |
| `404.html` | The not-found page, in the same shell |
| `.well-known/security.txt` | Where to report vulnerabilities |
| `_headers` | Security headers and caching, for hosts that read the file |

## Security headers

```txt [_headers]
/*
  Content-Security-Policy: default-src 'self'; script-src 'self' 'sha256-…' 'sha256-…' https://cdn.jsdelivr.net/npm/webui.dev@0/; style-src 'self' https://cdn.jsdelivr.net/npm/webui.dev@0/; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'; upgrade-insecure-requests
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
  Cross-Origin-Opener-Policy: same-origin-allow-popups
```

The two hashes allow exactly the two inline scripts, the color scheme script and the speculation rules, so the policy needs no `'unsafe-inline'`. Change a script and its hash changes too; `npx webui.dev new` computes them when it creates the project. On a new domain, start HSTS with a short `max-age` and raise it once HTTPS works everywhere. Cache hashed assets as `immutable`, and everything else briefly.

## The body

The site and app starters build on this head with a body that starts with landmarks:

- a skip link, the first thing a keyboard reaches;
- a `<header>` with a `<search>`;
- the navigation in a `<nav popover>`: a drawer on phones, a sticky sidebar from 64rem, and simply part of the page where popovers aren't supported;
- `<main id="main" tabindex="-1">`, which receives focus after client-side navigation;
- a `<footer>`, and on phones a tab bar with safe-area padding.

The shell is `100dvh` tall, heroes use `100svh`, and `scroll-padding-block-start` matches the sticky header, so jumping to a heading never hides it. See the [starters](/boilerplate/starters) for the complete files.
