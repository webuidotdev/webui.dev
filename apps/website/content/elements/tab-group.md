---
title: Tab group
description: Turns your tab list and panels into accessible tabs with arrow keys, find-in-page panels, hash sync, directional transitions and swipeable pages on touch screens.
tag: tab-group
category: Navigation
wave: W2
status: experimental
apg: https://www.w3.org/WAI/ARIA/apg/patterns/tabs/
---

`<tab-group>` turns a tab list and its panels into tabs. You write the buttons and the panels; the element fills in the roles, ids and relations you left out, keeps `aria-selected` and one tab stop in step with the selected tab, and adds the arrow keys from the APG tabs pattern. Inactive panels stay in the page with `hidden="until-found"`, so find-in-page and links into a panel open the right tab. Clicking a tab slides the new panel in from the side you're heading to, in a view transition, and the indicator under the tabs is plain CSS anchored to the selected tab. On touch screens the panels can become a row of pages you swipe between.

::demo{title="Project" height="360" align="start"}
```html
<tab-group class="project" value="overview">
  <div role="tablist" aria-label="Project">
    <button type="button" data-value="overview">Overview</button>
    <button type="button" data-value="deployments">Deployments <span data-part="count">3</span></button>
    <button type="button" data-value="analytics">Analytics</button>
    <button type="button" data-value="settings">Settings</button>
  </div>
  <section>
    <h2>Overview</h2>
    <dl class="stats">
      <div><dt>Requests today</dt><dd>48,210</dd></div>
      <div><dt>Median response</dt><dd>112 ms</dd></div>
      <div><dt>Errors</dt><dd>0.02%</dd></div>
    </dl>
  </section>
  <section hidden="until-found">
    <h2>Deployments</h2>
    <ul class="rows">
      <li><strong>Faster image uploads</strong><span>Ready · 4 min ago</span></li>
      <li><strong>Fix search ranking for short queries</strong><span>Ready · 2 h ago</span></li>
      <li><strong>Update dependencies</strong><span>Ready · yesterday</span></li>
    </ul>
  </section>
  <section hidden="until-found">
    <h2>Analytics</h2>
    <p>Visitors peaked on Tuesday at 2,340. Most of them came from search, and 61% were on a phone.</p>
  </section>
  <section hidden="until-found">
    <h2>Settings</h2>
    <p>Rename the project, move it to another team, or transfer the domain.</p>
  </section>
</tab-group>
```
```css
.project { inline-size: min(100%, 40rem); }
.project h2 { margin: 0 0 var(--space-3); font-size: var(--text-heading); line-height: var(--leading-heading); }
.stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr)); gap: var(--space-3); margin: 0; }
.stats div { padding: var(--space-4); border-radius: var(--radius-xl); background: var(--color-bg-surface); box-shadow: var(--shadow-border); }
.stats dt { color: var(--color-text-secondary); font-size: var(--text-caption); }
.stats dd { margin: var(--space-1) 0 0; font-size: var(--text-title); font-weight: var(--weight-semibold); font-variant-numeric: tabular-nums; }
.rows { display: grid; margin: 0; padding: 0; list-style: none; }
.rows li { display: flex; justify-content: space-between; gap: var(--space-4); padding-block: var(--space-3); border-block-end: 1px solid var(--color-border-separator); }
.rows span { color: var(--color-text-secondary); font-size: var(--text-caption); white-space: nowrap; }
```
::

## Anatomy

::anatomy{tag="tab-group"}
```html
<tab-group value="monthly">                    <!-- value: the tab's data-value, or its index -->
  <div role="tablist" aria-label="Billing">    <!-- the tab list: role="tablist" or data-part="tablist" -->
    <button type="button" data-value="monthly">Monthly</button>   <!-- tabs: buttons or role="tab" -->
    <button type="button" data-value="yearly">Yearly</button>
  </div>
  <div>…</div>                                 <!-- panels, in the order of their tabs -->
  <div hidden="until-found">…</div>            <!-- write it on inactive panels: no flash before upgrade -->
</tab-group>
```
::

