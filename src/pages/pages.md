---
group: Look
title: Page transitions
summary: Pages of an ordinary site slide like screens of an app. Two files, no router.
platform: cross-document view transitions, navigation.activation
---

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/webui.dev/dist/pages.css">
<script type="module" src="https://cdn.jsdelivr.net/npm/webui.dev/dist/pages.js"></script>
```

Add them to both pages. The next page comes in from the right, and Back plays it in reverse. An element with the same `view-transition-name` on both pages flies from its old place to the new one:

```css
.poster {
  view-transition-name: poster;
}
```

They are separate from the main file, because the rule is for the whole document. A browser without it just opens the page.
