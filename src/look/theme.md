---
title: Theme
summary: One hue, one radius, one depth. Every color, shadow and corner in the library is computed from them.
for: Change every color and corner at once
is: --hue: 281
also: colors, dark mode, tokens, radius
platform: oklch(), light-dark(), color-mix(), cascade layers
knobs: --hue 0 360 1 "" 281; --chroma 0 0.24 0.01 "" 0.21; --radius 0 1.5 0.05 rem 0.75; --size 2 3.25 0.05 rem 2.5; --depth 0 2 0.1 "" 1
---

```html demo
<section class="ui card stack" style="max-inline-size: 22rem">
  <div class="row">
    <span class="avatar">MC</span>
    <div class="grow">
      <strong>Maya Chen</strong><br>
      <small class="muted">Wants to join Studio</small>
    </div>
    <span class="badge dot success">Online</span>
  </div>
  <label class="field">Role
    <select>
      <option>Editor</option>
      <option>Viewer</option>
    </select>
  </label>
  <label><input type="checkbox" role="switch" checked> Can invite others</label>
  <div class="row">
    <button class="solid grow">Approve</button>
    <button class="grow">Decline</button>
  </div>
</section>
```

Put `class="ui"` on `<body>`, or on the one part of a page the library should style. Nothing outside it changes. Set the inputs there, or on `:root`. An element inside with its own `class="ui"` and its own `--hue` is a new theme.

## Inputs

| Property           | Default      | What it changes                                          |
| ------------------ | ------------ | -------------------------------------------------------- |
| `--hue`            | `281`        | The accent, and a trace of it in every gray              |
| `--chroma`         | `0.21`       | How colorful the accent is. `0` is gray                  |
| `--radius`         | `0.75rem`    | Corners. Cards and dialogs use a multiple of it          |
| `--size`           | `2.5rem`     | Height of a control. Never below 44 px on a touch screen |
| `--space`          | `1rem`       | Padding of cards and sheets                              |
| `--depth`          | `1`          | Strength of shadows. `0` is flat                         |
| `--font`, `--mono` | system fonts | Text and code                                            |

## Tokens

Use them in your own CSS, so your parts follow the theme too.

| Token                                        | For                                                         |
| -------------------------------------------- | ----------------------------------------------------------- |
| `--bg` `--surface` `--float` `--sunken`      | The page, a card, a layer above, a track or a field         |
| `--text` `--muted` `--line`                  | Text, quieter text, a separator                             |
| `--solid` `--on-solid` `--tint` `--soft`     | The tone: a fill, text on it, colored text, a pale fill     |
| `--raise-1` `--raise-2` `--raise-3` `--sink` | Shadows: a key, a card, a layer, and a hollow               |
| `--fast` `--slow` `--spring`                 | Motion. Both durations are `0s` when the user asks for less |

## Tones

`danger`, `success`, `warning`, `accent` and `neutral` change the tone of an element and everything in it. A tone of your own is one line: `.gold { --tone: 85 }` together with `class="accent gold"`.

## Light and dark

The theme follows the system. `class="dark"` or `class="light"` fixes it for one part of the page.
