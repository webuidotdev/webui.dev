# Site starter · Nuxt

A content site: landmarks, a skip link, search, prose, cross-document view transitions, prerendering on hover and a color scheme toggle that never flashes.

Built on the latest recommended HTML boilerplate and the webui.dev design system. Created with:

```sh
npx webui.dev new my-site --template site --flavor nuxt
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
| `app/layouts/default.vue` | The shell: skip link, header, navigation, footer. |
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

- A skip link is the first focusable element; header, navigation, search, main and footer are landmarks.
- Search works without JavaScript (the search page lists every page); with it, the list filters to the query.
- The theme toggle in the footer has two states, like the platform: follow the device, or pin the opposite scheme. The choice survives reloads without a flash.

## Make it yours

- [ ] Replace "Example" and `https://example.com` in the config, pages, `public/manifest.webmanifest`, `public/robots.txt`, `public/sitemap.xml` and `public/.well-known/security.txt`.
- [ ] Replace `public/icon.svg`, the PNG icons, `public/og-image.png` and the screenshots.
- [ ] Set the two `theme-color` values and the manifest colors to your page background (Chromium tints its toolbar with them; Safari samples the page itself).
- [ ] Put your security contact in `public/.well-known/security.txt` and keep `Expires` within a year.
- [ ] Add recipes: `npx webui.dev init`, then `npx webui.dev add alert-dialog`.

## Security headers

`public/_headers` sends a strict Content-Security-Policy (scripts only from this site and the hashes of the inline scripts), HSTS, `nosniff`, a referrer policy, a permissions policy and a cross-origin opener policy, plus long-lived caching for hashed build files. The hashes are computed during `nuxt generate`.

## Browser support

Baseline features are used natively. Newer ones are progressive: page transitions run where view transitions exist, `text-scale` is ignored outside Chromium, `theme-color` only tints Chromium's toolbar. Without JavaScript every page still renders, links and forms work, and the color scheme follows the device.
