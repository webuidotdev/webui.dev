---
title: Grid
summary: A table you move around with arrows. Fill in cells, or open rows.
for: Fill in a table without a mouse
is: table role="grid"
also: data grid, spreadsheet, tree grid, treegrid
platform: table, input
touch: Tap a cell
cursor: Click a cell
keyboard: Arrows, Enter or a letter to write, Escape
default: Arrows go from cell to cell
values: `role="grid"`, or `role="treegrid"` for rows that open
clash: A table that is only read. It stays `<table>`
---

```html demo
<div class="card scroll" style="padding: 0">
  <table role="grid" aria-label="Costs of the trip">
    <thead><tr><th>What</th><th>Days</th><th>Price, €</th></tr></thead>
    <tbody>
      <tr><th scope="row">Ferry</th><td><input aria-label="Days, ferry" value="2" inputmode="numeric" size="3"></td><td><input aria-label="Price, ferry" value="18" inputmode="numeric" size="4"></td></tr>
      <tr><th scope="row">Bicycle</th><td><input aria-label="Days, bicycle" value="3" inputmode="numeric" size="3"></td><td><input aria-label="Price, bicycle" value="12" inputmode="numeric" size="4"></td></tr>
      <tr><th scope="row">Guest house</th><td><input aria-label="Days, guest house" value="3" inputmode="numeric" size="3"></td><td><input aria-label="Price, guest house" value="95" inputmode="numeric" size="4"></td></tr>
    </tbody>
  </table>
</div>
```

It is one stop for Tab, however large it is, and arrows go from cell to cell. A letter starts writing over what is there, Enter opens it with everything selected, F2 puts the caret at the end. Enter again goes to the cell below, Escape brings the old value back.

With one button or link in a cell the arrows go straight to it, with several Enter goes in. A press of a mouse or a finger lands in the field at once, as in any table.

Take it only for a table that people work in. A table to read stays `<table>`: a screen reader has its own keys for that, and this role turns them off.

## Rows that open

`role="treegrid"` is a table whose rows lie inside one another. `aria-level` says how deep, `aria-expanded` that a row opens, and rows that are closed from the start have `hidden`.

```html demo
<div class="card scroll" style="padding: 0">
  <table role="treegrid" aria-label="Budget by island">
    <thead><tr><th>Place</th><th>Days</th><th>€</th></tr></thead>
    <tbody>
      <tr aria-level="1" aria-expanded="true"><td>Naoshima</td><td>2</td><td>240</td></tr>
      <tr aria-level="2"><td>Museums</td><td>1</td><td>60</td></tr>
      <tr aria-level="2"><td>Guest house</td><td>2</td><td>180</td></tr>
      <tr aria-level="1" aria-expanded="false"><td>Teshima</td><td>1</td><td>75</td></tr>
      <tr aria-level="2" hidden><td>Bicycle</td><td>1</td><td>15</td></tr>
      <tr aria-level="2" hidden><td>Art museum</td><td>1</td><td>60</td></tr>
    </tbody>
  </table>
</div>
```

| Attribute          | On       | What it does                                    |
| ------------------ | -------- | ----------------------------------------------- |
| `role="grid"`      | `<table>` | Arrows between cells                           |
| `role="treegrid"`  | `<table>` | Arrows between rows and cells, rows open       |
| `aria-level`       | `<tr>`   | How deep the row lies, from 1                   |
| `aria-expanded`    | `<tr>`   | The row opens, `true` or `false` right now      |
| `toggle`           |          | Event from the row, `newState` is `open` or `closed` |

Here arrows go from row to row. The right one opens a row, then goes to its cells, the left one goes back. Shift+Space presses the checkbox of a row.
