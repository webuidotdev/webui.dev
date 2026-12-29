---
title: Combo box
summary: Type to filter, or open and choose. An input with a datalist, the way Open UI describes it.
for: Find one in a long list
is: <input list="ports">
also: autocomplete, search, select
platform: datalist as a popover, aria-activedescendant, anchor-size()
touch: Type, tap one
cursor: Type, click one
keyboard: Type, arrows, Enter, Escape
default: `search="includes"`
values: `includes` or `startswith`
yours: `<p part="empty">`, what it says when nothing fits
---

```html demo
<label class="field" style="max-inline-size: 22rem">Port
  <input list="ports" name="port" placeholder="Where from?">
  <datalist id="ports">
    <option>Uno</option>
    <option>Takamatsu</option>
    <option>Miyanoura</option>
    <option>Honmura</option>
    <option>Inujima</option>
    <option>Teshima</option>
    <p part="empty">No ferry goes there</p>
  </datalist>
</label>
```

| Attribute             | On        | What it does                                                    |
| --------------------- | --------- | --------------------------------------------------------------- |
| `list="id"`           | the input | The `<datalist>` with the options                               |
| `search="startswith"` | the input | Filters from the start of the option. `includes` is the default |
| `part="empty"`        | in the list | What it says when nothing fits. Without it the list closes      |

Letters are compared the way people read them: `sao` finds São Paulo and `lodz` finds Łódź.

Options may come from a server: put new ones into the `<datalist>` when `input` fires, and the open list follows.

An option can hold more than text: `<option value="KIX">Osaka <small>KIX</small></option>`. The input stays an ordinary one, any text is allowed, and it is sent with the form.

[The proposal](https://open-ui.org/components/combobox.explainer) will bring this to browsers with the same markup.
