---
title: Check
summary: Tells you in the console which words don't go together. For development only.
for: Find words that contradict each other
is: webui.dev/build/check
also: lint, warnings, development
platform: MutationObserver
---

```js
if (import.meta.env.DEV) import('webui.dev/build/check')
```

`<button class="solid plain">` is fine HTML, but it has two looks, and one of them wins without a sign. With this import the console names the element and says what to leave out:

```
webui.dev: <button class="solid plain"> has two looks. Keep one of solid, soft and plain.
```

It knows the pairs that each page lists under "Not together", and looks again when the page changes. Nothing in the library imports it, so nobody who visits your site downloads it.
