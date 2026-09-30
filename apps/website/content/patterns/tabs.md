---
title: Tabs
description: A product details card whose sections switch through tabs with a sliding underline, find-in-page panels and a short directional transition.
---

A card with a few sections of the same product, one at a time. The underline slides to the tab you pick, the new section shifts in from the side you're heading to, and the address remembers the tab.

::demo{pattern="tabs" height="420"}
::

## Built from

- [`<tab-group>`](/elements/tab-group): fills in the tab roles, ids and relations, keeps one tab stop, adds the arrow keys, and switches the panels inside a view transition. `sync="hash"` puts the selected tab's `data-value` in the address without scrolling.
- `hidden="until-found"`: inactive panels stay in the page, so find-in-page and links into a panel open its tab.
- Anchor positioning: the skin anchors the underline to the selected tab (`anchor-name: --tab`) and slides it over 250 ms.
- The card is a surface with a shadow border; the tab list runs to its edges so the hairline does too.

## The code

The HTML and CSS are in the demo above. Add them to your project with the CLI:

```sh
npx webui.dev add tabs
```

React to a new tab with `change` on the group. Panels with form fields send their own `change` events, so check the target:

```js
const details = document.getElementById('tabs-details')
details.addEventListener('change', (event) => {
  if (event.target === details) console.log(event.detail.value)
})
```

## Variants

- **Segmented.** Add `data-variant="segmented"` to the tab list for a sunken track with a raised thumb: better for two to four short choices that switch a view, such as Monthly and Yearly.
- **Manual activation.** Add `activation="manual"` when a panel loads slowly: arrow keys move focus, and Enter or Space opens the tab.
- **Without the address.** Remove `sync="hash"` when the tabs are a small part of a page, so they don't claim its hash.
- **Many tabs.** The tab list scrolls sideways when the tabs don't fit, and the selected tab is kept in view. An edge fades while there is more to see that way.

## Accessibility

- The tab list is named "Product details", each panel is named by its tab, and only the selected tab is in the tab order. ← and → move between tabs and select them, Home and End jump to the ends, and right to left the arrows follow the reading direction.
- The review count sits inside its tab, so the tab reads "Reviews 128".
- Panels without focusable content take focus themselves, so Tab goes from the tab list straight into the text.
- Find-in-page reaches the hidden sections: search for "refund" and the Shipping tab opens.
- The underline isn't the only cue: the selected tab's label has more contrast than the others, and in forced colors the underline paints in the system highlight color.

## Motion

- The underline slides over 250 ms (`--duration-tab`) on `--ease-in-out`, and jumps for keyboard changes.
- A clicked tab's panel shifts 24px and fades in over 250 ms on `--ease-out`, while the old one leaves the other way in about 190 ms. The rest of the page doesn't move.
- Keyboard changes and reduced motion switch instantly. Set `--duration-tab: 0ms` to turn every tab animation off.

## Platform

::tiers{pattern="tabs"}
::

Without anchor positioning the underline appears under the selected tab without sliding. Without `hidden="until-found"` (older Safari), the hidden sections can't be found in the page, but the tabs work the same.

## Learned from

The keyboard model is the WAI-ARIA Authoring Practices tabs pattern. The underline that runs only as long as the label comes from Material Design's primary tabs, and the short directional shift from native navigation transitions.
