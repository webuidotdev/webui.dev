# select-picker

A native `<select>` that becomes a customizable picker everywhere: the browser's own where it supports `appearance: base-select`, an accessible fallback picker built from the same options elsewhere. User docs live in `apps/website/content/elements/select-picker.md`; the behavior spec is `docs/specs/select-picker.md`.

- **APG pattern:** native select semantics; the fallback is the [select-only combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/examples/combobox-select-only/)
- **Headless pattern:** B, enhance native children (docs/plan.md §3.2)
- **Status:** experimental

## Anatomy

```html
<label for="country">Country</label>
<select-picker>
  <select id="country" name="country" required>
    <button><selectedcontent></selectedcontent></button>   <!-- the customizable select's trigger; added when missing -->
    <option value="" disabled selected>Choose a country</option>   <!-- a placeholder: what --clear selects -->
    <option value="ua"><span data-part="icon" aria-hidden="true">…</span> Ukraine</option>
    <hr>
    <optgroup label="Asia"><legend>Asia</legend> … </optgroup>
  </select>
</select-picker>
```

Shadow template: `part="trigger"` (a `button` with `role="combobox"`, holding `part="value"`, a visually hidden value text and `part="picker-icon"`), `part="listbox"` (`popover="auto"`, `role="listbox"`), then the default slot. The trigger and the listbox are `display: none` unless `:state(fallback)` is on.

## Paths

| Path | When | What the element does |
|---|---|---|
| `native` | the engine supports `appearance: base-select`, on fine pointers (or `native-on-touch="false"`) | The skin applies `base-select`. The element re-clones `<selectedcontent>` after the selected option's content changes, re-adds `<button><selectedcontent>` when a framework stripped it, fills in `<selectedcontent>` when WebKit's parser leaves it empty for a disabled placeholder, and tracks `:state(open)`, `:state(instant)` and `:state(above)` for the skin. |
| `fallback` | no `base-select` (Firefox, older engines), on fine pointers (or `native-on-touch="false"`) | `fallback.ts`, loaded only here, renders an APG select-only combobox from the same options inside the shadow root. |
| none | coarse pointers with `native-on-touch` (default), `multiple` or `size > 1`, forced colors | The select stays the classic control with the operating system's picker. |

## Files

| File | What |
|---|---|
| `schema.ts` | The schema: props, commands, states, parts, the shadow template and the anatomy |
| `SelectPicker.ce.vue` | Path choice, the native path, commands, `loading`/`empty`, SSR hardening |
| `fallback.ts` | The fallback combobox (lazy chunk); delete it when every engine ships the customizable select |
| `mechanics.css` | Hides the fallback nodes off its path, hides the select visually on it, anchors the listbox |

## Decisions

