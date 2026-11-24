# Interface defaults, checked against prior research (decided 2026-11-13)

We compared our defaults with three bodies of research, read on 2026-11-12:

- **Base UI** v1.9.0: the docs' `types.md` tables and the source defaults (github.com/mui/base-ui).
- **Apple Human Interface Guidelines**, 2026 edition.
- **Vercel Web Interface Guidelines** (vercel.com/design/guidelines).

Where ours differs, the reason is recorded here, so reviews don't re-argue it.

## Timing and input

| Topic | Base UI | HIG / Vercel | Ours | Decision |
| --- | --- | --- | --- | --- |
| Hint open delay | 600 ms, 0 ms close; the next one opens instantly for 400 ms | Vercel: ~150 ms, then instant | `hint-popover`: 500 ms, 150 ms close; instant after another hint | Keep. 500 ms sits between the two. The close delay lets the pointer reach a hint that can be hovered. |
| Hover only for mouse-like pointers | Yes: tooltips are off on touch | — | `hint-popover` follows native interest invokers (long press on touch where browsers offer it) | Keep the platform's behavior. A hint never holds the only copy of information (method, Focus job). |
| Typeahead reset | 500 ms in menus, 750 ms in select | — | 500 ms (`useTypeahead`) | Keep. |
| Long press | 500 ms, cancelled past 10 px | — | 500 ms (`long-press` controller), 10 px axis lock | Same. |
| Number field hold-to-repeat | 400 ms, then every 60 ms; Shift ×10, Alt ×0.1 | — | 400 ms / 60 ms; Shift uses `large-step` (10) | Same. No Alt step: Alt+Arrow moves by word on macOS in a text field. |
| Number field keyboard on iOS | `inputmode="decimal"` when min ≥ 0, else `text` (no minus key) | — | `number-field`: `numeric` for whole numbers from 0, `decimal` for fractions, `text` when the value can go below zero | Adopted 2026-11-13. Before, a field without `min` got the numeric keypad, so a negative value couldn't be typed on iOS. |
| Combobox matching | `Intl.Collator`, `sensitivity: 'base'`: ignores case and accents | — | `normalizeQuery`: NFD, marks removed, lowercase | Same result. |
| Tabs activation | Manual (Enter or Space) | — | `tab-group`: `activation="auto"`, `manual` available | Keep auto: our panels are in the page, so showing one is instant, which is APG's condition for automatic activation. |
| Toast timeout and limit | 5000 ms, 3 visible, pauses on hover, focus and window blur, F6 reaches the region | HIG: no timed UI that holds the only copy; Vercel: Undo stays 5–10 s | `toast-region`: at least 5000 ms, `max` 3, pauses on hover, keyboard focus, tap, swipe, hidden page and **window blur** (added 2026-11-13); Alt+T reaches it; actions and errors never time out | Adopted the window-blur pause. Alt+T stays: F6 cycles browser chrome in several browsers. |
| Toast swipe | 40 px, back 10 px cancels | — | Velocity or distance past the toast's half, on the gesture core | Keep: the commit rule matches every other swipe in the library. |
| Drawer dismiss | max(50%, 10 px) or ≥ 0.5 px/ms | Sheets: confirm before losing unsaved work | `sheet-view`: native scroll snap picks the detent after momentum | Keep: the platform's snap is the physics people know from the OS. |

## Layout and touch

| Topic | Research | Ours |
| --- | --- | --- |
| Targets | HIG 44 pt touch, 28 pt fine pointer; Vercel ≥ 24 px, ≥ 44 px on touch | `--target-min` 24 px, `--target-touch` 44 px under `(pointer: coarse)`; `.hit-area` extends small targets |
| Field text on phones | Vercel ≥ 16 px | `--text-control` is 16 px under `(pointer: coarse)` |
| Zoom | Never disable | The boilerplate never sets `maximum-scale` |
| Overlays | `overscroll-behavior: contain`, safe areas | `sheet-view` stops scroll chaining (`overscroll-behavior: none`) and pads with `env(safe-area-inset-*)` |

## Guidance adopted into the docs

- **Inputs** (`/guides/inputs`): the control per kind of data (radios for 2–5 options, a select for 6–15, a combobox beyond), `autocomplete` tokens, `inputmode`, `enterkeyhint`, labels over placeholders, validation after the person is done, Enter and ⌘/Ctrl+Enter, busy states after about 200 ms held for at least 400 ms.
- **Writing** (applied to the site's copy): verbs on buttons ("Save address", never "Submit" or "OK"), the fix in every error ("Enter a date after today"), no "please", "sorry" or "successfully", numerals for counts, `…` for actions that ask for more, toasts as "{Noun} {past participle}". Headings stay in sentence case; Vercel's title case is its own house style.
- **Menus and context menus** (HIG): verbs, no articles, at most three groups and one submenu level, destructive items last, every item also reachable outside the menu.
- **Alerts** (HIG): at most three buttons, Cancel never the default, Escape cancels, and no alert for an action that can be undone.