- **Tabs** are the `<button>` children of the tab list, or any elements with `role="tab"` inside it (use the role when tabs are wrapped, for example in list items). Give tabs in a form `type="button"`. A `data-value` names a tab; without one, its value is its index.
- **Panels** are the element children after the tab list, paired with the tabs in order. When some of them have `role="tabpanel"`, only those count, so you can keep other content in the group. A tab whose `aria-controls` you wrote keeps its panel.
- **The element fills in** `role`, `id`, `aria-controls`, `aria-labelledby` and `aria-orientation` where you left them out, and manages `aria-selected`, `tabindex` and `hidden`. It never writes a class or a style.
- **Swipe mode** needs the panels inside one `<div data-part="panels">`, which becomes the pager.

## Examples

### Segmented control look

`data-variant="segmented"` on the tab list turns it into a sunken track with a raised thumb that slides to the selected segment. Use it for two to four short, equal choices that switch a view.

::demo{title="Pricing" height="340" scheme="dark"}
```html
<section class="pricing">
  <tab-group value="yearly">
    <div role="tablist" aria-label="Billing period" data-variant="segmented">
      <button type="button" data-value="monthly">Monthly</button>
      <button type="button" data-value="yearly">Yearly</button>
    </div>
    <div class="plan">
      <p class="price"><strong>$12</strong> per seat / month</p>
      <p>Billed every month. Cancel any time.</p>
    </div>
    <div class="plan" hidden="until-found">
      <p class="price"><strong>$10</strong> per seat / month</p>
      <p>$120 billed once a year. Two months free.</p>
    </div>
  </tab-group>
  <button type="button" data-variant="solid">Start free trial</button>
</section>
```
```css
.pricing { display: grid; justify-items: center; gap: var(--space-5); inline-size: min(100%, 22rem); text-align: center; }
.pricing tab-group { display: grid; justify-items: center; inline-size: 100%; }
.plan p { margin: 0; color: var(--color-text-secondary); }
.plan .price { color: var(--color-text-primary); }
.price strong { font-size: var(--text-display); line-height: var(--leading-display); letter-spacing: var(--tracking-display); font-variant-numeric: tabular-nums; }
.pricing > button { inline-size: 100%; }
```
::

### Vertical tabs

`orientation="vertical"` sets `aria-orientation`, switches the keys to ↑ and ↓, and the skin lays the list out beside the panels. With `activation="manual"`, arrow keys only move focus, and Enter or Space selects: choose it when showing a panel is slow, or when panels hold forms you don't want to jump away from.

::demo{title="Settings" height="400" align="start"}
```html
<tab-group class="settings" orientation="vertical" activation="manual">
  <div role="tablist" aria-label="Settings">
    <button type="button">Profile</button>
    <button type="button">Notifications</button>
    <button type="button">Security</button>
    <button type="button" disabled>Integrations</button>
  </div>
  <form>
    <h2>Profile</h2>
    <label>Display name <input name="name" value="Ada Park" autocomplete="name"></label>
    <label>Email <input name="email" type="email" value="ada@example.com" autocomplete="email"></label>
  </form>
  <form hidden="until-found">
    <h2>Notifications</h2>
    <label><input type="checkbox" checked> Mentions and replies</label>
    <label><input type="checkbox"> Weekly summary</label>
  </form>
  <div hidden="until-found">
    <h2>Security</h2>
    <p>Two-factor authentication is on. You’re signed in on 2 devices.</p>
  </div>
  <div hidden="until-found">
    <h2>Integrations</h2>
    <p>Available on the team plan.</p>
  </div>
</tab-group>
```
```css
.settings { inline-size: min(100%, 44rem); --tab-list-width-override: 11rem; }
.settings h2 { margin: 0 0 var(--space-4); font-size: var(--text-heading); }
.settings form { display: grid; gap: var(--space-4); align-content: start; }
.settings label:has(input:not([type="checkbox"])) { display: grid; gap: var(--space-1); }
```
::

### Swipeable pages