- **The select is always the form control.** The element never calls `setFormValue()` and never dispatches events of its own. A fallback choice sets `select.selectedIndex` and dispatches native `input` (bubbles, composed) and `change` (bubbles) from the select, once per choice; choosing the chosen option fires nothing. Validation, reset, `:user-invalid`, `FormData` and autofill stay native.
- **The hidden select** (fallback) is `position: absolute; clip-path: inset(50%)`, never `display: none`, so it keeps its form data and the browser can still focus it for a validation bubble. It gets `tabindex="-1"` and `aria-hidden="true"` (restored on unmount); any focus it receives (a label click, a validation message, `select.focus()`) moves to the trigger.
- **Names.** The trigger and the listbox take the select's labels through `ariaLabelledByElements`, or its `aria-labelledby` / `aria-label`; `aria-describedby`, `aria-description`, `required`, `disabled` (also from a disabled fieldset) and `aria-invalid`/`:user-invalid` are mirrored. Engines without element reflection get the label text as `aria-label`.
- **Cloned content is sanitized:** no scripts, styles, frames, comments, ids, IDREFs, inline handlers, `popover`/command attributes; focusable descendants get `tabindex="-1"`. `data-part` names become part names (`value-` prefixed in the trigger), because page styles and classes don't reach the shadow root: skins style rich content through `::part(icon | avatar | text | description | meta)`.
- **The option's name** (the combobox's value and the typeahead key) is `aria-label`, the `label` attribute, else the text without `aria-hidden` decoration, with image `alt`s. Write option text that reads well without its markup: the classic select (touch, forced colors) shows only the text, `aria-hidden` included. Decorative letters go in CSS: avatars take `data-initials`, which the skin draws. The `label` attribute is no way out: Chromium's customizable select renders a labelled option's label instead of its content.
- **Keyboard** follows the APG select-only combobox: arrows open without choosing and stop at the ends, Home/End, PageUp/PageDown (10), Enter/Space/Alt+ArrowUp choose, Tab chooses only what the keys moved to since opening (otherwise it closes and leaves the value alone, as the customizable select does, so browsing never answers a required field) and moves on, Escape closes (and stops, so a surrounding dialog stays open), typeahead through `useTypeahead` (disabled options skipped). A printable key on the closed combobox opens on the first match.
- **Pointer:** a mouse opens on press and supports press-drag-release; touch and pens open on click, so scrolling never opens it. Hovering highlights; a press in the listbox never takes focus from the trigger, and a press on the trigger never moves focus itself (Safari would blur the button), so losing focus always closes: to another control, to nothing (`blur()`, an iframe) or to another window. On the native path, the option under the pointer takes focus (WebKit doesn't do it itself), so the pointer and the keys share one highlight.
- **Anchoring** is implicit (`showPopover({ source: trigger })`, and `position-anchor: --trigger` inside the shadow tree, where both names live). `placement` becomes `position-area` with `self-` logical keywords, so a right-to-left section opens on the correct side. The try order is computed when it opens: the placement side, the flip, then the roomier side shrunk to fit. Firefox (155) misplaces anchored boxes inside a right-to-left section of a left-to-right page; when the listbox lands clear of its trigger, it is centered instead.
- **Motion hooks:** `:state(instant)` is on for keyboard-initiated opening (on the field, or a `--open` invoker pressed with the keyboard) and for a choice, so the skin skips the transition; a press outside the open native picker turns it off, so that light dismiss animates. `--transform-origin` (fallback) is the trigger's center on the listbox's facing edge. On the native path, `:state(above)` says the browser flipped the picker above the field; a ResizeObserver on the options reports it after layout and before the first paint, so the skin's `transform-origin: bottom` applies from the first frame. (Anchored container queries can't do it: they style the picker's descendants, never the picker.)
- **Skin rule:** never list `::picker(select)`, `::picker-icon` or `::checkmark` with `::part()` selectors in one selector list. Firefox drops the whole rule, fallback half included.
- **Closing the native picker** (`--close`, `--clear`) has no API: one style resolution with `appearance: auto` closes it in Chromium and WebKit without painting a frame.
- **`--open`** calls `showPicker()`; Safari throws there (no `showPicker()` for select, or no user activation), so it focuses the select instead. On the fallback path it focuses the trigger first: keys reach the listbox only through the trigger (`aria-activedescendant`).
- **`--clear`** selects the empty-value option (`value=""`) or none, firing `input` and `change` like a choice; nothing when already clear. A clear button inside the element hands focus back to the control.
- **Programmatic selection** (`select.value = …`, `option.selected`) fires no event and mutates nothing: one set of document listeners, installed while any fallback picker exists, re-reads the selection after any interaction, and a shared 200 ms poll (one comparison per picker, visible pages only) catches changes from timers, fetches and sockets. Patching `value`/`selected` on the author's nodes would catch them at once, but it is not a write §1.1 allows.
- **Loading:** `aria-busy` goes on the select (native path) and, on the fallback path, on the combobox and the listbox, where people meet it.
- **Writes on author nodes:** `aria-busy` on the select while `loading` (an author's own value is left alone); on the fallback path `tabindex="-1"` and `aria-hidden="true"` on the select and `tabindex="-1"` on its own `<button>` children, all restored; the `<button><selectedcontent>` of the SSR hardening and its content. Never `class` or `style`.
- **Out of scope:** filtering, multi-select, creatable and interactive options: `combo-box`.

## Tests

`select-picker.test.ts` runs in both projects on all three engines. The native suite runs where `appearance: base-select` exists (Chromium, WebKit) and applies `base-select` itself where it needs the customizable picker, since tests never load skins. The fallback suite runs everywhere by hiding `base-select` from `CSS.supports` before the element mounts. Coarse pointers are simulated by stubbing `matchMedia`.
