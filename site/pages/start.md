---
group: Guide
title: WebUI
summary: A complete UI library in plain HTML. {{js}} of script, {{css}} of styles, no dependencies.
knobs: --hue 0 360 1 "" 281; --radius 0 1.5 0.05 rem 0.75; --depth 0 2 0.1 "" 1
---

```html demo
<section class="card stack" style="inline-size: min(24rem, 100%)">
  <div class="row">
    <strong class="grow">Uno to Naoshima</strong>
    <span class="badge dot success">On time</span>
  </div>
  <fieldset class="segmented">
    <legend class="visually-hidden">Departure</legend>
    <label><input type="radio" name="boat" checked>9:22</label>
    <label><input type="radio" name="boat">10:30</label>
    <label><input type="radio" name="boat">11:00</label>
  </fieldset>
  <label><input type="checkbox" role="switch" checked> With a bicycle</label>
  <button class="solid" commandfor="ticket" command="show-popover">Book for ¥600</button>
</section>

<sheet-view id="ticket" popover>
  <h2>Two tickets, 9:22</h2>
  <p class="muted">Pull this sheet down to change your mind.</p>
  <button class="solid" toolname="pay" command="--toast" commandfor="news" value="Tickets are on your phone">Pay ¥600</button>
</sheet-view>

<toast-region id="news" popover="manual" aria-label="Notifications">
  <template><p></p><button class="plain">Close</button></template>
</toast-region>
```

The code on every page is live. Change it, and the example changes.

## Add it

```sh
npm install webui.dev
```

```js
import 'webui.dev'
import 'webui.dev/css'
```

```html
<body class="ui">
```

Without a build it is two tags, `dist/webui.css` and `dist/webui.min.js`. The first version is not on npm yet.

There is nothing to start and nothing to call. To take one part, import it alone: `webui.dev/sheet-view` with `webui.dev/sheet-view.css`.

## Where to look

You already know most of it: it is HTML. [Grammar](#grammar) shows on one page how the rest is named. The groups above follow what a person does: looks, presses, types, swipes, and is told something.