With `swipe`, the panels container becomes a horizontal scroll-snap pager on touch screens, and the selected tab follows the page you swipe to, like a paged view in a native app. Tapping a tab scrolls to its page. Here `swipe="(width < 40rem)"` turns it on in any narrow window too; plain `swipe` means coarse pointers only.

::demo{title="Library" device="phone" padding="0"}
```html
<tab-group class="library" swipe="(width < 40rem)">
  <header>
    <h1>Library</h1>
    <div role="tablist" aria-label="Library">
      <button type="button">Songs</button>
      <button type="button">Albums</button>
      <button type="button">Artists</button>
      <button type="button">Playlists</button>
    </div>
  </header>
  <div data-part="panels">
    <div><ul>
      <li><span class="art" aria-hidden="true"></span><strong>Blue in Green</strong><span>Miles Davis</span></li>
      <li><span class="art" aria-hidden="true"></span><strong>Naima</strong><span>John Coltrane</span></li>
      <li><span class="art" aria-hidden="true"></span><strong>Moanin’</strong><span>Art Blakey</span></li>
      <li><span class="art" aria-hidden="true"></span><strong>Peace Piece</strong><span>Bill Evans</span></li>
      <li><span class="art" aria-hidden="true"></span><strong>Footprints</strong><span>Wayne Shorter</span></li>
    </ul></div>
    <div hidden="until-found"><ul>
      <li><span class="art" aria-hidden="true"></span><strong>Kind of Blue</strong><span>1959</span></li>
      <li><span class="art" aria-hidden="true"></span><strong>Giant Steps</strong><span>1960</span></li>
      <li><span class="art" aria-hidden="true"></span><strong>Speak No Evil</strong><span>1966</span></li>
    </ul></div>
    <div hidden="until-found"><ul>
      <li><span class="art" aria-hidden="true"></span><strong>Miles Davis</strong><span>12 albums</span></li>
      <li><span class="art" aria-hidden="true"></span><strong>John Coltrane</strong><span>8 albums</span></li>
      <li><span class="art" aria-hidden="true"></span><strong>Bill Evans</strong><span>5 albums</span></li>
    </ul></div>
    <div hidden="until-found"><ul>
      <li><span class="art" aria-hidden="true"></span><strong>Late night</strong><span>42 songs</span></li>
      <li><span class="art" aria-hidden="true"></span><strong>Sunday morning</strong><span>18 songs</span></li>
    </ul></div>
  </div>
</tab-group>
```
```css
.library { display: flex; flex-direction: column; block-size: 100dvh; }
.library header { padding: var(--space-5) var(--space-4) 0; }
.library h1 { margin: 0 0 var(--space-2); font-size: var(--text-title); }
/* The pager fills the rest of the screen; each page scrolls on its own. */
.library [data-part="panels"] { flex: 1; min-block-size: 0; margin: 0; }
.library [data-part="panels"] > div { block-size: 100%; overflow-y: auto; overscroll-behavior-y: contain; }
.library ul { margin: 0; padding: var(--space-2) var(--space-4) env(safe-area-inset-bottom, 0px); list-style: none; }
.library li { display: grid; grid-template-columns: 3rem 1fr; grid-template-rows: auto auto; column-gap: var(--space-3); align-items: center; padding-block: var(--space-2); }
.library .art { grid-row: span 2; aspect-ratio: 1; border-radius: var(--radius-md); background: linear-gradient(135deg, var(--color-accent-subtle-bg-active), var(--color-info-subtle-bg-active)); }
.library li strong { font-weight: var(--weight-medium); }
.library li > span:last-child { color: var(--color-text-secondary); font-size: var(--text-caption); }
```
::

### Directional transitions

Every pointer or programmatic change moves the panel a short way in the direction of travel: forward when the new tab comes later, back when it comes earlier, mirrored right to left, and up and down for vertical tabs. The element runs it as a view transition scoped to the group where the browser can (Chromium), otherwise as a document transition that only moves the panel. Buttons anywhere can drive the group with `--next`, `--prev` and `--go`; the group keeps their `aria-disabled` and `aria-current` in sync.

