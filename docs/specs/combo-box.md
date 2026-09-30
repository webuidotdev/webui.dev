# `<combo-box>` — autocomplete, search, command palette

Wave 2 · pattern B. Plan §6.6.

## Anatomy
```html
<label for="city">City</label>
<combo-box name="city" filter="startswith">
  <input id="city" placeholder="Start typing">
  <div data-part="listbox">
    <div role="option" data-value="kyiv">Kyiv</div>
    <div role="option" data-value="lviv" data-keywords="lemberg">Lviv</div>
    <div role="group" aria-label="Recent">…</div>
  </div>
  <p data-part="empty">No results</p>
</combo-box>

<!-- simplest: native datalist (text only; works without JS) -->
<combo-box><input list="fruits"><datalist id="fruits"><option value="Apple">…</datalist></combo-box>

<!-- command palette -->
<dialog id="palette" closedby="any"><combo-box inline>…</combo-box></dialog>
```

## Behavior (APG combobox with listbox popup)
- The input gets `role=combobox`, `aria-autocomplete` (`list` | `both`), `aria-expanded`, `aria-controls` = listbox id, and `aria-activedescendant`. The listbox part gets `role=listbox` and an id.
- **Popup** (default): the listbox becomes `popover="manual"`, anchored to the input (`useAnchor`) and matching its width.
- **`inline` mode:** the list is always visible (command palette).
- **Keys:**
  - ↓ opens and moves, ↑ moves, Alt+↓ opens without moving;
  - Enter accepts the active option; Esc closes, then clears on a second Esc;
  - Home/End in the list (when the list is active), Tab accepts (optional).
- **Filtering** (`useListbox`): `filter="contains|startswith|fuzzy|none"`, ranked, with `data-keywords` aliases. Non-matching options get `hidden` (an allowed attribute); empty groups are hidden.
- **Ranking picks the highlight, never the DOM order.** The best match (exact, prefix, word start, inside a word, all words, fuzzy; keywords just below the label) is the option highlighted while typing, so Enter chooses it. The element never reorders your nodes, and the arrows follow the document. Sort results in your markup, or on your server, when order matters.
- `[data-part=empty]` shows when there are no results; `:state(loading)` when `loading` is set.
- **Async:** the `search` event (`detail: { query, signal }`) is debounced (150 ms). The app replaces the options, and the element re-reads them via MutationObserver.
- **Value** (form-associated via ElementInternals, `name` on the host):
  - `value` = the selected option's `data-value` (or text);
  - `strict` (default true) requires a match; `free` allows any text.
  - While typing, the native input's own `input` events bubble; the host never re-dispatches them. On commit the host fires `change` once, plus `select` (`detail: { option, value }`).
- **Datalist:** reads the options from the datalist (text only). No element-rendered UI beyond `aria-*`.
- **Live region:** announces the results count ("5 results") politely after filtering.

## API
- **Attributes/props:** `name`, `value`, `filter`, `inline`, `strict`/`free`, `loading`, `placement`, `open`.
- **Events:** `search`, `select`, `change` (host, on commit).
- **Commands:** `--open`, `--close`, `--clear`.
- **States:** `open`, `loading`, `empty`, `inline`, `has-value`.

## Tests
- The APG keyboard map.
- Filtering modes and keywords.
- Async search with abort.
- Form value + reset.
- Datalist mode.
- Inline mode inside a dialog (command palette).
- Announcements.
- axe passes.

## Docs demos
Autocomplete, async search (fake API), searchable select (strict), command palette with groups and nested pages (⌘K via hotkeys, no animation), datalist minimal.

## Patterns
`autocomplete`, `async-search`, `searchable-select`, `command-palette`.
