---
title: Commands
summary: What a button does to another element, written on the button. No listeners, no wrapper elements.
for: Let a button act on something else
is: command="--copy"
also: copy, share, stepper, show password, invoker
platform: command and commandfor, clipboard, share
touch: Tap, hold + to go on
cursor: Click, hold + to go on
keyboard: Enter or Space
---

```html demo
<div class="stack" style="max-inline-size: 22rem">
  <div class="row">
    <input class="grow" id="invite" value="https://studio.example/join/8fk2" aria-label="Invite link" readonly>
    <button command="--copy" commandfor="invite">Copy<span part="done">Copied</span></button>
  </div>
  <div class="stepper">
    <button command="--step-down" commandfor="people" aria-label="Fewer">−</button>
    <input id="people" type="number" value="2" min="1" max="9" aria-label="People">
    <button command="--step-up" commandfor="people" aria-label="More">+</button>
  </div>
</div>
```

`commandfor` names the target, `command` says what to do, `value` is the argument.

| Command                              | Does                                    | `value`                |
| ------------------------------------ | --------------------------------------- | ---------------------- |
| `--copy`                             | Copies the target's text or value       | Text to copy instead   |
| `--share`                            | Opens the system share sheet, or copies | Text or a link instead |
| `--step-up` `--step-down`            | Changes a number, a date or a range     | How many steps         |
| `--clear`                            | Empties a field                         |                        |
| `--toggle-password`                  | Shows a password, and hides it again    |                        |
| `--show-picker`                      | Opens a date, color or file picker      |                        |
| `--next` `--previous`                | Moves a reel by a screenful             |                        |
| `--scroll-into-view`                 | Scrolls to the target                   |                        |
| `--toggle-fullscreen` `--play-pause` | For video and audio                     |                        |

The browser's own `show-modal`, `close`, `toggle-popover` and the rest work next to them. Hold a stepper button, and it goes on. After a command the button has `command-state="done"` or `"failed"` for two seconds, and `<span part="done">` inside it takes the place of the label.

## Your own

```js
import { commands } from 'webui.dev'

commands.set('--like', (target, value, button) => target.classList.toggle('liked'))
```
