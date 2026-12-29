---
title: Toast
summary: A short message that goes away by itself. It waits while you point at it, and you can throw it aside.
for: Say it is done, and offer to undo it
is: <toast-region>
also: notification, snackbar, alert
platform: popover="manual", ariaNotify(), template, scroll snap
touch: Swipe it away
cursor: Drag it away, rest on it to keep it
keyboard: F6 to its button and back
default: A popover that goes away after 6 seconds. It sets `popover="manual"` itself
yours: `--toast-duration: 10s`
clash: A second region on the page: `undo` on a form asks in the first one
---

```html demo
<div class="card row" style="max-inline-size: 22rem">
  <span class="grow"><strong>Ticket 2041</strong><br><small class="muted">Uno to Naoshima, 9:22</small></span>
  <button class="solid" command="--toast" commandfor="messages" value="Ticket saved to your phone">Save</button>
</div>
<toast-region id="messages" aria-label="Notifications">
  <template>
    <p></p>
    <button class="icon plain" aria-label="Close">✕</button>
  </template>
</toast-region>
```

Put one region on a page. Its `<template>` is the toast: your words, your buttons, in your language. The message goes into the first `<p>`.

```js
const region = document.querySelector('toast-region')
const answer = await region.show('Ticket returned', 'undo')
if (answer === 'undo') restore()
```

|                     |                                                                                                     |
| ------------------- | --------------------------------------------------------------------------------------------------- |
| `--toast`           | Command, `value` is the message                                                                     |
| `show(text, name?)` | Resolves with the `value` of the pressed button, or an empty string. `name` picks `<template name>` |
| `--toast-duration`  | `6s`. Hover and focus pause it, and so does another tab or window                                                    |

Several lie in a stack with the newest in front. Point at it or tab to it, and they part. The region is an ordinary fixed box, so a page with a bar at the bottom lifts it in its own CSS: `toast-region { bottom: 4rem }`.

It is announced to screen readers without moving the focus. F6 goes to the button of the newest one, and again back to where the person was. After a press on Undo the focus goes back there by itself. When a drawer is open, the toast moves into it, so pressing Undo doesn't close the drawer.
