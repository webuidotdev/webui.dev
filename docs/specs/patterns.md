# Patterns catalog: implementation brief

Patterns are registry items (`registry/items/<id>/`) with a website page (`apps/website/content/patterns/<id>.md`) and a live demo. The ids are plain UI names. Every pattern is plain HTML + CSS (+ minimal JS only where the platform needs it) composing the primitives and the design system. The skills gate every pattern: `better-interface` for the UI, and Emil Kowalski's rules for motion.

## Single-element patterns
The element agents author these alongside their element (see each `docs/specs/<tag>.md`):
sheet, sheet-stack, drawer, floating-sheet, page-sheet, morph-popover, action-sheet, hover-card, tooltip, rich-select, validated-form, carousel, shelf, minimizing-tab-bar, sticky-header, chat-scroller, dropdown-menu, split-button, fab-menu, context-menu-preview, toast-stack, autocomplete, async-search, searchable-select, command-palette, tabs, paged-tabs, scroll-reveal, parallax-hero, reading-progress, sortable, kanban, swipe-list, navigation-stack, mini-player.

## Cross-element patterns
The patterns phase authors these:

| Id | What | Built from | Notes |
|---|---|---|---|
| `lightbox` | the photo zooms out of its thumbnail, you swipe between photos and drag down to close | `<dialog>` + `sheet-view` (full height, transparent panel) + `scroll-carousel` + `webui.dev/transitions` morph | pinch-zoom via the native `touch-action: pinch-zoom` inside the slide; captions; keyboard ←/→/Esc |
| `sidebar` | collapsible/icon/floating sidebar on desktop, drawer on phones; ⌘B toggles; remembers its state | CSS + `<dialog>` + `sheet-view side="start"` below 64rem + `hotkeys` | state persisted in `localStorage` via a tiny inline script (try/catch) |
| `navigation-menu` | mega menu whose viewport resizes between panels and slides with direction | `pop-over` + `interestfor` + view transition morph | keyboard: APG disclosure navigation, not a menu role |
| `story-viewer` | full-screen stories: tap zones, progress bars, swipe between people | `<dialog>` + `scroll-carousel` + `scroll-scene` timelines for the progress | pause on press-and-hold; reduced motion keeps progress but no slide animation |
| `list-transitions` | filtering and shuffling a list animates items (view transitions with `match-element`) | `webui.dev/transitions` | the `:only-child` trick for enter/exit; instant under reduced motion |
| `theme-reveal` | a theme switch with a circular reveal from the toggle | `webui.dev/transitions` + `color-scheme` | replaces the dropped theme-switch element; transitions are suppressed otherwise |
| `page-transitions` | cross-document view transitions (MPA) and SPA navigations with types (forward/back) | `@view-transition` + `pagereveal`/`pageswap` + the Navigation API | progressive; works in Nuxt too |
| `segmented-control` | upgrades the seeded CSS-only item: a sliding indicator via anchor positioning; keyboard as native radios | CSS only | |
| `alert-dialog` | upgrades the seeded item: a confirm flow with `requestClose`, consequence-first copy | CSS + native dialog | |
| `app-shell` | the full app layout used by the `app` starter: header, sidebar ↔ drawer, minimizing tab bar on phones, main, toast region, command palette | starters + the patterns above | keep it in sync with `starters/app` |

## Page structure
1. What it is: one sentence, plus the flagship demo (`::demo`, device frame per pattern).
2. Built from: links to the elements and CSS used.
3. The code: HTML + CSS (+ JS) tabs, copyable, plus `npx webui.dev add <id>`.
4. Variants.
5. Accessibility notes.
6. Motion notes (values from DESIGN.md).
7. Platform tiers (`::tiers`).
8. Learned from: credits, in prose only. These names never appear in code.