::demo{title="Setup" height="320"}
```html
<section class="setup">
  <tab-group id="setup-steps">
    <div role="tablist" aria-label="Setup">
      <button type="button">Workspace</button>
      <button type="button">Team</button>
      <button type="button">Plan</button>
    </div>
    <div><label>Workspace name <input value="Northwind" autocomplete="organization"></label></div>
    <div hidden="until-found"><label>Invite by email <input type="email" placeholder="name@example.com"></label></div>
    <div hidden="until-found"><p>You’re on the free plan. Upgrade any time from Settings.</p></div>
  </tab-group>
  <footer>
    <button type="button" commandfor="setup-steps" command="--prev">Back</button>
    <button type="button" commandfor="setup-steps" command="--next" data-variant="solid">Continue</button>
  </footer>
</section>
```
```css
.setup { display: grid; gap: var(--space-5); inline-size: min(100%, 26rem); }
.setup label { display: grid; gap: var(--space-1); }
.setup p { margin: 0; }
.setup footer { display: flex; justify-content: space-between; }
```
::

### Deep links and find in page

With `sync="hash"`, the selected tab's `data-value` (or its panel's `id`) goes into the address without scrolling or adding history entries, and a link or a reload opens that tab. Find-in-page reaches text in hidden panels and opens their tab, because they are `hidden="until-found"`. Search this demo for "refund".

::demo{title="Help" height="300" align="start"}
```html
<tab-group class="help" sync="hash">
  <div role="tablist" aria-label="Help topics">
    <button type="button" data-value="orders">Orders</button>
    <button type="button" data-value="returns">Returns</button>
    <button type="button" data-value="shipping">Shipping</button>
  </div>
  <div><p>Track an order from your account, under Orders. You get an email at every step.</p></div>
  <div hidden="until-found"><p>Return anything within 30 days. The refund reaches your card 3 to 5 days after we receive the parcel.</p></div>
  <div hidden="until-found"><p>Orders placed before 2 pm ship the same day. Free shipping from $50.</p></div>
</tab-group>
```
```css
.help { inline-size: min(100%, 32rem); }
.help p { margin: 0; max-inline-size: var(--measure); text-wrap: pretty; }
```
::

## API

::api{tag="tab-group"}
::

`change` is a native name with native behavior: it bubbles and isn't cancelable. It is a `CustomEvent`, so it can carry `detail`. It fires for what people do, never for a `value` you set. Form fields inside panels send their own `change` events through the group, so check the target:

```js
tabs.addEventListener('change', (event) => {
  if (event.target !== tabs) return
  const { value, previous } = event.detail
})
```

## Styling

The skin draws three looks from tokens; the element has no visual CSS. Select a look on the tab list:

| Look | How |
| --- | --- |
| Underline (default) | `<div role="tablist">`: quiet labels over a hairline, an accent underline as long as the label |
| Segmented | `<div role="tablist" data-variant="segmented">`: a sunken track and a raised thumb |
| Vertical | `<tab-group orientation="vertical">`: a sidebar list with a sliding highlight; below 32rem of width the list stacks above the panel |

