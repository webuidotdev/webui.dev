---
title: Changelog
description: What changed in each release. webui.dev follows semantic versioning; experimental APIs may change in a minor release.
order: 2
toc: false
---

Releases are cut from [Conventional Commits](https://www.conventionalcommits.org). Every package version is published with provenance, and the full history lives in the repository.

## Unreleased

The first public release, 0.1, is on its way to the `next` channel. It contains:

- **The design system:** a reset, a classless base for every native element, tokens in the Design Tokens format, three themes (default, glass, mono) in light and dark, nine layout primitives, eighteen CSS-only components and a few utilities, all in cascade layers.
- **Starters:** the annotated boilerplate, and the blank, site and app templates in plain HTML, Vite and Nuxt.
- **Patterns:** more than thirty recipes, from sheets, menus and toasts to a command palette, a kanban board and a validated form, in the registry at `/r`.
- **The CLI:** `new`, `init`, `add`, `eject` and `diff`.
- **The Nuxt module:** the exact custom element list, the CSS, polyfills, the autoloader and template types.
- **Modules:** `webui.dev/transitions`, `webui.dev/hotkeys`, `webui.dev/tools` and `webui.dev/polyfills`.
- **Agents:** forms and buttons are tools for AI agents where the browser has WebMCP. See the [guide](/guides/agents).

The elements follow in waves: seven in 0.2, the elements preview, and the rest in 0.3 and 0.4. All seventeen, from `<sheet-view>`, `<pop-over>` and `<select-picker>` to `<toast-region>`, `<sortable-list>` and the Soon lab's `<view-stack>` and `<mini-player>`, can already be tried on their [pages](/elements), marked experimental, with live demos, the API, keyboard support and their platform features.
