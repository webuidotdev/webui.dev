---
title: Sound
summary: Short tones for presses, switches and errors. Silent until your CSS gives them a volume.
for: Let a press be heard
is: --sound: 0.1
also: haptics, vibration
platform: Web Audio, vibration
---

```html demo
<div class="row" style="--sound: 0.1; --haptics: 1">
  <button>Press me</button>
  <label><input type="checkbox" role="switch"> And me</label>
</div>
```

| Property    |                                                            |
| ----------- | ---------------------------------------------------------- |
| `--sound`   | Volume from `0` to `1`, `0.1` is quiet. The default is `0` |
| `--haptics` | `1` adds a short vibration on phones that allow it         |

It is CSS, so one part of a page can be silent, and a user's setting is one line. The tones are made in the browser, there are no files. Only what a person does makes a sound, never a script or an agent.

```js
import { play, tones } from 'webui.dev'

tones.sent = [500, 1200, 120] // from Hz, to Hz, milliseconds
play('sent', button)
```
