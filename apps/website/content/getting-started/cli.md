---
title: CLI
description: Create a project from a starter, add webui.dev to an existing one, and copy patterns and skins into your code.
order: 5
---

The package ships a small command line tool. Run it with `npx`; it has no dependencies of its own.

```sh
npx webui.dev <command>
```

## Create a project

`new` writes a [starter](/boilerplate/starters) into a folder: the boilerplate head, icons, a web app manifest and security headers, ready to deploy.

```sh
npx webui.dev new my-site --template site --flavor vite
```

::props-table{name="Option"}
---
rows:
  - name: --template, -t
    type: blank | site | app
    default: blank
    description: blank is the boilerplate and the CSS; site adds landmarks, search, prose and page transitions; app is an installable shell with a drawer, a sidebar and a tab bar.
  - name: --flavor, -f
    type: html | vite | nuxt
    default: html
    description: Plain files that load the package from a CDN, a Vite multi-page app, or Nuxt with the module.
  - name: --vendor
    type: flag
    description: Copies the package files into vendor/ instead of loading them from a CDN (html flavor).
  - name: --install
    type: flag
    description: Installs dependencies after writing the project (vite and nuxt flavors).
  - name: --force
    type: flag
    description: Writes into a folder that isn't empty.
---
::

## Add it to a project

`init` detects Nuxt, Vite or plain HTML pages and wires the package in: the module in `nuxt.config`, imports in your Vite entry, or the two tags in each page's head. It records your choices in `ui.json`.

```sh
npx webui.dev init --theme depth
```

::props-table{name="Option"}
---
rows:
  - name: --framework
    type: nuxt | vite | html
    description: Detected when omitted.
  - name: --theme
    type: default | flat | depth | mono
    default: default
    description: The theme loaded after the design system CSS.
  - name: --path
    type: folder or alias
    default: ui/
    description: Where add writes recipes, as a folder or a tsconfig alias such as ~/ui.
  - name: --no-install
    type: flag
    description: Prints the install command instead of running it.
  - name: --dry-run
    type: flag
    description: Shows what would change without writing.
---
::

## Copy a pattern

`add` copies [patterns](/patterns) into your project, next to your own code. There is nothing to update later: the files are yours.

```sh
npx webui.dev add alert-dialog segmented-control
```

Files go to `<ui>/<name>/`, where `<ui>` comes from `ui.json` (`ui/` by default). Existing files that differ from the registry are left alone unless you pass `--force`; `--dry-run` shows what would be written.

## Take over a skin

`eject` copies an element's skin into your project, so you can change its default look freely. With `--as`, the selectors are rewritten for an element you registered under another name.

```sh
npx webui.dev eject sheet-view
npx webui.dev eject sheet-view --as share-sheet
```

## See what changed

`diff` compares the recipes in your project with the registry, so you can review upstream changes and merge the ones you want.

```sh
npx webui.dev diff alert-dialog
```

## ui.json

`init` writes the file; `add`, `eject` and `diff` read it.

```json [ui.json]
{
  "$schema": "https://webui.dev/r/schema/ui.json",
  "framework": "vite",
  "theme": "default",
  "registry": "https://webui.dev/r",
  "paths": { "ui": "src/ui/" }
}
```

## The registry

Patterns, skins, themes and starters are served as JSON at [webui.dev/r](/r/index.json), in the shadcn registry format. Point `--registry` (or `registry` in `ui.json`) at another URL or a local folder to use your own.