- **States:** `:state(vertical)`, `:state(swipe)` while the pager is on, `:state(swiping)` while it moves, and `:state(transitioning)` during a panel transition. Tabs are styled by `[aria-selected="true"]`, `:disabled` and `[aria-disabled="true"]`.
- **The indicator** is the tab list's `::after`, anchored to the selected tab (`anchor-name: --tab`); `anchor-scope: --tab` on the group keeps nested groups apart. It slides over `--duration-tab` (250 ms) on `--ease-in-out`, and jumps for keyboard changes. Firefox doesn't animate an anchored position when the anchor changes, so there it moves without sliding. Where anchor positioning is missing, the selected tab draws the same shape itself.
- **Panel transitions** animate `::view-transition-old(tab-panel)` and `::view-transition-new(tab-panel)`, on the group (scoped transitions) or the root; the transition types are `tab-group`, `forward` or `back`, and `rtl` or `vertical`. Set `--duration-tab: 0ms` on the group or any ancestor to turn every tab animation off, as work tools often should. Where transitions are document-wide, the element copies the group's `--duration-tab` and `--tab-shift` onto them, so these work the same in every engine.
- **Tokens:** `--tab-height`, `--tab-padding`, `--tab-gap`, `--tab-radius`, `--tab-indicator-height`, `--tab-indicator-color`, `--tab-panel-gap`, `--tab-list-width`, `--tab-shift` (the transition distance: 24px, 16px for vertical tabs), and the shared `--segmented-height`, `--segmented-padding` and `--segmented-radius`. Each reads an `-override` you can set on any ancestor: `:root { --tab-indicator-height-override: 3px }`.
- **Scrolling tab lists** fade at an edge while there is more to see that way, where scroll-driven animations exist.
- **Never hide a panel yourself** with `display: none` or `visibility`. Hidden panels stay in the page with `content-visibility: hidden`, so find-in-page can reach them, and the element keeps their block spacing at zero. A panel can still be a grid or a flex container.

## Accessibility

::keyboard-map
---
keys:
  - keys: [Tab]
    action: Moves into the tab list, onto the selected tab, then on to the panel. A panel without focusable content takes focus itself.
  - keys: [ArrowRight, ArrowLeft]
    action: Moves to the next or previous tab, wrapping at the ends, and selects it (with activation="manual", only moves focus). Right to left, ← moves to the next tab. Tabs with `disabled` are skipped; tabs with `aria-disabled="true"` take focus but aren't selected.
  - keys: [ArrowDown, ArrowUp]
    action: The same, for orientation="vertical".
  - keys: [Home, End]
    action: Moves to the first or the last tab.
  - keys: [Enter, Space]
    action: Selects the focused tab (manual activation).
---
::

- **Semantics** follow the [APG tabs pattern](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/): a `tablist` named by your `aria-label` or `aria-labelledby`, `tab`s with `aria-selected` and `aria-controls`, and `tabpanel`s named by their tab. Only the selected tab is in the tab order.
- **Automatic or manual activation.** The default selects a tab as soon as it has focus, which suits panels that are already in the page. Use `activation="manual"` when showing a panel takes time.
- **Hidden panels are findable.** Find-in-page, text-fragment links and links to an `id` inside a panel open its tab. Screen readers don't read hidden panels, as with any tabs.
- **Swiping has alternatives (WCAG 2.5.7).** Every page is one tap away on its tab. Pages you're not on are hidden from assistive technology and can't take focus; they render only while the pager moves.
- **Targets.** Tabs are 40px tall, and at least 44px on touch screens. Segments reach the full height of their track.
- **Motion.** Keyboard changes are instant, and so is everything under reduced motion. The panel transition shifts by 24px (16px for vertical tabs) and fades, over 250ms in and about 190ms out.
- **Disabled tabs** can use `disabled` (skipped by the keys) or `aria-disabled="true"` (reachable with the keys, so screen reader users learn it exists, but never selected).
- **Forms.** Tabs inside a form never submit it. When Enter in a field would click a tab (the form's first submit button), the group submits the form with its real submit button instead.

## Platform

::tiers{tag="tab-group"}
::

- `hidden="until-found"` and `beforematch` are in Chromium, Firefox 148 and current WebKit (26.6 passes the tests; Baseline data doesn't list Safari yet). Elsewhere inactive panels get plain `hidden`: tabs work, but find-in-page can't open them.
- Element-scoped view transitions are in Chromium; Firefox and Safari run a document transition in which only the panel moves. Without view transitions, panels switch instantly.
- Without anchor positioning the indicator doesn't slide; the selected tab draws it. Firefox positions it but doesn't animate the move.
- Scroll-driven animations draw the tab list's edge fades; without them there are none.
- `scrollsnapchanging` (Chromium) lets a released swipe select its tab while the page still glides; elsewhere the tab changes when the page rests.

## Patterns

::pattern-card{name="tabs"}
::

::pattern-card{name="paged-tabs"}
::
