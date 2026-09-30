# App starter · Nuxt

An installable app shell: a header with search, a sidebar that becomes a swipeable drawer below 64rem, a tab bar on phones that tucks away while you scroll, a command palette on ⌘K, toasts and settings in a sheet.

Built on the latest recommended HTML boilerplate and the webui.dev design system. Created with:

```sh
npx webui.dev new my-app --template app --flavor nuxt
```

## Run it

```sh
npm install
npm run dev        # development server
npm run generate   # prerendered static site in .output/public/
npm run build      # server build in .output/
```

## Files

| File | What it does |
| --- | --- |
| `nuxt.config.ts` | The boilerplate head in `app.head`, the `webui.dev/nuxt` module (the CSS, the element autoloader and the polyfills) and the security headers module. |
| `app/pages/` | Pages; each sets its title, description, canonical and Open Graph tags. |
| `app/layouts/default.vue` | The shell: skip link, header, navigation, tab bar and dialogs. |
| `app/error.vue` | The 404 page (and other errors), in the same shell. |
| `app/plugins/color-scheme.server.ts` | The `no-js` class and the color-scheme and theme-color metas, server-rendered only so hydration never resets a stored choice. |
| `app/plugins/shell.client.ts`, `app/lib/shell.js` | Progressive enhancement, and focus moves to `<main>` after each navigation. |
| `modules/security-headers.ts` | After `nuxt generate`, adds the hashes of the inline scripts to the CSP in `_headers`. |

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

`nuxt.config.ts` mirrors the boilerplate in `app.head`, and Unhead sorts the tags the capo.js way. Two deliberate touches keep the plan's order: the color-scheme and text-scale metas get a priority that places them right after the viewport, and the inline script gets `tagPriority: 'critical'`. Speculation rules are left out because the router navigates without loading documents; cross-page transitions use `experimental.viewTransition`.

## Behavior

- A skip link is the first focusable element. `<main id="main" tabindex="-1">` receives focus after each client-side navigation, and the content scrolls back to the top.
- From 64rem the navigation is a sidebar. Below it, the menu button opens the same links in a modal drawer (`<dialog>` with `<sheet-view side="start">`): the rest of the page is inert, Escape, a tap outside or a swipe back closes it, and following a link closes it too.
- On phones a floating tab bar holds the main destinations, with safe-area padding; the header keeps only the menu and the title. The bar shrinks to its icons while the content scrolls down and comes back when you scroll up, reach the end or move keyboard focus into it.
- ⌘K or Ctrl+K opens the command palette; it opens without animation because it is used many times a day.
- Modal tasks use `<dialog>` with `command="show-modal"`; `closedby="any"` closes the drawer, the palette and settings on a click outside (polyfilled where missing). Creating a project confirms it with a toast.
- The shell is `100dvh` tall and the content scrolls inside it, the page does not rubber-band (`overscroll-behavior: none`), and `--keyboard-inset` keeps dialogs on phones above the on-screen keyboard in Safari.

## Elements

The shell is plain HTML; five elements add what the platform doesn't do yet. The `webui.dev/nuxt` module defines each one after hydration, the first time it appears.

| Element | Where | What it adds |
| --- | --- | --- |
| `<sheet-view side="start">` | the navigation drawer below 64rem | slides in from the start edge, follows the finger and swipes back to close |
| `<sheet-view detents="medium large">` | the settings sheet | rests at half height, drags up to full height and down to close; the grabber moves it from the keyboard |
| `<combo-box inline>` | the command palette (⌘K or Ctrl+K) | filters pages and actions as you type, with keywords ("preferences" finds Settings), groups, arrow keys and Enter |
| `<scroll-area>` | the content | reports the scroll direction, so the tab bar on phones tucks into its icons while you scroll down |
| `<toast-region>` | the end of `<body>` | confirms actions such as "Project created", politely announced; Alt+T moves focus to it |
| `<hint-popover>` | the icon buttons | names each one on hover, keyboard focus or a long press |

To add a command, add a `role="option"` to the palette with `data-href` (a page), `data-dialog` (the id of a dialog to open) or `data-action` (handled in `app/lib/shell.js`), and `data-keywords` for other words that should find it. To confirm an action, call `toast({ title, description, type })` from the same file.

## Make it yours

- [ ] Replace "Example" and `https://example.com` in the config, pages, `public/manifest.webmanifest`, `public/robots.txt`, `public/sitemap.xml` and `public/.well-known/security.txt`.
- [ ] Replace `public/icon.svg`, the PNG icons, `public/og-image.png` and the screenshots.
- [ ] Set the two `theme-color` values and the manifest colors to your page background (Chromium tints its toolbar with them; Safari samples the page itself).
- [ ] Put your security contact in `public/.well-known/security.txt` and keep `Expires` within a year.
- [ ] Add recipes: `npx webui.dev init`, then `npx webui.dev add alert-dialog`.

## Security headers

`public/_headers` sends a strict Content-Security-Policy (scripts only from this site and the hashes of the inline scripts), HSTS, `nosniff`, a referrer policy, a permissions policy and a cross-origin opener policy, plus long-lived caching for hashed build files. The hashes are computed during `nuxt generate`.

## Browser support

Baseline features are used natively. Newer ones are progressive: invoker commands, interest invokers and `closedby` are polyfilled where missing, `text-scale` is ignored outside Chromium, `theme-color` only tints Chromium's toolbar. Without JavaScript every page still renders, links and forms work, and the color scheme follows the device.
