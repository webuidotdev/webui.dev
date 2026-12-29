---
title: Polyfills
summary: The newest HTML in every current browser. Each file loads only where the browser can't do it yet.
for: New HTML in every browser
is: await ready
platform: dynamic import()
---

| API                    | What for                                            | Native in                            | Elsewhere |
| ---------------------- | --------------------------------------------------- | ------------------------------------ | --------- |
| `command` `commandfor` | [Commands](/press/command), dialogs, drawers             | Chrome 135, Firefox 144, Safari 26.2 | {{command.js}}    |
| `closedby`             | [Dialog](/press/dialog) that closes on a press outside    | Chrome 134, Firefox 141, Safari 27.3 | {{closedby.js}}    |
| `focusgroup`           | Arrow keys in [menus](/press/menu) | Chrome 150                           | {{focusgroup.js}}    |
| `interestfor`          | [Hints](/point/hint)                                      | Chrome 142                           | {{interestfor.js}}    |
| `::scroll-marker` `::scroll-button()` | [Tabs, dots and arrows](/swipe/reel) of a reel | Chrome 154 | {{scroll-marker.js}} |

They are ours too, a few dozen lines each. They come with the package, there is nothing to install or to call. When you need to wait for them:

```js
import { ready } from 'webui.dev/build/polyfill'
await ready
```

Some new CSS has no polyfill. There the page loses a detail, not a function: a select opens the system list, a details opens without sliding.
