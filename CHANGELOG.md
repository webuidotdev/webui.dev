# Changelog

Until 1.0 a name can change only when the middle number does, from 0.1 to 0.2, and the line here says what to write instead.

## 0.1.0-alpha.0, not published yet

The first version of the library as one package.

- Sheet, swipe actions, tabs, toast, reel, sortable list, menus that open from their button and from anywhere in their row, hold to confirm, hold to select, pinch zoom, combo box, forms with undo and drafts, theme, layouts, and everything else on [webui.dev](https://webui.dev).
- Sound for buttons, switches, sliders, menus and errors, from recordings of real keys. Another take every time, silent until `--sound` says how loud.
- Six moves, `point`, `press`, `hold`, `swipe`, `drag` and `pinch`, each by touch, cursor, pen and keyboard, and each with a button that does the same.
- One address for the page, the import, the file and the element: `webui.dev/swipe/sheet`.
- Polyfills for `command`, `closedby`, `focusgroup` and `interestfor`. They load only where the browser needs them.
- Hotkeys from `aria-keyshortcuts`: in any alphabet, for the items of a closed menu too, with `--single-keys: 0` to turn off single letters. An empty `<kbd>` shows ⌘K on a Mac and Ctrl+K elsewhere.
- Accessibility as a list of promises with tests: keyboard, screen reader, text twice as large, less motion, more contrast, less transparency, forced colors, right to left.
- Nothing in common with `webui.dev@0.0.1` from 2025, which was an experiment with Vue.
