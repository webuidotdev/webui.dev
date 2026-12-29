---
title: Form
summary: Sends without a reload, shows the result at once, can be undone, and keeps a draft. Four attributes.
for: Send it all, and take it back
is: <form async undo>
also: validation, error, draft, optimistic, undo
platform: FormData, fetch, localStorage, aria-errormessage
touch: Tap Send
cursor: Click
keyboard: Enter
default: Nothing: a form is the browser's until you add a word
values: `async`, `optimistic="remove"`, `undo="Message"` and `autosave`, together or alone
clash: `undo` without a [toast](/swipe/toast) region on the page: nobody asks, and it is sent at once; `confirm` on its button
---

```html demo
<ul class="card" style="max-inline-size: 28rem">
  <li>
    <span class="grow">Uno to Naoshima, 9:22</span>
    <form method="post" action="/tickets/1/return" optimistic="remove" undo="Ticket returned">
      <button class="sm">Return</button>
    </form>
  </li>
  <li>
    <span class="grow">Naoshima to Uno, 17:02</span>
    <form method="post" action="/tickets/2/return" optimistic="remove" undo="Ticket returned">
      <button class="sm">Return</button>
    </form>
  </li>
</ul>
<toast-region aria-label="Notifications">
  <template name="undo">
    <p></p>
    <button class="plain" value="undo">Undo</button>
  </template>
</toast-region>
```

| Attribute             | On `<form>`                                                                       |
| --------------------- | --------------------------------------------------------------------------------- |
| `async`               | Sent with `fetch`. The form and the button are `aria-busy` until the answer       |
| `optimistic="remove"` | The row around the button goes at once, and comes back if the request fails       |
| `undo="Message"`      | A [toast](/swipe/toast) with your undo button. The request waits until it closes |
| `autosave`            | A draft on this device. It comes back on the next visit and goes after sending    |

| Event         | When               | `detail`                              |
| ------------- | ------------------ | ------------------------------------- |
| `actionstart` | The user submitted | `body`                                |
| `actionend`   | The answer came    | `ok`, `response`, `error`, `undone`   |
| `autosave`    | The draft changed  | `state`: `saved`, `restored` or empty |

## Draft

```html demo
<form id="review" autosave class="stack" style="max-inline-size: 24rem">
  <label class="field">Your review
    <textarea name="text" placeholder="Type, then reload the page"></textarea>
  </label>
  <button type="reset" class="plain">Clear</button>
</form>
```

Passwords, card numbers, one-time codes and files are never kept.
