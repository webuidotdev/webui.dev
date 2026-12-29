---
title: Tree
summary: Folders inside folders. A list in a list, and the button before it opens it.
for: Find a file in folders
is: ul role="tree"
also: tree view, file tree, nested list
platform: ul, hidden="until-found"
touch: Tap a folder
cursor: Click a folder
keyboard: Arrows, Home, End, letters, * opens all
default: A folder is open
values: `hidden` on the inner `<ul>`: closed
yours: `aria-current` on the link of the page that is open now
---

```html demo
<ul class="card" role="tree" aria-label="Trip files" style="max-inline-size: 22rem; padding: 0.5rem">
  <li>
    <button>Photos</button>
    <ul>
      <li>
        <button>Naoshima</button>
        <ul hidden>
          <li><a href="#pumpkin">Pumpkin.jpg</a></li>
          <li><a href="#pier">Pier at six.jpg</a></li>
        </ul>
      </li>
      <li><a href="#ferry">Ferry.jpg</a></li>
    </ul>
  </li>
  <li>
    <button>Tickets</button>
    <ul hidden>
      <li><a href="#uno">Uno to Naoshima.pdf</a></li>
    </ul>
  </li>
  <li><a href="#plan">Plan.md</a></li>
</ul>
```

A button is a folder, the `<ul>` after it is what it holds, and `hidden` on that list means closed. A link is a leaf that leads somewhere, a button without a list is a leaf that does something. Without the script it is a list of links.

| Attribute        | On          | What it does                              |
| ---------------- | ----------- | ----------------------------------------- |
| `role="tree"`    | outer `<ul>` | The keys of a tree and one stop for Tab  |
| `aria-label`     | outer `<ul>` | Its name for a screen reader             |
| `hidden`         | inner `<ul>` | The folder is closed                     |
| `aria-current`   | a link      | The one that is open now, Tab comes here  |

The right arrow opens a folder and then goes into it, the left one closes it or goes up. A closed folder still answers the browser's own search: a word found in it opens it.

`toggle` comes from the inner list, the same event as from `<details>` and a popover. An empty list can be filled then:

```js
tree.addEventListener('toggle', async ({ target, newState }) => {
  if (newState === 'open' && !target.children.length) target.append(...(await load(target)))
})
```

For a menu of a site with two levels take [`<details>`](/press/details). A tree is for things that lie in folders.
