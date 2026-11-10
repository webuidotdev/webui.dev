---
title: Confirm dialog
description: A promise-based confirm() on one reusable modal dialog. Await it and get true or false; Cancel, Escape and the back gesture all mean no.
---

`window.confirm()` blocks the page, can't be styled or translated, and some browsers suppress it. This pattern keeps one `<dialog>` in the page and fills it for each question: `await confirmAction({ title, message, confirm })` resolves `true` only for the confirm button. Focus starts on Cancel and goes back to the button that asked.

::demo{pattern="confirm-dialog"}
::

## Built from

- A modal `<dialog role="alertdialog">` with `closedby="closerequest"`: Escape and the back gesture close it, a press outside doesn't.
- A `method="dialog"` form: the confirm button submits with `value="confirm"`, which becomes `returnValue`; Cancel sends a close request with `command="request-close"`.
- A small module that writes the texts with `textContent`, opens the dialog and resolves on `close`. Questions asked while one is open wait their turn.

## The code

```sh
npx webui.dev add confirm-dialog
```

```js
import { confirmAction } from '/ui/confirm-dialog/confirm-dialog.js'

if (await confirmAction({ title: 'Delete this project?', message: 'Its 12 files go too.', confirm: 'Delete project', tone: 'danger' })) {
  deleteProject()
}
```

## When to use it

Only for actions that can't be undone, lose data, or cost money. Where the action can be reversed, act at once and offer Undo in a toast instead: a confirmation people answer all day stops being read. Name the confirm button for the action ("Delete project"), never "OK".
