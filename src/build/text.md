---
title: Text
summary: Finds words the way people read them. Accents, capitals and full-width letters make no difference.
for: Filter a list of your own
is: holds(text, words)
also: filter, search, accents, diacritics
platform: Intl.Collator
---

```html demo
<label class="field" style="max-inline-size: 22rem">Find a city
  <input id="find" type="search" placeholder="sao">
</label>
<ul class="list" id="cities" style="max-inline-size: 22rem">
  <li>São Paulo</li>
  <li>Zürich</li>
  <li>Łódź</li>
</ul>

<script type="module">
  import { holds } from 'webui.dev'

  const find = document.getElementById('find')
  find.oninput = () => {
    for (const city of document.querySelectorAll('#cities li'))
      city.hidden = !holds(city.textContent, find.value)
  }
</script>
```

| | |
| --- | --- |
| `begins(text, words)` | Whether the text begins with these words |
| `holds(text, words)` | Whether these words are anywhere in it |

The [combo box](/input/combo) and the letters in a [menu](/press/menu) use the same two. Which letters are alike is up to the language of the browser: in Swedish `ö` is a letter of its own, in German it is an `o`.
