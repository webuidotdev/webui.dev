---
title: Starters
description: Three templates, each built on the one before, from a bare document to an installable app shell, in plain HTML, Vite or Nuxt.
order: 2
---

A starter is a complete project: the [boilerplate](/boilerplate) head, icons, a web app manifest, security headers and the design system, ready to deploy. Pick a template and a flavor:

```sh
npx webui.dev new my-app --template app --flavor vite
```

## Templates

| Template | What you get |
| --- | --- |
| `blank` | The boilerplate and the CSS, nothing else |
| `site` | A content site: landmarks, a skip link, search, prose, cross-document view transitions, speculation rules and a color scheme that remembers the visitor's choice |
| `app` | An installable app shell: a header with search, navigation that is a drawer on phones and a sidebar from 64rem, a tab bar on phones, a command palette on ⌘K, settings in a dialog, safe areas and keyboard insets |

Each template is a superset of the one before.

## Flavors

| Flavor | What it is |
| --- | --- |
| `html` | Static files that load the package from a CDN. Pass `--vendor` to copy the package files in instead. |
| `vite` | A Vite multi-page app. Companion files live in `public/`, and Vite writes the module preloads. |
| `nuxt` | Nuxt with the [module](/getting-started/nuxt). `app.head` mirrors the boilerplate, and a server-only plugin renders the color scheme tags. |

## What every starter passes

- HTML that validates, with the head in capo.js order.
- No serious or critical axe violations.
- No layout shift, and no flash of the wrong color scheme on reload, in either scheme.
- A working page with JavaScript turned off, for `blank` and `site`.
- An installable app, for `app`.
- Plain names in classes and ids, with no brand anywhere.

## The app shell

The app template shows where elements take over as they ship. Each spot is marked `Extension point` in its source:

- The navigation drawer is a `[popover]` today; the drawer pattern moves it into a `<dialog>` with a sheet, so it can be swiped closed.
- The command palette is a `<dialog>` filtered by a few lines of script; the command palette pattern turns it into a combobox with groups and keywords.
- Settings open in a `<dialog>` that becomes a bottom sheet on phones; a sheet element makes it draggable between detents.
- A toast region goes at the end of `<body>` to confirm actions.

## Make it yours

- Replace "Example" and `https://example.com` in the pages, the manifest, `robots.txt`, `sitemap.xml` and `security.txt`.
- Replace the icons, the social image and the manifest screenshots.
- Set the two `theme-color` values and the manifest colors to your page background.
- Add patterns: `npx webui.dev add alert-dialog`.
