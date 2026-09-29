# App starter · HTML

An installable app shell: a header with search, a navigation drawer that becomes a sidebar at 64rem, a tab bar on phones, a command palette on ⌘K and settings in a sheet.

Built on the latest recommended HTML boilerplate and the webui.dev design system. Created with:

```sh
npx webui.dev new my-app --template app --flavor html
```

## Run it

No build step. Serve the folder with any static file server and open it:

```sh
npx serve .
```

The design system and the element autoloader load from the CDN (`https://cdn.jsdelivr.net/npm/webui.dev@…`). To serve them yourself, create the project with `npx webui.dev new <dir> --flavor html --vendor`: the package files go to `vendor/` and the pages and the CSP point there.

## Files

| File | What it does |
| --- | --- |
| `index.html`, `projects.html`, `404.html` | Pages. Each has the full boilerplate head (below). |
| `styles.css` | Your styles, after the design system. Unlayered rules always win over `@layer ui.*`. |
| `shell.js` | Progressive enhancement: the theme toggle, the drawer, the command palette and the keyboard inset. Every feature checks for its markup. |

Companion files:

| File | What it does |
| --- | --- |
| `favicon.ico` | 32×32, for browsers and tools that ask for /favicon.ico. |
| `icon.svg` | The scalable icon, with its own dark-mode style. |
| `apple-touch-icon.png` | 180×180 with an opaque background for iOS home screens. |
| `icon-192.png`, `icon-512.png`, `icon-mask.png` | Manifest icons; the maskable one keeps the mark inside the safe zone. |
| `og-image.png` | 1200×630 image for link previews. |
| `screenshot-wide.png`, `screenshot-narrow.png` | Screenshots for the richer install dialog. Replace them with real ones. |
| `manifest.webmanifest` | Makes the site installable: id, start URL, scope, `display: standalone`, colors, icons, screenshots. |
| `robots.txt`, `sitemap.xml` | Crawling rules and the list of pages. |
| `.well-known/security.txt` | Where to report vulnerabilities (RFC 9116). |
| `_headers` | Security headers and caching for hosts that read `_headers`. |
| `print.css` | Print styles, loaded with `media="print"` so they never block rendering. |

## The head

Every page's `<head>` follows the same order (capo.js, with the color-scheme metas pulled forward on purpose):

1. `<meta charset="utf-8">`, then the viewport: `width=device-width, initial-scale=1, viewport-fit=cover` and `interactive-widget=resizes-content` (the on-screen keyboard resizes the layout in Chromium and Firefox on Android; Safari ignores it). Zoom is never disabled.
2. `<meta name="color-scheme" content="light dark">`, early because it decides the first paint.
3. `<meta name="text-scale" content="scale">`: text follows the system text size (Chromium 146+). Type is sized in rem, so test at 200%.
4. `<title>`.
5. An inline classic script: `no-js` becomes `js` on `<html>`, and a stored `light` or `dark` choice (localStorage key `color-scheme`) rewrites the color-scheme and theme-color metas before the first paint. The CSS follows the system by default, so the page themes correctly even if the script fails.
6. The stylesheets: the design system from the CDN, then yours.
7. `modulepreload` for the element autoloader, then the module scripts (module scripts are deferred by default).
8. `<script type="speculationrules">`: links prerender when the pointer rests on them (moderate eagerness, Chromium). Add `data-no-prerender` or `rel="nofollow"` to links that must not prerender.
9. Everything else: description, canonical, icons, manifest, `theme-color` per color scheme, Open Graph, the print stylesheet, and `<link rel="expect" href="#main" blocking="render">` so a cross-page transition waits for the content.

Left out on purpose: `X-UA-Compatible`, `shrink-to-fit`, `msapplication-*`, `mask-icon`, `apple-mobile-web-app-capable` (the manifest covers it), a content-type `http-equiv`, `type="text/javascript"`, `nomodule`, `rel="prerender"`, a referrer meta, a CSP meta (headers only) and keywords.

## Behavior

- A skip link is the first focusable element. `<main id="main" tabindex="-1">` is the skip link target.
- Below 64rem the navigation is a popover drawer; the rest of the page is inert while it is open. From 64rem it is a sticky sidebar. Without the popover API it simply stays in the page.
- On phones a tab bar holds the main destinations, with safe-area padding; the header keeps only the menu and the title.
- ⌘K or Ctrl+K opens the command palette; it opens without animation because it is used many times a day.
- Modal tasks use `<dialog>` with `command="show-modal"`; `closedby="any"` closes settings on a click outside (polyfilled where missing).
- The shell is `100dvh` tall, the page does not rubber-band (`overscroll-behavior: none`), and `--keyboard-inset` tells bars pinned to the bottom how much the on-screen keyboard covers in Safari.

## Extension points

The shell uses the platform today and marks where elements take over as they ship (search for `Extension point`):

- The navigation drawer is a `[popover]`; the drawer pattern moves it into `<dialog><sheet-view side="start">` to swipe it closed.
- The command palette is a `<dialog>` filtered by a few lines of script; the command-palette pattern turns it into `<combo-box inline>` with groups and keywords.
- Settings open in a `<dialog>` that becomes a bottom sheet on phones; wrap its panel in `<sheet-view>` to drag it between detents.
- The tab bar is static; the minimizing-tab-bar pattern shrinks it while scrolling.
- A `<toast-region>` goes at the end of `<body>` to confirm actions such as "Project created".

## Make it yours

- [ ] Replace "Example" and `https://example.com` in the pages, `manifest.webmanifest`, `robots.txt`, `sitemap.xml` and `.well-known/security.txt`.
- [ ] Replace `icon.svg`, the PNG icons, `og-image.png` and the screenshots.
- [ ] Set the two `theme-color` values and the manifest colors to your page background (Chromium tints its toolbar with them; Safari samples the page itself).
- [ ] Put your security contact in `.well-known/security.txt` and keep `Expires` within a year.
- [ ] Add recipes: `npx webui.dev init`, then `npx webui.dev add alert-dialog`.

## Security headers

`_headers` sends a strict Content-Security-Policy (scripts only from this site, the package on the CDN and the hashes of the inline scripts: the color-scheme script and the speculation rules), HSTS, `nosniff`, a referrer policy, a permissions policy and a cross-origin opener policy. If you edit an inline script, update its hash: `printf %s "<script text>" | openssl dgst -sha256 -binary | base64`, or run `node -e` with `crypto.createHash`. A hash is used for the speculation rules too, because browsers ignore `'inline-speculation-rules'` once a policy contains hashes.

## Browser support

Baseline features are used natively. Newer ones are progressive: speculation rules only prerender in Chromium, invoker commands and `closedby` are polyfilled where missing, `text-scale` is ignored outside Chromium, `theme-color` only tints Chromium's toolbar. Without JavaScript every page still renders, links and forms work, and the color scheme follows the device.
