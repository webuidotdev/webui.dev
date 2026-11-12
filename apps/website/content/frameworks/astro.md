---
title: Astro
description: Elements are HTML, so Astro templates use them as is. One script loads them.
order: 7
---

Load the CSS in the layout's frontmatter and the elements in a script, which Astro bundles and runs in the browser:

```astro [src/layouts/Layout.astro]
---
import 'webui.dev/css'
---
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light dark">
  </head>
  <body>
    <slot />
    <script>
      import 'webui.dev/polyfills'
      import 'webui.dev/autoloader'
    </script>
  </body>
</html>
```

Write elements in any `.astro` file. They need no `client:` directive: the autoloader defines them wherever they appear, including islands and pages swapped by view transitions.
