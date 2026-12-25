---
group: Build
title: Polyfills
summary: The newest HTML in every current browser. Each file loads only where the browser can't do it yet.
platform: dynamic import()
---

| API                    | What for                                            | Native in                            | Elsewhere |
| ---------------------- | --------------------------------------------------- | ------------------------------------ | --------- |
| `command` `commandfor` | [Commands](#commands), dialogs, sheets              | Chrome 135, Firefox 144, Safari 26.2 | 1.9 kB    |
| `closedby`             | [Dialog](#dialog) that closes on a press outside    | Chrome 134, Firefox 141, Safari 27.3 | 1.9 kB    |
| `focusgroup`           | Arrow keys in [menus](#menu) and [tabs](#tab-group) | Chrome 150                           | 3.9 kB    |
| `interestfor`          | [Hints](#hint)                                      | Chrome 142                           | 5.2 kB    |

They come with the package, there is nothing to install or to call. When you need to wait for them:

```js
import { ready } from 'webui.dev/polyfills'
await ready
```

Some new CSS has no polyfill. There the page loses a detail, not a function: a select opens the system list, a reel has no dots, a details opens without sliding.
