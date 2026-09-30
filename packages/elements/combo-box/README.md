# combo-box

A native `<input>` and a list of options that behave as one APG combobox: filtering with keywords and ranking, async search, a popup anchored to the field or an always-visible list for command palettes, and a form value. User docs live in `apps/website/content/elements/combo-box.md`; the behavior spec is `docs/specs/combo-box.md`.

- **APG pattern:** [Combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/) with a listbox popup (list autocomplete, with automatic selection; inline completion with `aria-autocomplete="both"`)
- **Headless pattern:** B, enhance native children (docs/plan.md §3.2)
- **Status:** experimental

## Anatomy

```html
<label for="city">City</label>
<combo-box name="city" value="lviv">                      <!-- form-associated: name, value, required -->
  <div data-part="field">                                 <!-- optional: the box around the input; the popup anchors to it -->
    <svg aria-hidden="true">…</svg>
    <input id="city" autocomplete="off">                  <!-- role=combobox, aria-controls, aria-expanded, aria-activedescendant -->
    <button type="button" data-part="trigger" aria-label="Show cities"></button>   <!-- optional toggle, tabindex=-1 -->
  </div>
  <div data-part="popup">                                 <!-- optional surface around the list (header, footer, messages) -->
    <div data-part="listbox">                             <!-- role=listbox, an id, the field's name; popover="manual" -->
      <div role="option" data-value="kyiv">Kyiv</div>
      <div role="option" data-value="lviv" data-keywords="lemberg">Lviv</div>
      <div data-part="separator" role="none"></div>
      <div role="group" aria-labelledby="abroad">
        <div data-part="group-label" id="abroad">Abroad</div>
        <div role="option" data-value="warsaw">Warsaw</div>
      </div>
    </div>
    <p data-part="loading" hidden>Searching…</p>
    <p data-part="empty" hidden>No cities found</p>
  </div>
</combo-box>

<!-- datalist mode: the browser's suggestions, no listbox -->
<combo-box name="fruit" free><input list="fruits"><datalist id="fruits"><option value="Apple">…</datalist></combo-box>

<!-- command palette: the list is always visible -->
<dialog closedby="any"><combo-box inline>…</combo-box></dialog>
```

No shadow template beyond the default slot, and no parts: everything is your markup.

## Files

| File | What |
|---|---|
| `schema.ts` | Props, events, commands, states, CSS variables, anatomy |
| `ComboBox.ce.vue` | Anatomy discovery, filtering and highlight (`useListbox`), keys, pointer, popup and anchoring (`useAnchor`, `useDismiss`), value, form, search, announcements (`useLiveRegion`) |

The popup's anchoring is a document-scoped rule keyed by a host state and the popup's id (`setDocumentRule(host, key, declarations, { target })` from `@ui/core`), and the input modality is `@ui/core`'s `modality()`.
| `hidden.ts` | The `hidden` values the filtering wrote, shared across mounts, to tell them from options you hid |
| `mechanics.css` | `:host { display: block }` only |

## Decisions

