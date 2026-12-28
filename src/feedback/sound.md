---
title: Sound
summary: Buttons, switches and sliders sound like real keys, a little different every time. Silent until your CSS says how loud.
for: Let a press be heard
is: --sound: 0.3
also: audio, click, haptics, vibration
platform: Web Audio, user activation, vibration
touch: Tap
cursor: Press and let go, two halves of one sound
keyboard: Space, Enter and arrows sound the same
knobs: --sound 0 1 0.05 "" 0.3; --sound-pitch 0.5 2 0.05 "" 1
---

```html demo
<div class="stack" style="--sound: 0.3; gap: 1.25rem; inline-size: min(22rem, 100%)">
  <label><input type="checkbox" role="switch"> Window seat</label>
  <label class="field">Bags <input type="range" max="8" value="2"></label>
  <div class="row">
    <button class="solid">Buy a ticket</button>
    <button>Back</button>
  </div>
</div>
```

| Property | |
| --- | --- |
| `--sound` | How loud, from `0` to `1`. The default is `0`, and `0.3` is a good start |
| `--sound-press` | A button, a link, a `<summary>`: one half when it goes down, the other when it comes up |
| `--sound-on` `--sound-off` | A checkbox, a radio, a switch, a button with `aria-pressed` |
| `--sound-tick` | One step further: a slider with up to 40 steps, the next tab, a row in its new place, a menu item under the finger |
| `--sound-error` | A form that can't be sent yet |
| `--sound-pitch` | `1.3` is a smaller key, `0.8` a bigger one |
| `--haptics` | `1` adds a short vibration on phones that allow it |

It is CSS, so it goes where the look goes. One part of a page can be louder, another one silent, and a theme brings its own sounds:

```css
.ui { --sound: 0.3 }
.sm { --sound-pitch: 1.2 }
.danger { --sound-press: url(/sounds/latch.mp3) }
video ~ button { --sound: 0 }
nav a { --sound-press: none }
```

## Your own recording

A real key never sounds the same twice, so a good recording has the same press several times. The library plays any of them but the last one. The file is one second of silence, and then one press a second:

| Second | |
| --- | --- |
| `0` | Silence. It says that the file has several takes |
| `1.0` | The way down |
| `1.2` | The way up |
| `2.0`, `2.2` | The same press again, and so on, as many as you like |

A file that starts with the sound at once is played as it is. The sounds you hear here, and 50 more in the same layout, are from [Button Sounds](https://buttons.joshwcomeau.com) by Josh W. Comeau, recorded from keyboards, mice and switches under the MIT license. Take a file from there, put it next to yours and name it in your CSS.

For a moment of your own app, name the sound yourself:

```css
.ui { --sound-sent: url(/sounds/sent.mp3) }
```

```js
import { play } from 'webui.dev'

play('sent', button) // as loud as this button is
```

## Doing it right

- **Let people switch it off.** There is no system setting for it as there is for motion, so put a switch into your app. It needs no script to work, only to be remembered:

```css
body:has(#sounds:checked) { --sound: 0.3 }
```

- **Never sound alone.** What is heard is also seen, or said by a screen reader. Many people have the sound off.
- **Only for a person.** A script or an agent that presses a button is silent. A finger that only scrolls is silent too.
- **In time or not at all.** The recordings load when the page has a volume, {{feedback/sound/player.js}} of script and {{feedback/sound/recordings.js}} of sound. A page without `--sound` downloads neither. Set `--sound` on `body` or above it: a volume or a file set deeper loads when the hand comes near, and on a phone the first touch stays silent.
- **Polite.** On an iPhone it follows the silent switch and doesn't stop the music.
