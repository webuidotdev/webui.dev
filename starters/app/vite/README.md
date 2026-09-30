# App starter · Vite

An installable app shell: a header with search, a sidebar that becomes a swipeable drawer below 64rem, a tab bar on phones that tucks away while you scroll, a command palette on ⌘K, toasts and settings in a sheet.

Built on the latest recommended HTML boilerplate and the webui.dev design system. Created with:

```sh
npx webui.dev new my-app --template app --flavor vite
```

## Run it

```sh
npm install
npm run dev       # development server
npm run build     # static files in dist/
npm run preview   # serve dist/
```

## Files

| File | What it does |
| --- | --- |
| `index.html`, `projects.html`, `404.html` | Pages (a multi-page app: every page is an entry in `vite.config.js`). |
| `src/styles.css` | Imports `webui.dev/css`, then your styles. Unlayered rules always win over `@layer ui.*`. |
| `src/main.js` | Loads the element autoloader, the polyfills and the shell enhancements. |
| `src/shell.js` | Progressive enhancement; every feature checks for its markup. |
| `vite.config.js` | Lists the pages, keeps `<head>` in order after Vite adds its tags, and refreshes the CSP hashes in `dist/_headers`. |

Companion files (served as they are from `public/`):

| File | What it does |
| --- | --- |
| `public/favicon.ico` | 32×32, for browsers and tools that ask for /favicon.ico. |
| `public/icon.svg` | The scalable icon, with its own dark-mode style. |
| `public/apple-touch-icon.png` | 180×180 with an opaque background for iOS home screens. |
| `public/icon-192.png`, `public/icon-512.png`, `public/icon-mask.png` | Manifest icons; the maskable one keeps the mark inside the safe zone. |
| `public/og-image.png` | 1200×630 image for link previews. |
| `public/screenshot-wide.png`, `public/screenshot-narrow.png` | Screenshots for the richer install dialog. Replace them with real ones. |
| `public/manifest.webmanifest` | Makes the site installable: id, start URL, scope, `display: standalone`, colors, icons, screenshots. |
| `public/robots.txt`, `public/sitemap.xml` | Crawling rules and the list of pages. |
| `public/.well-known/security.txt` | Where to report vulnerabilities (RFC 9116). |
| `public/_headers` | Security headers and caching for hosts that read `_headers`. |
| `public/print.css` | Print styles, loaded with `media="print"` so they never block rendering. |

## The head

Every page's `<head>` follows the same order (capo.js, with the color-scheme metas pulled forward on purpose):

1. `<meta charset="utf-8">`, then the viewport: `width=device-width, initial-scale=1, viewport-fit=cover` and `interactive-widget=resizes-content` (the on-screen keyboard resizes the layout in Chromium and Firefox on Android; Safari ignores it). Zoom is never disabled.
2. `<meta name="color-scheme" content="light dark">`, early because it decides the first paint.
3. `<meta name="text-scale" content="scale">`: text follows the system text size (Chromium 146+). Type is sized in rem, so test at 200%.
4. `<title>`.
5. An inline classic script: `no-js` becomes `js` on `<html>`, and a stored `light` or `dark` choice (localStorage key `color-scheme`) rewrites the color-scheme and theme-color metas before the first paint. The CSS follows the system by default, so the page themes correctly even if the script fails.
6. The stylesheet.
7. The module script; Vite adds `modulepreload` for its chunks (module scripts are deferred by default).
8. `<script type="speculationrules">`: links prerender when the pointer rests on them (moderate eagerness, Chromium). Add `data-no-prerender` or `rel="nofollow"` to links that must not prerender.
9. Everything else: description, canonical, icons, manifest, `theme-color` per color scheme, Open Graph, the print stylesheet, and `<link rel="expect" href="#main" blocking="render">` so a cross-page transition waits for the content.

