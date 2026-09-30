# Starters

Three templates, each a superset of the one before, in three flavors:

| | `html` (no build) | `vite` (multi-page app) | `nuxt` (Nuxt 4 + `webui.dev/nuxt`) |
| --- | --- | --- | --- |
| **blank**: the boilerplate and the CSS | [blank/html](blank/html) | [blank/vite](blank/vite) | [blank/nuxt](blank/nuxt) |
| **site**: landmarks, search, prose, view transitions | [site/html](site/html) | [site/vite](site/vite) | [site/nuxt](site/nuxt) |
| **app**: installable shell with sidebar, drawer, minimizing tab bar, command palette, settings sheet and toasts | [app/html](app/html) | [app/vite](app/vite) | [app/nuxt](app/nuxt) |

Create a project with:

```sh
npx webui.dev new my-site --template site --flavor vite
```

Each folder is a complete project with its own README. They are generated: edit `src/` and run

```sh
node starters/scripts/build.mjs          # write the nine starters and check them
node starters/scripts/build.mjs --check  # fail when a starter is out of date or breaks a rule
node starters/scripts/check.mjs <dir>    # check any project created from a starter (add --built after a build)
```

`src/` holds everything once: the inline color-scheme script (`theme.js`), the speculation rules, page and shell partials, the styles, the shared enhancement script (`shell.js`), the Vite config and the Nuxt pieces. `scripts/lib/` draws the placeholder icons from one geometry and encodes the PNG and ICO files with zlib alone. The app shell is also the `app-shell` pattern: the build writes `registry/items/app-shell/` (all but `meta.json`) from the same sources, and `--check` fails when it drifts. The registry build (`registry/scripts/build.mjs`) publishes each starter as a `registry:template` item named `<template>-<flavor>`, which is what `npx webui.dev new` downloads.

The checks follow the plan's boilerplate rules: the head order (capo.js, with the color-scheme and text-scale metas right after the viewport), the required and the deliberately omitted tags, the companion files and their sizes, the manifest, the security headers with a CSP hash that matches the inline script, landmarks and the skip link, and plain names in classes and ids.
