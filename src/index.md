---
title: WebUI
summary: A complete UI library in plain HTML, made for a finger, a cursor and a keyboard alike.
touch: Swipe, hold, drag, tap
cursor: The same, or a trackpad
keyboard: A key for each of them
knobs: --hue 0 360 1 "" 281; --radius 0 1.5 0.05 rem 0.75; --depth 0 2 0.1 "" 1
pages: point, press, hold, swipe, drag, pinch, type, look, tell, build, docs
---

```html demo
<ol class="list" drag-sort aria-label="Try each row" style="inline-size: min(25rem, 100%)">
  <li>
    <swipe-actions id="row" full-swipe>
      <button slot="leading" class="success">Keep</button>
      <span class="grow">Swipe this row</span>
      <button class="icon plain" command="--reveal" commandfor="row" aria-label="Actions">⋯</button>
      <button slot="trailing" class="danger">Delete</button>
    </swipe-actions>
  </li>
  <li hold-menu="more">
    <span class="grow">Hold this one, slide and let go</span>
    <button class="icon plain" commandfor="more" command="toggle-popover" aria-label="More">⋯</button>
  </li>
  <li>
    <span class="grow">Drag this one by its handle</span>
    <button class="icon plain" part="handle" aria-label="Move">⠿</button>
  </li>
  <li>
    <span class="grow">Press for a sheet</span>
    <button class="solid sm" commandfor="sheet" command="show-popover">Open</button>
  </li>
</ol>

<div id="more" popover>
  <div focusgroup="menu">
    <button>Copy</button>
    <button>Move</button>
    <button class="danger">Delete</button>
  </div>
</div>

<swipe-sheet id="sheet" popover>
  <h2>Pull it down to close</h2>
  <p class="muted">Or throw it with the mouse, or press Escape.</p>
  <button class="solid" commandfor="sheet" command="hide-popover">Done</button>
</swipe-sheet>
```

The code on every page is live. Change it, and the example changes.

## One address for everything

The page you read, the import, the file and the name in HTML are the same words:

| | |
| --- | --- |
| Page | `https://webui.dev/swipe/sheet` |
| Import | `import 'webui.dev/swipe/sheet'` |
| File | `src/swipe/sheet.ts` |
| In HTML | `<swipe-sheet>` |

Leave off the end and you get more: `webui.dev/swipe` is every swipe, `webui.dev` is everything, {{js}} of script and {{css}} of styles.

{{map}}

## One move, three ways

{{controls.home}}

[All of them](/docs/controls) are on one page.

## Add it

```html
<script type="module" src="https://webui.dev"></script>
<link rel="stylesheet" href="https://webui.dev">

<body class="ui">
```

There is nothing to start and nothing to call. The address knows who is asking: a script tag gets the script, a stylesheet link the styles, a person this page, and an agent the page as Markdown.

With a bundler it will be `npm install webui.dev`, from the first release:

```js
import 'webui.dev'
import 'webui.dev/index.css'
```

Most of it you already know, because it is HTML. [Grammar](/docs/grammar) shows how the rest is named.
