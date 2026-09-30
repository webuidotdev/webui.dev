# `<select-picker>` — native customizable select, everywhere

Wave 1 · pattern B (enhance native children) · flagship ★. Plan §6.3.

## Anatomy
```html
<label for="country">Country</label>
<select-picker>
  <select id="country" name="country">
    <button><selectedcontent></selectedcontent></button>
    <option value="" disabled selected>Choose a country</option>
    <option value="ua"><img src="/flags/ua.svg" alt=""> Ukraine</option>
    <optgroup><legend>Europe</legend> … </optgroup>
  </select>
</select-picker>
```

## Behavior
- **Native path (Chrome 135+, Safari 27):** the skin applies `appearance: base-select` to the select and `::picker(select)` under `@supports (appearance: base-select)`. The element adds only:
  - re-syncing `<selectedcontent>` after option mutations (a MutationObserver on the options; it is a one-time clone);
  - `--clear` (reset to the placeholder or empty option, firing native `input`/`change`);
  - `:state(loading)` / `:state(empty)` for async options (`loading` attribute);
  - SSR/hydration hardening (re-create `<button><selectedcontent>` if a framework stripped it).
  - **Closing the picker** (`--close`, `--clear`): no platform API closes an open customizable picker (`showPicker()` opens it; there is no `hidePicker()`). The element forces one style resolution with `appearance: auto` on the select (an adopted `::slotted(select)` rule, read back with `getComputedStyle`, then removed), which closes the picker in Chromium and WebKit without painting a frame. Replace this with the platform API once one exists.
- **Fallback path (Firefox, older engines) 🧩:**
  - Render an APG select-only combobox from the same options: a `part="trigger"` button in the shadow template (label mirrors the selected option's content, cloned safely), plus an anchored `part="listbox"` popover (`popover="auto"`) rendering option clones with `role=option`.
  - Typeahead, arrows, Home/End, Enter/Space select, Esc closes, focus returns.
  - The native `<select>` stays in light DOM, visually hidden but form-participating (a visually hidden technique, NOT `display: none`), as the form value source. Changing the value sets `select.value` and dispatches native `input` + `change` events from the select (**one** change per selection).
  - Label association: the author's `<label for>` points to the select. In the fallback the trigger gets its name via `ariaLabelledByElements` = the select's labels.
- **Touch (coarse pointers):** by default keep the native OS picker (`native-on-touch`, default true). On the native path under `(pointer: coarse)`, the skin does not apply base-select; in the fallback path, the element doesn't enhance on coarse pointers.
- **Out of scope:** filtering and search, multi-select chips, interactive options. Use `combo-box` for those.

## API
- **Attributes:** `native-on-touch` (Boolean, default true), `loading` (Boolean), `placement` (fallback picker placement).
- **Commands:** `--clear`, `--open`, `--close`.
- **States:** `open`, `native` (base-select active), `fallback`, `loading`, `empty`.
- **Parts (fallback only):** `trigger`, `listbox`, `option`.
- **Events:** none beyond the native select's `input`/`change` (never re-dispatched).

## Motion
Picker 150–250 ms `scale(0.95)` + opacity from the trigger (`--transform-origin`), `--ease-out`. Selecting closes without extra animation.

## Platform
- Features: `customizable-select` 🔮 (Chrome 135, Safari 27; fallback 🧩), `selectedcontent`, `popover` 🆕, `anchor-positioning` 🆕.
- Guides: animated-select-picker, branded-select-styling, rich-media-picker, custom-select-picker-layouts, select-menu-interaction.
- Pitfalls: `<selectedcontent>` duplicates ids, the author's `<button>` is inert, and the select no longer sizes itself to its longest option. Write option text that reads well without markup.

## Tests
- The native path: the value changes via keyboard.
- The fallback path (force it with an attribute or the polyfill project): open, typeahead, select; the form submit contains the value; exactly one `change` event.
- `--clear`.
- Option mutations re-sync the selected content.
- The label names the trigger.
- axe passes on both paths.

## Docs demos
Rich options (avatars, flags, descriptions), grouped options, placeholder + clear, async loading state, native-on-touch toggle, form submit demo.

## Patterns
`rich-select`.
