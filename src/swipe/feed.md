---
title: Feed
summary: Posts that keep coming while you scroll, and a way out for the keyboard.
for: Read on without pages
is: section role="feed"
also: infinite scroll, timeline, news
platform: article, command, IntersectionObserver
touch: Scroll
cursor: Scroll
keyboard: Page Down and Page Up, Ctrl+End leaves
default: Asks for more one screen before the end
yours: What the button says, and how many posts come at once
clash: Anything but `<article>` right inside it
---

```html demo
<div class="scroll" style="block-size: 22rem; padding: 1rem; inline-size: 100%">
  <section id="news" role="feed" aria-label="Notes from the trip">
    <article class="card"><h2>The first ferry</h2><p>Nobody on deck but us and a dog in a yellow coat.</p></article>
    <article class="card"><h2>A bath in a museum</h2><p>You can swim in it. Bring a towel.</p></article>
    <article class="card"><h2>Lemons</h2><p>Everything here tastes of lemons, the beer too.</p></article>
  </section>
  <p style="text-align: center; margin-block-start: 1rem"><button command="--more" commandfor="news">Show more</button></p>
</div>

<script type="module">
  const later = ['Rain all day', 'Sam found a cat', 'The pumpkin at dawn', 'Last bus', 'Octopus for lunch', 'Going home']

  document.getElementById('news').addEventListener('command', ({ target, command, source }) => {
    if (command !== '--more') return
    for (const name of later.splice(0, 2)) {
      target.insertAdjacentHTML('beforeend', `<article class="card"><h2>${name}</h2><p>One more note.</p></article>`)
    }
    source.hidden = !later.length
  })
</script>
```

Each post is an `<article>`, and its first heading is its name. Page Down and Page Up go from post to post. Ctrl+End goes past the feed, to what the person could otherwise never reach.

The button brings more posts. It is pressed by itself one screen before the end, and it is there for whoever wants to press it. The feed hears about it as about any [command](/press/command), and the app adds posts. When they come from a server, `aria-busy` on the button says to wait:

```js
source.ariaBusy = 'true'
target.append(...(await load()))
source.ariaBusy = null
```

| Attribute          | On        | What it does                                      |
| ------------------ | --------- | ------------------------------------------------- |
| `role="feed"`      | `<section>` | Keys, names and numbers of the posts            |
| `--more`           | a button  | Asks for more posts, by itself when the end is near |
| `aria-busy="true"` | the button | Posts are on the way, don't ask again            |

`hidden` on the button says that there is nothing more. Until then a screen reader hears that the number of posts is not known.

Take it for news and photos, where any next one is good. For search results use pages with numbers, so people find their way back.