- **The input keeps focus.** Options are highlighted with `aria-activedescendant` and `data-highlighted`; presses in the popup (`mousedown`) and on the trigger never move focus, except on fields inside the popup.
- **Your nodes are never reordered.** Filtering hides options with `hidden` and hides groups left empty and separators while a query is active. An option you hid yourself (a `hidden` the filtering didn't write) is left out of the list until you show it. Ranking (exact, prefix, word start, inside a word, all words, fuzzy; keywords just below the label) decides which option is highlighted, not the order; arrows follow the document. Sort results in your markup (or on your server) when order matters.
- **What matches.** The label (`data-label`, `aria-label`, a `[data-part~=label]`, else the visible text without `aria-hidden`, `kbd`, icon, description, meta and shortcut parts), then `data-keywords` (split on commas and spaces) and the rest of the visible text (a description), as aliases. The label is what fills the input once chosen; `data-value` (else the label) is the value. A datalist option matches on its value, its `label` as an alias.
- **Highlight while typing.** Strict fields, `inline` lists and `aria-autocomplete="both"` highlight the best match, so Enter chooses it. A `free` field highlights nothing until the arrows move, so Enter keeps the typed text (a search box). An `inline` list always has a highlight (the first option when the query is empty).
- **Keys** (APG): ↓ opens and highlights the first option (or the chosen one), ↑ opens at the last, Alt+↓ opens without highlighting, Alt+↑ closes; arrows wrap and skip disabled options; PageUp/PageDown move by 10; Home/End move in the list once the arrows are in it, otherwise the caret; Enter chooses the highlighted option (the popup closes, `select` then `change`), or commits the text and lets the form submit; Escape closes the popup, a second Escape clears the field (both stop propagation, so a surrounding dialog stays open), and with nothing to clear it reaches the dialog; Tab chooses what the arrows reached, then moves on. IME composition is left alone.
- **Pointer:** a click on the input opens the popup (the chosen option highlighted); the mouse highlights the option under it; a click chooses; a press outside closes (`useDismiss`, touch waits for `pointerup`). The trigger toggles.
- **Commit.** Leaving the element (focus out), Enter, and a choice commit. Strict (default): empty text clears the value; text equal to an option's label (accents and case ignored) chooses it; anything else goes back to the chosen option's text. Free: the text is the value. A window losing focus only closes the popup. `change` fires on the host once per changed commit; `select` (`{ option, value }`, cancelable) fires for every choice first, and canceling it leaves the field and the value alone (command palettes run their command instead).
- **The input's own `change` and `select` events stop at the input.** Its `change` means "text edited" and its `select` means "text selected"; both would collide with the host's events of the same names. Its `input` events bubble untouched: the host never re-dispatches them.
- **Form:** `setFormValue()` runs synchronously on every commit, because Enter commits and submits in the same task. `value` on the element is the default (form reset restores it and shows its label once the input has reset itself); restore brings back the value and the text. `required` sets `valueMissing` with the browser's own message, anchored to the input, and `aria-required` on the input. Put `name` on the element, not on the input (a dev warning says so).
- **Search:** `search` (`{ query, signal }`) fires after `debounce` ms (150) of quiet typing; the previous search's signal aborts, and so does a commit. The options you render are picked up by a MutationObserver (roles, labels, values, keywords, `aria-disabled`, structure); the element's own writes are not observed.
- **Empty and loading:** `:state(empty)` and `[data-part=empty]` when a query matches nothing and `loading` is off; `:state(loading)`, `aria-busy` on the list and `[data-part=loading]` while `loading` is set. The popup shows while it has something to show: options, or one of these messages inside it. A message outside the popup shows under the field.
- **Popup:** a manual popover (the spec's `popover="manual"`; an author's own `popover` value is kept, and a light-dismissed `popover="auto"` updates `open`), shown with `showPopover({ source })` so the anchor is implicit. `useAnchor` places it (`placement` as `position-area`, flip fallbacks, `min-inline-size: anchor-size(inline)`) through a document-scoped rule, since the popup is an author node; `--transform-origin`, `--anchor-width` and `--available-height` go on the host and inherit. The field part, else the input, is the anchor; engines without implicit anchors get the inline `anchor-name` on it (§1.1). A field whose direction differs from the page's (right-to-left inside a left-to-right page, or the reverse) gets physical insets (`top: anchor(bottom); right: anchor(right)` for the default placement) instead of `position-area` (`useAnchor`'s `direction: 'auto'`): logical keywords resolve against the page's direction, and Firefox 155 misplaces such popups outright.
- **Without anchor positioning** (`:state(fallback)`): no popover; the popup is `hidden` while closed and sits in flow at `inset-block-start: 100%` of the host (`position: relative`).
- **`--list-height`:** the list's natural content height in layout pixels, measured after each filter and on resize; rects are divided by the scale the popup is drawn at, so an entrance in progress doesn't shorten it. The default skin doesn't animate the height (typing is keyboard-initiated and high-frequency, DESIGN.md), but a skin may read it.
- **Motion hooks:** `:state(instant)` is on for keyboard-initiated opening and closing, for every keystroke (results appearing or running out show and hide the popup without motion) and for a choice, and at load (nothing animates on first paint); a click on the field or trigger, and a press outside, animate. `side-*` states say where the popup ended up.
- **Announcements:** "N results" or the empty part's text (else "No results"), politely, when the count changes while typing in the focused input (focus is read from the input's own root, so it works inside another component's shadow root). English only for now.
- **Writes on author nodes:** `role` (combobox on the input; listbox on the list when missing), `aria-autocomplete` (when missing), `aria-controls`, `aria-expanded`, `aria-activedescendant`, `aria-required`, `aria-busy`, `aria-disabled` (input and trigger, while the host is disabled), the list's name (`ariaLabelledByElements` from the input's labels, or a copied `aria-labelledby`/`aria-label`), `aria-selected="true"` on the chosen option, `data-highlighted`, `id`s, `hidden` on options, groups, separators, the popup (fallback) and the messages, `tabindex="-1"` on the trigger, the inline `anchor-name` on the anchor where needed. The roles, relations and `popover` it added are removed when it unmounts; `hidden`, `aria-selected` and `data-highlighted` stay as the last state left them. Two writes outside §1.1's table: the `popover` attribute on the popup (the spec's behavior; removed on unmount) and the input's text (`value` property) when a choice or a reset changes it.
- **Datalist mode** writes no ARIA: the input is already a native combobox. The element adds the value, strict matching, `select`/`change`, `search` and `:state(empty|loading|has-value)`. A pick (one input event without `inputType`, or `insertReplacementText`) commits at once; typed text commits on the input's own `change`.
- **Disabled and read-only.** A read-only or disabled input never opens the popup, and Escape and `--clear` leave its text and value alone (Escape reaches a dialog around). `<combo-box disabled>` (or a disabled fieldset around it, which matches `:disabled`) is inert the same way and leaves the form: typing, pasting and dropping are refused (`beforeinput`), keys, clicks and commands do nothing, the popup closes, and the input and trigger get `aria-disabled="true"`. The skin styles `combo-box:disabled`. The state is read at mount and then followed through `formDisabledCallback` (`onFormDisabled`), so a fieldset that becomes disabled closes an open popup at once.

## Tests

`combo-box.test.ts` runs in both projects on all three engines: the keyboard map, ranking and filter modes, keywords, groups and separators, empty and loading, async search with abort, form value, strict and free commits, reset and required, `select`/`change` semantics, pointer, trigger, commands, inline completion, datalist, inline mode inside a modal dialog (Escape clears, then closes the dialog), announcements, anchoring (left-to-right, a right-to-left page, and a right-to-left field in a left-to-right page), `--list-height` (also while scaled), the fallback without anchor positioning (by hiding it from `CSS.supports`), read-only and disabled inputs and hosts, options you hid, announcements inside a shadow root, `formStateRestoreCallback`, a real detach and reattach (held over a macrotask) and axe.
