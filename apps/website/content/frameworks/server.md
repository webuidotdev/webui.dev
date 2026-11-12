---
title: Server templates
description: Laravel, Rails, Django, Phoenix, Go or a static site generator. Write the markup, add two tags.
order: 8
---

Any server that outputs HTML works. Add the two tags from [Installation](/getting-started/installation) to your layout and write elements in your templates:

```html [layout.html]
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/webui.dev@0/dist/css/index.css">
<script type="module" src="https://cdn.jsdelivr.net/npm/webui.dev@0/dist/cdn/autoloader.js"></script>
```

Pages that swap HTML after load, restore cached snapshots or morph their markup keep working: elements rebuild their state whenever they reconnect. [Server-rendered pages and partial updates](/guides/server-rendered-pages) covers forms, fragments and history.
