---
title: Page transitions
summary: Pages of an ordinary site slide like screens of an app. Two files, no router.
for: Go from page to page like in an app
is: @view-transition
also: router, view transition
platform: cross-document view transitions, navigation.activation
---

```html
<link rel="stylesheet" href="https://webui.dev/look/pages">
<script type="module" src="https://webui.dev/look/pages"></script>
```

Add them to both pages. The next page comes in from the right, and Back plays it in reverse. An element with the same `view-transition-name` on both pages flies from its old place to the new one:

```css
.poster {
  view-transition-name: poster;
}
```

They are separate from the main file, because the rule is for the whole document. A browser without it just opens the page.
