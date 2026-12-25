---
title: Agent tools
summary: An AI agent in the browser can press the same buttons as a person. Two attributes tell it which, and why.
for: Let an AI agent press it
is: toolname="book"
also: WebMCP, AI
platform: WebMCP
touch: Tap
cursor: Click
keyboard: Enter or Space
agent: Calls it by name
---

```html demo
<div class="card stack" style="max-inline-size: 24rem">
  <strong>Naoshima, 9:22</strong>
  <p class="muted">Two seats left</p>
  <button class="solid" toolname="hold_seats" tooldescription="Hold both seats on the 9:22 boat for ten minutes">
    Hold both seats
  </button>
</div>
```

| Attribute         | On                         |                                                   |
| ----------------- | -------------------------- | ------------------------------------------------- |
| `toolname`        | a form, a button or a link | A name with letters, digits, `_` and `-`          |
| `tooldescription` | the same element           | What it does, for the agent. The label by default |

A form is [WebMCP](https://github.com/webmachinelearning/webmcp) itself: the browser fills its fields and the person sees them. This module adds buttons and links. When the agent calls one, it is pressed, so nothing happens behind the person's back. A hidden or disabled button answers that it is not available.

WebMCP is in a trial in Chrome. Elsewhere the attributes do nothing.