Left out on purpose: `X-UA-Compatible`, `shrink-to-fit`, `msapplication-*`, `mask-icon`, `apple-mobile-web-app-capable` (the manifest covers it), a content-type `http-equiv`, `type="text/javascript"`, `nomodule`, `rel="prerender"`, a referrer meta, a CSP meta (headers only) and keywords.

## Behavior

- A skip link is the first focusable element. `<main id="main" tabindex="-1">` is the skip link target.
- From 64rem the navigation is a sidebar. Below it, the menu button opens the same links in a modal drawer (`<dialog>` with `<sheet-view side="start">`): the rest of the page is inert, Escape, a tap outside or a swipe back closes it, and following a link closes it too.
- On phones a floating tab bar holds the main destinations, with safe-area padding; the header keeps only the menu and the title. The bar shrinks to its icons while the content scrolls down and comes back when you scroll up, reach the end or move keyboard focus into it.
- ⌘K or Ctrl+K opens the command palette; it opens without animation because it is used many times a day.
- Modal tasks use `<dialog>` with `command="show-modal"`; `closedby="any"` closes the drawer, the palette and settings on a click outside (polyfilled where missing). Creating a project confirms it with a toast.
- The shell is `100dvh` tall and the content scrolls inside it, the page does not rubber-band (`overscroll-behavior: none`), and `--keyboard-inset` keeps dialogs on phones above the on-screen keyboard in Safari.

## Elements

The shell is plain HTML; five elements add what the platform doesn't do yet. `webui.dev/autoloader` defines each one the first time it appears.

| Element | Where | What it adds |
| --- | --- | --- |
| `<sheet-view side="start">` | the navigation drawer below 64rem | slides in from the start edge, follows the finger and swipes back to close |
| `<sheet-view detents="medium large">` | the settings sheet | rests at half height, drags up to full height and down to close; the grabber moves it from the keyboard |
| `<combo-box inline>` | the command palette (⌘K or Ctrl+K) | filters pages and actions as you type, with keywords ("preferences" finds Settings), groups, arrow keys and Enter |
| `<scroll-area>` | the content | reports the scroll direction, so the tab bar on phones tucks into its icons while you scroll down |
| `<toast-region>` | the end of `<body>` | confirms actions such as "Project created", politely announced; Alt+T moves focus to it |
| `<hint-popover>` | the icon buttons | names each one on hover, keyboard focus or a long press |

To add a command, add a `role="option"` to the palette with `data-href` (a page), `data-dialog` (the id of a dialog to open) or `data-action` (handled in `src/shell.js`), and `data-keywords` for other words that should find it. To confirm an action, call `toast({ title, description, type })` from the same file.

## Make it yours

- [ ] Replace "Example" and `https://example.com` in the pages, `public/manifest.webmanifest`, `public/robots.txt`, `public/sitemap.xml` and `public/.well-known/security.txt`.
- [ ] Replace `public/icon.svg`, the PNG icons, `public/og-image.png` and the screenshots.
- [ ] Set the two `theme-color` values and the manifest colors to your page background (Chromium tints its toolbar with them; Safari samples the page itself).
- [ ] Put your security contact in `public/.well-known/security.txt` and keep `Expires` within a year.
- [ ] Add recipes: `npx webui.dev init`, then `npx webui.dev add alert-dialog`.

## Security headers

`public/_headers` sends a strict Content-Security-Policy (scripts only from this site and the hashes of the inline scripts: the color-scheme script and the speculation rules), HSTS, `nosniff`, a referrer policy, a permissions policy and a cross-origin opener policy, plus long-lived caching for hashed build files. The build refreshes the script hashes, so editing the inline scripts is safe.

## Browser support

Baseline features are used natively. Newer ones are progressive: speculation rules only prerender in Chromium, invoker commands, interest invokers and `closedby` are polyfilled where missing, `text-scale` is ignored outside Chromium, `theme-color` only tints Chromium's toolbar. Without JavaScript every page still renders, links and forms work, and the color scheme follows the device.
