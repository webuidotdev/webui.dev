---
title: Swipe actions
description: Turns a list row into a native scroll-snap swipe with leading and trailing actions, a full swipe that runs the primary one, one open row per group, and keyboard access to every action.
tag: swipe-actions
category: Gestures
wave: W3
status: experimental
---

`<swipe-actions>` makes a list row swipe like the rows in a phone's mail app. Your row and your action buttons stay plain HTML: the element is a horizontal scroll-snap container, so the swipe is the browser's own scrolling, with its momentum and trackpad support, and a mouse can drag it too. Swipe toward the start for the trailing actions and toward the end for the leading ones. Swipe all the way and the side's primary action runs. A tap on an action and a full swipe fire the same `action` event, and then the row closes. Rows that share a `name` keep one open at a time, and a tap elsewhere closes it. Every action stays reachable without a swipe: keyboard focus reveals it, and a menu button can offer the same actions.

::demo{title="Inbox" device="phone" padding="0" align="start"}
```html
<h2 class="inbox-title">Inbox</h2>
<ul class="inbox" role="list">
  <li data-unread>
    <swipe-actions name="inbox">
      <div slot="leading">
        <button type="button" data-action="read" data-tone="info" data-primary><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9.5 12 4l9 5.5V19a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="m3 9.5 9 6 9-6"/></svg><span data-read="Read" data-unread="Unread">Read</span></button>
      </div>
      <a class="mail" href="#message-1">
        <span class="mail-state" data-state="unread">Unread, </span><span class="mail-state" data-state="flagged">Flagged, </span>
        <span class="mail-from">Maya Chen</span><time>9:24</time>
        <span class="mail-subject">Lunch on Friday?</span>
        <span class="mail-preview">There’s a new ramen place two streets from the office. I booked a table for four.</span>
      </a>
      <div slot="trailing">
        <button type="button" data-action="flag" data-tone="warning"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4.5h12.5l-2.5 4 2.5 4H5"/></svg><span>Flag</span></button>
        <button type="button" data-action="archive" data-tone="accent"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="4.5" rx="1"/><path d="M5 8.5V19a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8.5M10 12.5h4"/></svg><span>Archive</span></button>
        <button type="button" data-action="delete" data-tone="danger" data-primary><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l.9 12.1a1 1 0 0 0 1 .9h7.2a1 1 0 0 0 1-.9L17.5 7M10 11v5M14 11v5"/></svg><span>Delete</span></button>
      </div>
    </swipe-actions>
  </li>
  <li data-unread>
    <swipe-actions name="inbox">
      <div slot="leading">
        <button type="button" data-action="read" data-tone="info" data-primary><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9.5 12 4l9 5.5V19a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="m3 9.5 9 6 9-6"/></svg><span data-read="Read" data-unread="Unread">Read</span></button>
      </div>
      <a class="mail" href="#message-2">
        <span class="mail-state" data-state="unread">Unread, </span><span class="mail-state" data-state="flagged">Flagged, </span>
        <span class="mail-from">Northwind Billing</span><time>8:02</time>
        <span class="mail-subject">Invoice 2041 is ready</span>
        <span class="mail-preview">Your September invoice for the Team plan is attached.</span>
      </a>
      <div slot="trailing">
        <button type="button" data-action="flag" data-tone="warning"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4.5h12.5l-2.5 4 2.5 4H5"/></svg><span>Flag</span></button>
        <button type="button" data-action="archive" data-tone="accent"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="4.5" rx="1"/><path d="M5 8.5V19a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8.5M10 12.5h4"/></svg><span>Archive</span></button>
        <button type="button" data-action="delete" data-tone="danger" data-primary><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l.9 12.1a1 1 0 0 0 1 .9h7.2a1 1 0 0 0 1-.9L17.5 7M10 11v5M14 11v5"/></svg><span>Delete</span></button>
      </div>
    </swipe-actions>
  </li>
  <li>
    <swipe-actions name="inbox">
      <div slot="leading">
        <button type="button" data-action="read" data-tone="info" data-primary><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9.5 12 4l9 5.5V19a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="m3 9.5 9 6 9-6"/></svg><span data-read="Read" data-unread="Unread">Unread</span></button>
      </div>
      <a class="mail" href="#message-3">
        <span class="mail-state" data-state="unread">Unread, </span><span class="mail-state" data-state="flagged">Flagged, </span>
        <span class="mail-from">Jonas Weber</span><time>Yesterday</time>
        <span class="mail-subject">Re: Launch checklist</span>
        <span class="mail-preview">I moved the copy review to Thursday and left comments on pricing.</span>
      </a>
      <div slot="trailing">
        <button type="button" data-action="flag" data-tone="warning"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4.5h12.5l-2.5 4 2.5 4H5"/></svg><span>Flag</span></button>
        <button type="button" data-action="archive" data-tone="accent"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="4.5" rx="1"/><path d="M5 8.5V19a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8.5M10 12.5h4"/></svg><span>Archive</span></button>
        <button type="button" data-action="delete" data-tone="danger" data-primary><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l.9 12.1a1 1 0 0 0 1 .9h7.2a1 1 0 0 0 1-.9L17.5 7M10 11v5M14 11v5"/></svg><span>Delete</span></button>
      </div>
    </swipe-actions>
  </li>
  <li>
    <swipe-actions name="inbox">
      <div slot="leading">
        <button type="button" data-action="read" data-tone="info" data-primary><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9.5 12 4l9 5.5V19a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="m3 9.5 9 6 9-6"/></svg><span data-read="Read" data-unread="Unread">Unread</span></button>
      </div>
      <a class="mail" href="#message-4">
        <span class="mail-state" data-state="unread">Unread, </span><span class="mail-state" data-state="flagged">Flagged, </span>
        <span class="mail-from">Priya Raman</span><time>Monday</time>
        <span class="mail-subject">Photos from the trip</span>
        <span class="mail-preview">The ones from the lighthouse came out better than I expected.</span>
      </a>
      <div slot="trailing">
        <button type="button" data-action="flag" data-tone="warning"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4.5h12.5l-2.5 4 2.5 4H5"/></svg><span>Flag</span></button>
        <button type="button" data-action="archive" data-tone="accent"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="4.5" rx="1"/><path d="M5 8.5V19a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8.5M10 12.5h4"/></svg><span>Archive</span></button>
        <button type="button" data-action="delete" data-tone="danger" data-primary><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l.9 12.1a1 1 0 0 0 1 .9h7.2a1 1 0 0 0 1-.9L17.5 7M10 11v5M14 11v5"/></svg><span>Delete</span></button>
      </div>
    </swipe-actions>
  </li>
  <li>
    <swipe-actions name="inbox">
      <div slot="leading">
        <button type="button" data-action="read" data-tone="info" data-primary><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9.5 12 4l9 5.5V19a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="m3 9.5 9 6 9-6"/></svg><span data-read="Read" data-unread="Unread">Unread</span></button>
      </div>
      <a class="mail" href="#message-5">
        <span class="mail-state" data-state="unread">Unread, </span><span class="mail-state" data-state="flagged">Flagged, </span>
        <span class="mail-from">City Library</span><time>Sunday</time>
        <span class="mail-subject">Your hold is ready</span>
        <span class="mail-preview">“The Left Hand of Darkness” is waiting at the front desk.</span>
      </a>
      <div slot="trailing">
        <button type="button" data-action="flag" data-tone="warning"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4.5h12.5l-2.5 4 2.5 4H5"/></svg><span>Flag</span></button>
        <button type="button" data-action="archive" data-tone="accent"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="4.5" rx="1"/><path d="M5 8.5V19a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8.5M10 12.5h4"/></svg><span>Archive</span></button>
        <button type="button" data-action="delete" data-tone="danger" data-primary><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l.9 12.1a1 1 0 0 0 1 .9h7.2a1 1 0 0 0 1-.9L17.5 7M10 11v5M14 11v5"/></svg><span>Delete</span></button>
      </div>
    </swipe-actions>
  </li>
</ul>
```
```css
.inbox-title { margin: 0; padding: var(--space-5) var(--space-4) var(--space-3); font-size: var(--text-title); }
.inbox { margin: 0; padding: 0; list-style: none; }
.inbox > li + li { border-block-start: 1px solid var(--color-border-separator); }
.inbox > li[inert] { overflow: clip; }

.mail {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 0.125rem var(--space-2);
  padding-block: var(--space-3);
  padding-inline: var(--space-6) var(--space-4);
  color: inherit;
  text-decoration: none;
}
/* The sender and the time share a baseline, though their sizes differ. */
.mail-from, .mail time { align-self: baseline; }
.mail time { color: var(--color-text-secondary); font-size: var(--text-caption); }
.mail-from { overflow: hidden; font-weight: var(--weight-medium); text-overflow: ellipsis; white-space: nowrap; }
.mail-subject, .mail-preview { grid-column: 1 / -1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mail-preview { color: var(--color-text-secondary); font-size: var(--text-control); }

/* Unread: a dot in the margin and a heavier sender. Flagged: a bar on the leading edge. The
   words are for screen readers, so the marks are never the only cue. */
.mail-state { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
li:not([data-unread]) .mail-state[data-state="unread"],
li:not([data-flagged]) .mail-state[data-state="flagged"] { display: none; }
[data-unread] .mail-from { font-weight: var(--weight-semibold); }
[data-unread] .mail::before,
[data-flagged] .mail::after {
  content: "";
  position: absolute;
  inset-inline-start: var(--space-2);
  border-radius: var(--radius-full);
}
[data-unread] .mail::before {
  inset-block-start: calc(var(--space-3) + 0.5lh - 0.3125rem);
  inline-size: 0.625rem;
  block-size: 0.625rem;
  background: var(--color-info-solid);
}
[data-flagged] .mail::after {
  inset-block: auto var(--space-3);
  inset-inline-start: calc(var(--space-2) + 0.1875rem);
  inline-size: 0.25rem;
  block-size: 1.25rem;
  background: var(--color-warning-solid);
}
/* Forced colors drop fills: the marks draw in the text color. */
@media (forced-colors: active) {
  [data-unread] .mail::before,
  [data-flagged] .mail::after { background: CanvasText; }
}
```
```js
const inbox = document.querySelector('.inbox')

inbox.addEventListener('action', (event) => {
  const item = event.target.closest('li')
  switch (event.detail.action) {
    case 'read': {
      const unread = item.toggleAttribute('data-unread')
      // The button names what it does next: "Read" on an unread message.
      const label = item.querySelector('[data-action="read"] span')
      label.textContent = unread ? label.dataset.read : label.dataset.unread
      break
    }
    case 'flag':
      item.toggleAttribute('data-flagged')
      break
    default:
      // Archive and delete: keep the row swiped away while it collapses, then remove it.
      event.preventDefault()
      collapse(item)
  }
})

async function collapse(item) {
  // From the keyboard (Enter on an action), the row goes at once: keyboard actions don't animate.
  const keyboard = document.activeElement?.matches(':focus-visible') ?? false
  // Focus moves on before the row turns inert, which would drop it to the page.
  const next = item.nextElementSibling ?? item.previousElementSibling
  if (item.contains(document.activeElement)) next?.querySelector('a')?.focus()
  item.inert = true
  if (!keyboard) {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    const height = item.getBoundingClientRect().height
    const keyframes = reduce
      ? [{ opacity: 1 }, { opacity: 0 }]
      : [{ blockSize: `${height}px`, opacity: 1 }, { blockSize: '0px', opacity: 0 }]
    await item.animate(keyframes, { duration: 200, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }).finished
  }
  item.remove()
}
```
::

This demo keeps to the swipe. A real list also needs a single-tap way to every action for people who can't swipe (WCAG 2.5.7): add a menu button to each row, as in [the menu example](#a-menu-with-the-same-actions) and the [swipe list pattern](/patterns/swipe-list).

## Anatomy

::anatomy{tag="swipe-actions"}
```html
<li>
  <swipe-actions name="inbox">                      <!-- a horizontal scroll-snap container -->
    <div slot="leading">                             <!-- revealed by swiping toward the end -->
      <button data-action="read" data-primary>Read</button>
    </div>
    <a href="/messages/42">…</a>                     <!-- the row: one element, as wide as the row -->
    <div slot="trailing">                            <!-- revealed by swiping toward the start -->
      <button data-action="archive">Archive</button>
      <button data-action="delete" data-primary>Delete</button>
    </div>
  </swipe-actions>
</li>
```
::

- **The row is yours.** One element without a `slot`, usually a link, or a `<div>` with a link and a menu button in it. It fills the row and covers the actions until you swipe, so it needs an opaque background (the skin gives it one). Give it something focusable: when the keyboard closes the row, focus moves there. A row with nothing focusable gets `tabindex="-1"` so focus can land on it.
- **Actions are buttons.** Put them in a `<div slot="leading">`, a `<div slot="trailing">` or both. Name each with `data-action`: the `action` event reports it. Links work too.
- **`data-primary`** marks the action a full swipe runs, one per side. Put it at the outer edge, last on the trailing side and first on the leading side, where the row ends up after a full swipe. A side without one stops at its actions.
- **Order matters.** Leading actions, the row, trailing actions, in that order, because the scroll positions depend on it. Left to right in left-to-right text, mirrored in right-to-left text.

## Examples

### Full swipe with undo

Swipe on past the actions, more than halfway to the far edge, and let go: the primary action runs. Call `preventDefault()` on `action` to keep the row swiped away while you remove it: the element never removes rows, and without the call the row slides back, which suits actions that keep it, like marking as read. Here a notification is cleared or snoozed, and Undo brings it back.

::demo{title="Notifications" device="phone" scheme="dark" padding="0" align="start"}
```html
<header class="alerts-head">
  <h2 id="alerts-title">Notifications</h2>
  <button type="button" class="alerts-undo" hidden>Undo</button>
</header>
<ul class="alerts" role="list" aria-labelledby="alerts-title">
  <li>
    <swipe-actions name="alerts">
      <a class="alert" href="#alert-1"><strong>Deploy finished</strong><span>web-app · production · 2 min ago</span></a>
      <div slot="trailing">
        <button type="button" data-action="snooze" data-tone="neutral"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg><span>Snooze</span></button>
        <button type="button" data-action="clear" data-tone="danger" data-primary><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l.9 12.1a1 1 0 0 0 1 .9h7.2a1 1 0 0 0 1-.9L17.5 7M10 11v5M14 11v5"/></svg><span>Clear</span></button>
      </div>
    </swipe-actions>
  </li>
  <li>
    <swipe-actions name="alerts">
      <a class="alert" href="#alert-2"><strong>Payment received</strong><span>€1,280.00 from Harbor Studio · 1 h ago</span></a>
      <div slot="trailing">
        <button type="button" data-action="snooze" data-tone="neutral"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg><span>Snooze</span></button>
        <button type="button" data-action="clear" data-tone="danger" data-primary><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l.9 12.1a1 1 0 0 0 1 .9h7.2a1 1 0 0 0 1-.9L17.5 7M10 11v5M14 11v5"/></svg><span>Clear</span></button>
      </div>
    </swipe-actions>
  </li>
  <li>
    <swipe-actions name="alerts">
      <a class="alert" href="#alert-3"><strong>New sign-in</strong><span>Firefox on Linux, Berlin · 3 h ago</span></a>
      <div slot="trailing">
        <button type="button" data-action="snooze" data-tone="neutral"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg><span>Snooze</span></button>
        <button type="button" data-action="clear" data-tone="danger" data-primary><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l.9 12.1a1 1 0 0 0 1 .9h7.2a1 1 0 0 0 1-.9L17.5 7M10 11v5M14 11v5"/></svg><span>Clear</span></button>
      </div>
    </swipe-actions>
  </li>
  <li>
    <swipe-actions name="alerts">
      <a class="alert" href="#alert-4"><strong>Backup complete</strong><span>12.4 GB · yesterday</span></a>
      <div slot="trailing">
        <button type="button" data-action="snooze" data-tone="neutral"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg><span>Snooze</span></button>
        <button type="button" data-action="clear" data-tone="danger" data-primary><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l.9 12.1a1 1 0 0 0 1 .9h7.2a1 1 0 0 0 1-.9L17.5 7M10 11v5M14 11v5"/></svg><span>Clear</span></button>
      </div>
    </swipe-actions>
  </li>
</ul>
<p class="alerts-status visually-hidden" role="status"></p>
```
```css
.alerts-head { display: flex; align-items: center; justify-content: space-between; min-block-size: 4.5rem; padding: var(--space-4) var(--space-4) var(--space-2); }
.alerts-head h2 { margin: 0; font-size: var(--text-title); }
.alerts { display: grid; gap: var(--space-2); margin: 0; padding: 0 var(--space-3); list-style: none; }

/* Each notification is a card: the row and its actions share the rounded corners. */
.alerts swipe-actions { border-radius: var(--radius-xl); box-shadow: var(--shadow-border); }
.alert { --swipe-actions-row-bg: var(--color-bg-raised); display: grid; gap: 0.125rem; padding: var(--space-3) var(--space-4); color: inherit; text-decoration: none; }
.alert span { color: var(--color-text-secondary); font-size: var(--text-caption); }
.alerts li[inert] { overflow: clip; }
```
```js
const list = document.querySelector('.alerts')
const undo = document.querySelector('.alerts-undo')
const status = document.querySelector('.alerts-status')
let last

// Clear and snooze both take the card away; Undo brings back the last one.
list.addEventListener('action', async (event) => {
  const { action } = event.detail
  // Keep the card swiped away while it collapses, instead of sliding back first.
  event.preventDefault()
  const item = event.target.closest('li')
  const title = item.querySelector('strong').textContent
  // From the keyboard the card goes at once: keyboard actions don't animate.
  const keyboard = document.activeElement?.matches(':focus-visible') ?? false
  const hadFocus = item.contains(document.activeElement)
  last = { item, next: item.nextElementSibling }
  undo.hidden = false
  // Focus moves on before the card turns inert, which would drop it to the page.
  if (hadFocus) (item.nextElementSibling?.querySelector('a') ?? undo).focus()
  item.inert = true
  if (!keyboard) {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    const height = item.getBoundingClientRect().height
    await item.animate(
      reduce ? [{ opacity: 1 }, { opacity: 0 }] : [{ blockSize: `${height}px`, opacity: 1 }, { blockSize: '0px', opacity: 0 }],
      { duration: 200, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
    ).finished
  }
  item.remove()
  status.textContent = `${action === 'snooze' ? 'Snoozed' : 'Cleared'}: ${title}`
})

undo.addEventListener('click', () => {
  if (!last) return
  const { item, next } = last
  item.inert = false
  list.insertBefore(item, next?.isConnected ? next : null)
  item.querySelector('swipe-actions').open = ''
  item.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease' })
  last = undefined
  // The card comes back with focus on it, before Undo hides.
  item.querySelector('a').focus()
  undo.hidden = true
  status.textContent = `Restored: ${item.querySelector('strong').textContent}`
})
```
::

While a release would run the full swipe, the row has `:state(armed)`, and the skin sweeps the primary action's color over its whole side. Only an armed release runs it: a fling that lets go short of halfway through the room stops at the actions, however fast it was, so a quick flick never clears anything by accident. A side whose actions leave little room beside them (wide actions, large text) has no full swipe.

### A menu with the same actions

Swiping must never be the only way to an action (WCAG 2.5.7). Keyboard focus already reveals each action. A menu button inside the row gives people who can't swipe, or don't know they can, the same actions in one tap. Mark it `data-part="menu-button"`: a tap on an open row closes it and does nothing else, except on the menu button. Here the menu is a [`<dropdown-menu>`](/elements/dropdown-menu), and both paths run the same function.

::demo{title="Files" height="400"}
```html
<ul class="files" role="list" aria-label="Recent files">
  <li>
    <swipe-actions name="files">
      <div class="file">
        <a href="#file-1" id="file-1">Q3 report.pdf</a>
        <span>2.4 MB · edited today</span>
        <button type="button" data-part="menu-button" id="file-1-more" aria-label="Actions for" aria-labelledby="file-1-more file-1" commandfor="file-1-menu" command="toggle-popover"><svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><circle cx="5.5" cy="12" r="1.75"/><circle cx="12" cy="12" r="1.75"/><circle cx="18.5" cy="12" r="1.75"/></svg></button>
      </div>
      <div slot="trailing">
        <button type="button" data-action="share" data-tone="accent"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7"/></svg><span>Share</span></button>
        <button type="button" data-action="delete" data-tone="danger" data-primary><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l.9 12.1a1 1 0 0 0 1 .9h7.2a1 1 0 0 0 1-.9L17.5 7M10 11v5M14 11v5"/></svg><span>Delete</span></button>
      </div>
    </swipe-actions>
    <dropdown-menu id="file-1-menu" popover>
      <button type="button" role="menuitem" value="share">Share</button>
      <button type="button" role="menuitem" value="delete">Delete</button>
    </dropdown-menu>
  </li>
  <li>
    <swipe-actions name="files">
      <div class="file">
        <a href="#file-2" id="file-2">Brand guide.fig</a>
        <span>18 MB · edited Monday</span>
        <button type="button" data-part="menu-button" id="file-2-more" aria-label="Actions for" aria-labelledby="file-2-more file-2" commandfor="file-2-menu" command="toggle-popover"><svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><circle cx="5.5" cy="12" r="1.75"/><circle cx="12" cy="12" r="1.75"/><circle cx="18.5" cy="12" r="1.75"/></svg></button>
      </div>
      <div slot="trailing">
        <button type="button" data-action="share" data-tone="accent"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7"/></svg><span>Share</span></button>
        <button type="button" data-action="delete" data-tone="danger" data-primary><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l.9 12.1a1 1 0 0 0 1 .9h7.2a1 1 0 0 0 1-.9L17.5 7M10 11v5M14 11v5"/></svg><span>Delete</span></button>
      </div>
    </swipe-actions>
    <dropdown-menu id="file-2-menu" popover>
      <button type="button" role="menuitem" value="share">Share</button>
      <button type="button" role="menuitem" value="delete">Delete</button>
    </dropdown-menu>
  </li>
  <li>
    <swipe-actions name="files">
      <div class="file">
        <a href="#file-3" id="file-3">Team offsite.key</a>
        <span>96 MB · edited last week</span>
        <button type="button" data-part="menu-button" id="file-3-more" aria-label="Actions for" aria-labelledby="file-3-more file-3" commandfor="file-3-menu" command="toggle-popover"><svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><circle cx="5.5" cy="12" r="1.75"/><circle cx="12" cy="12" r="1.75"/><circle cx="18.5" cy="12" r="1.75"/></svg></button>
      </div>
      <div slot="trailing">
        <button type="button" data-action="share" data-tone="accent"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7"/></svg><span>Share</span></button>
        <button type="button" data-action="delete" data-tone="danger" data-primary><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l.9 12.1a1 1 0 0 0 1 .9h7.2a1 1 0 0 0 1-.9L17.5 7M10 11v5M14 11v5"/></svg><span>Delete</span></button>
      </div>
    </swipe-actions>
    <dropdown-menu id="file-3-menu" popover>
      <button type="button" role="menuitem" value="share">Share</button>
      <button type="button" role="menuitem" value="delete">Delete</button>
    </dropdown-menu>
  </li>
</ul>
<p class="files-log" role="status">Swipe a file, open its menu, or Tab to its actions.</p>
```
```css
.files { inline-size: min(100%, 26rem); margin: 0 auto; padding: 0; list-style: none; border-radius: var(--radius-xl); background: var(--color-bg-surface); box-shadow: var(--shadow-border); overflow: clip; }
.files > li + li { border-block-start: 1px solid var(--color-border-separator); }
.file { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; column-gap: var(--space-2); padding: var(--space-3) var(--space-2) var(--space-3) var(--space-4); }
.file a { color: inherit; font-weight: var(--weight-medium); text-decoration: none; }
.file span { grid-row: 2; color: var(--color-text-secondary); font-size: var(--text-caption); }
.file [data-part="menu-button"] { grid-row: 1 / span 2; grid-column: 2; inline-size: var(--control-height-sm); min-block-size: var(--control-height-sm); padding: 0; border-radius: var(--radius-full); background: transparent; box-shadow: none; color: var(--color-text-secondary); }
.files-log { inline-size: min(100%, 26rem); margin: var(--space-3) auto 0; color: var(--color-text-secondary); font-size: var(--text-caption); }
```
```js
const files = document.querySelector('.files')
const log = document.querySelector('.files-log')

function run(action, item) {
  const name = item.querySelector('a').textContent
  if (action === 'share') {
    log.textContent = `Shared ${name}`
    return false
  }
  // Delete: focus moves to the next file first, then the row goes.
  const next = item.nextElementSibling ?? item.previousElementSibling
  if (item.contains(document.activeElement)) next?.querySelector('a')?.focus()
  item.remove()
  log.textContent = `Deleted ${name}`
  return true
}

// A swipe or a tap on an action…
files.addEventListener('action', (event) => {
  if (run(event.detail.action, event.target.closest('li'))) event.preventDefault()
})
// …and the menu run the same code.
files.addEventListener('select', (event) => run(event.detail.item.value, event.target.closest('li')))
```
::

### Stop at the actions

Here Done and Delete are primary actions, yet with `full-swipe="false"` a long swipe stops at the actions, and nothing runs until you tap one: right for a list where every action matters equally. The reminders have no link inside, so when the keyboard closes a row, focus lands on the row itself. The `open` attribute shows a side, and follows the row as it opens and closes. Any button can open or close a row with `--open` (and `data-side="leading"` or `"trailing"`) and `--close`.

::demo{title="Reminders" height="380"}
```html
<div class="reminders">
  <div class="reminders-bar">
    <button type="button" commandfor="reminder-passport" command="--open" data-side="leading">Show done action</button>
    <button type="button" commandfor="reminder-passport" command="--close">Close</button>
  </div>
  <ul role="list" aria-label="Reminders">
    <li>
      <swipe-actions id="reminder-passport" name="reminders" full-swipe="false" open="trailing">
        <div class="reminder"><strong>Renew passport</strong><span>Tomorrow, 9:00</span></div>
        <div slot="leading">
          <button type="button" data-action="complete" data-tone="success" data-primary><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg><span>Done</span></button>
        </div>
        <div slot="trailing">
          <button type="button" data-action="later" data-tone="neutral"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg><span>Later</span></button>
          <button type="button" data-action="delete" data-tone="danger" data-primary><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l.9 12.1a1 1 0 0 0 1 .9h7.2a1 1 0 0 0 1-.9L17.5 7M10 11v5M14 11v5"/></svg><span>Delete</span></button>
        </div>
      </swipe-actions>
    </li>
    <li>
      <swipe-actions name="reminders" full-swipe="false">
        <div class="reminder"><strong>Water the plants</strong><span>Friday</span></div>
        <div slot="leading">
          <button type="button" data-action="complete" data-tone="success" data-primary><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg><span>Done</span></button>
        </div>
        <div slot="trailing">
          <button type="button" data-action="later" data-tone="neutral"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg><span>Later</span></button>
          <button type="button" data-action="delete" data-tone="danger" data-primary><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l.9 12.1a1 1 0 0 0 1 .9h7.2a1 1 0 0 0 1-.9L17.5 7M10 11v5M14 11v5"/></svg><span>Delete</span></button>
        </div>
      </swipe-actions>
    </li>
    <li>
      <swipe-actions name="reminders" full-swipe="false">
        <div class="reminder"><strong>Call the dentist</strong><span>Next week</span></div>
        <div slot="leading">
          <button type="button" data-action="complete" data-tone="success" data-primary><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg><span>Done</span></button>
        </div>
        <div slot="trailing">
          <button type="button" data-action="later" data-tone="neutral"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg><span>Later</span></button>
          <button type="button" data-action="delete" data-tone="danger" data-primary><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l.9 12.1a1 1 0 0 0 1 .9h7.2a1 1 0 0 0 1-.9L17.5 7M10 11v5M14 11v5"/></svg><span>Delete</span></button>
        </div>
      </swipe-actions>
    </li>
  </ul>
  <output class="reminders-log">openchange: trailing</output>
</div>
```
```css
.reminders { display: grid; gap: var(--space-3); inline-size: min(100%, 26rem); margin-inline: auto; }
.reminders-bar { display: flex; gap: var(--space-2); }
.reminders ul { margin: 0; padding: 0; list-style: none; border-radius: var(--radius-xl); background: var(--color-bg-surface); box-shadow: var(--shadow-border); overflow: clip; }
.reminders li + li { border-block-start: 1px solid var(--color-border-separator); }
.reminder { display: grid; gap: 0.125rem; padding: var(--space-3) var(--space-4); }
.reminder span { color: var(--color-text-secondary); font-size: var(--text-caption); }
.reminders-log { color: var(--color-text-secondary); font-family: var(--font-mono); font-size: var(--text-xs); }
```
```js
const reminders = document.querySelector('.reminders')
const log = document.querySelector('.reminders-log')
reminders.addEventListener('openchange', (event) => {
  log.textContent = `openchange: ${event.detail.side || 'closed'}`
})
reminders.addEventListener('action', (event) => {
  log.textContent = `action: ${event.detail.action} (${event.detail.reason})`
})
```
::

### Right to left

In right-to-left text the leading actions sit on the right and the trailing ones on the left, so the gestures mirror with the text. There is nothing to configure: the element follows `dir`.

::demo{title="Inbox in Hebrew" device="phone" dir="rtl" padding="0" align="start"}
```html
<h2 class="inbox-title" lang="he">דואר נכנס</h2>
<ul class="inbox" role="list" lang="he">
  <li data-unread>
    <swipe-actions name="inbox">
      <div slot="leading">
        <button type="button" data-action="read" data-tone="info" data-primary><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9.5 12 4l9 5.5V19a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="m3 9.5 9 6 9-6"/></svg><span data-read="נקרא" data-unread="לא נקרא">נקרא</span></button>
      </div>
      <a class="mail" href="#message-1">
        <span class="mail-state" data-state="unread">לא נקרא, </span><span class="mail-state" data-state="flagged">מסומן, </span>
        <span class="mail-from">נועה לוי</span><time>10:12</time>
        <span class="mail-subject">ארוחת צהריים ביום שישי?</span>
        <span class="mail-preview">הזמנתי שולחן לארבעה במסעדה החדשה ליד המשרד.</span>
      </a>
      <div slot="trailing">
        <button type="button" data-action="flag" data-tone="warning"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4.5h12.5l-2.5 4 2.5 4H5"/></svg><span>סימון</span></button>
        <button type="button" data-action="archive" data-tone="accent"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="4.5" rx="1"/><path d="M5 8.5V19a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8.5M10 12.5h4"/></svg><span>ארכיון</span></button>
        <button type="button" data-action="delete" data-tone="danger" data-primary><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l.9 12.1a1 1 0 0 0 1 .9h7.2a1 1 0 0 0 1-.9L17.5 7M10 11v5M14 11v5"/></svg><span>מחיקה</span></button>
      </div>
    </swipe-actions>
  </li>
  <li>
    <swipe-actions name="inbox">
      <div slot="leading">
        <button type="button" data-action="read" data-tone="info" data-primary><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9.5 12 4l9 5.5V19a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="m3 9.5 9 6 9-6"/></svg><span data-read="נקרא" data-unread="לא נקרא">לא נקרא</span></button>
      </div>
      <a class="mail" href="#message-2">
        <span class="mail-state" data-state="unread">לא נקרא, </span><span class="mail-state" data-state="flagged">מסומן, </span>
        <span class="mail-from">יונתן כהן</span><time>אתמול</time>
        <span class="mail-subject">סיכום הפגישה</span>
        <span class="mail-preview">מצורפות ההחלטות והמשימות לשבוע הבא.</span>
      </a>
      <div slot="trailing">
        <button type="button" data-action="flag" data-tone="warning"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4.5h12.5l-2.5 4 2.5 4H5"/></svg><span>סימון</span></button>
        <button type="button" data-action="archive" data-tone="accent"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="4.5" rx="1"/><path d="M5 8.5V19a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8.5M10 12.5h4"/></svg><span>ארכיון</span></button>
        <button type="button" data-action="delete" data-tone="danger" data-primary><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l.9 12.1a1 1 0 0 0 1 .9h7.2a1 1 0 0 0 1-.9L17.5 7M10 11v5M14 11v5"/></svg><span>מחיקה</span></button>
      </div>
    </swipe-actions>
  </li>
  <li>
    <swipe-actions name="inbox">
      <div slot="leading">
        <button type="button" data-action="read" data-tone="info" data-primary><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9.5 12 4l9 5.5V19a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="m3 9.5 9 6 9-6"/></svg><span data-read="נקרא" data-unread="לא נקרא">לא נקרא</span></button>
      </div>
      <a class="mail" href="#message-3">
        <span class="mail-state" data-state="unread">לא נקרא, </span><span class="mail-state" data-state="flagged">מסומן, </span>
        <span class="mail-from">ספריית העיר</span><time>יום ראשון</time>
        <span class="mail-subject">ההזמנה שלך מחכה</span>
        <span class="mail-preview">הספר ממתין לך בדלפק עד יום רביעי.</span>
      </a>
      <div slot="trailing">
        <button type="button" data-action="flag" data-tone="warning"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4.5h12.5l-2.5 4 2.5 4H5"/></svg><span>סימון</span></button>
        <button type="button" data-action="archive" data-tone="accent"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="4.5" rx="1"/><path d="M5 8.5V19a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8.5M10 12.5h4"/></svg><span>ארכיון</span></button>
        <button type="button" data-action="delete" data-tone="danger" data-primary><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l.9 12.1a1 1 0 0 0 1 .9h7.2a1 1 0 0 0 1-.9L17.5 7M10 11v5M14 11v5"/></svg><span>מחיקה</span></button>
      </div>
    </swipe-actions>
  </li>
</ul>
```
```css
.inbox-title { margin: 0; padding: var(--space-5) var(--space-4) var(--space-3); font-size: var(--text-title); }
.inbox { margin: 0; padding: 0; list-style: none; }
.inbox > li + li { border-block-start: 1px solid var(--color-border-separator); }
.inbox > li[inert] { overflow: clip; }

.mail {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 0.125rem var(--space-2);
  padding-block: var(--space-3);
  padding-inline: var(--space-6) var(--space-4);
  color: inherit;
  text-decoration: none;
}
/* The sender and the time share a baseline, though their sizes differ. */
.mail-from, .mail time { align-self: baseline; }
.mail time { color: var(--color-text-secondary); font-size: var(--text-caption); }
.mail-from { overflow: hidden; font-weight: var(--weight-medium); text-overflow: ellipsis; white-space: nowrap; }
.mail-subject, .mail-preview { grid-column: 1 / -1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mail-preview { color: var(--color-text-secondary); font-size: var(--text-control); }

/* Unread: a dot in the margin and a heavier sender. Flagged: a bar on the leading edge. The
   words are for screen readers, so the marks are never the only cue. */
.mail-state { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
li:not([data-unread]) .mail-state[data-state="unread"],
li:not([data-flagged]) .mail-state[data-state="flagged"] { display: none; }
[data-unread] .mail-from { font-weight: var(--weight-semibold); }
[data-unread] .mail::before,
[data-flagged] .mail::after {
  content: "";
  position: absolute;
  inset-inline-start: var(--space-2);
  border-radius: var(--radius-full);
}
[data-unread] .mail::before {
  inset-block-start: calc(var(--space-3) + 0.5lh - 0.3125rem);
  inline-size: 0.625rem;
  block-size: 0.625rem;
  background: var(--color-info-solid);
}
[data-flagged] .mail::after {
  inset-block: auto var(--space-3);
  inset-inline-start: calc(var(--space-2) + 0.1875rem);
  inline-size: 0.25rem;
  block-size: 1.25rem;
  background: var(--color-warning-solid);
}
/* Forced colors drop fills: the marks draw in the text color. */
@media (forced-colors: active) {
  [data-unread] .mail::before,
  [data-flagged] .mail::after { background: CanvasText; }
}
```
```js
const inbox = document.querySelector('.inbox')

inbox.addEventListener('action', (event) => {
  const item = event.target.closest('li')
  switch (event.detail.action) {
    case 'read': {
      const unread = item.toggleAttribute('data-unread')
      // The button names what it does next: "Read" on an unread message.
      const label = item.querySelector('[data-action="read"] span')
      label.textContent = unread ? label.dataset.read : label.dataset.unread
      break
    }
    case 'flag':
      item.toggleAttribute('data-flagged')
      break
    default:
      // Archive and delete: keep the row swiped away while it collapses, then remove it.
      event.preventDefault()
      collapse(item)
  }
})

async function collapse(item) {
  // From the keyboard (Enter on an action), the row goes at once: keyboard actions don't animate.
  const keyboard = document.activeElement?.matches(':focus-visible') ?? false
  // Focus moves on before the row turns inert, which would drop it to the page.
  const next = item.nextElementSibling ?? item.previousElementSibling
  if (item.contains(document.activeElement)) next?.querySelector('a')?.focus()
  item.inert = true
  if (!keyboard) {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    const height = item.getBoundingClientRect().height
    const keyframes = reduce
      ? [{ opacity: 1 }, { opacity: 0 }]
      : [{ blockSize: `${height}px`, opacity: 1 }, { blockSize: '0px', opacity: 0 }]
    await item.animate(keyframes, { duration: 200, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }).finished
  }
  item.remove()
}
```
::

### In a framework

The element takes properties and fires DOM events, so frameworks bind it like any element. In Vue:

```vue [MessageRow.vue]
<script setup lang="ts">
const props = defineProps<{ id: string; subject: string }>()
const emit = defineEmits<{ remove: [id: string] }>()

function onAction(event: CustomEvent<{ action: string }>) {
  if (event.detail.action !== 'delete') return
  event.preventDefault() // keep the row swiped away while the list removes it
  emit('remove', props.id)
}
</script>

<template>
  <swipe-actions name="inbox" @action="onAction">
    <RouterLink :to="`/messages/${id}`">{{ subject }}</RouterLink>
    <div slot="trailing">
      <button type="button" data-action="delete" data-tone="danger" data-primary>Delete</button>
    </div>
  </swipe-actions>
</template>
```

In React 19, pass `onaction` and `onopenchange` as props (the event names are lowercase), or add the listeners in an effect.

## API

::api{tag="swipe-actions"}
::

## Styling

The element draws nothing: the host scrolls and snaps, and the skin (or your CSS) draws the row and the action slabs.

| State | When |
| --- | --- |
| `:state(open-leading)`, `:state(open-trailing)` | The row rests with that side open, including after a full swipe that is held there. |
| `:state(swiping)` | The row is moving: a finger, a trackpad, a mouse or a glide. |
| `:state(dragging)` | A mouse is holding the row. Snapping is off. |
| `:state(moving)` | The row is gliding into place (a released drag, `open`, a command, closing after an action), or a finger or wheel caught it mid-glide. Snapping is off. |
| `:state(armed)` | A release now would run a full swipe, or a full swipe holds the row swiped away. |

| Part | What it is |
| --- | --- |
| `::part(spacer-leading)`, `::part(spacer-trailing)` | The room a full swipe travels through, beside each side's actions. It exists only while that side has a usable `data-primary`, and has no look. |

| Timeline or variable | Value |
| --- | --- |
| `--swipe` | The row's scroll timeline, on the inline axis. Bind keyframes to it to follow the whole swipe. |
| `--leading-size`, `--trailing-size` | The width of each side's actions, in pixels. |

| Skin token | Default | Override on any ancestor |
| --- | --- | --- |
| `--swipe-actions-row-bg` | `var(--color-bg-surface)` | `--swipe-actions-row-bg-override` (what the row is painted on; it must be opaque) |
| `--swipe-actions-action-width` | `4.75rem` | `--swipe-actions-action-width-override` (the narrowest an action gets) |
| `--swipe-actions-action-padding` | `var(--space-3)` | `--swipe-actions-action-padding-override` |
| `--swipe-actions-icon-size` | `1.375rem` | `--swipe-actions-icon-size-override` |

Each action takes its color from its `data-tone`: `danger` for destructive actions, `warning`, `success`, `info` or `neutral`, and `accent` when it has none. The skin paints the primary action through the room beside it, so a long swipe shows one color from the actions to the edge, and grows each icon and label in as its action enters the row, on a view timeline (the trailing actions enter through the timeline's `entry` range, the leading ones back through its `exit` range). A `neutral` action is a quiet mid-tone slab, for secondary actions like snooze.

To follow the swipe yourself, bind keyframes to a view timeline of an action (how far it has come into the row), or to `--swipe`, and guard them with `@supports`:

```css
@supports (animation-timeline: view()) {
  swipe-actions [slot="trailing"] svg {
    animation: tilt linear both;
    animation-timeline: view(inline);
    animation-range: entry;
  }
}

@keyframes tilt {
  from { rotate: -30deg; }
}
```

## Accessibility

::keyboard-map
---
keys:
  - keys: [Tab]
    action: Moves through the row's controls in order, leading actions, the row, trailing actions. Focus on an action opens its side at once; focus on the row closes it; tabbing out of the row closes it behind you.
  - keys: [Enter, Space]
    action: On an action, runs it. The row closes without animating and focus moves to the row, never staying on an action that scrolled out of view.
  - keys: [Escape]
    action: While focus is in the row, closes it and moves focus to the row, unless focus is in a menu or dialog inside the row. A row opened by a swipe closes with a tap elsewhere.
---
::

- **No APG pattern.** There is no ARIA pattern for swipe rows: the actions are plain buttons in reading order, and the optional menu follows the [menu button pattern](https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/).
- **No swipe-only paths (WCAG 2.5.7).** The actions are real buttons, always in the accessibility tree and the tab order, even while they are scrolled out of view. Screen reader users reach them in reading order without swiping. For touch users who can't swipe, add a menu button with the same actions, as in [the menu example](#a-menu-with-the-same-actions).
- **Name the actions.** A visible label is best; icon-only actions need an `aria-label`. The row keeps its own role and name: the element adds no role to the host.
- **Destructive actions.** A full swipe runs its action without asking. Offer undo afterwards rather than a confirmation before, and announce the result in a live region, as the notifications example does.
- **Focus after removal.** When your code removes a row that held focus, move focus to the next row: the element can't know where it should go.
- **Targets.** Action slabs are full-height and at least 4.75rem wide, larger than the 44px touch target. Focus rings sit inside the slabs and the row, in a color that contrasts with each fill, because the scrolling row clips anything outside it.
- **Motion.** Swipes are native scrolling. Glides use the default spring, and keyboard moves never animate. Under reduced motion, programmatic moves jump, a released mouse drag glides without the throw's speed, and labels fade in instead of growing.
- **Forced colors.** Each action gets an edge, and the armed primary action turns `Highlight`.

## Platform

::tiers{tag="swipe-actions"}
::

- **Scroll snap** does the moving everywhere; without script the row still scrolls to its trailing actions.
- **Without `scrollend`** (Safari before 26.2) the element waits for scrolling to stop before it reports the side or runs a full swipe.
- **`overscroll-behavior`** keeps a swipe from scrolling the page or going back in history. Every engine supports `overscroll-behavior-x: contain` on a scroller that overflows, as a row always does; only scrollers without overflow still differ between engines.
- **Without scroll-driven animations** (Firefox) the skin's labels simply sit still, and animations you bind to `--swipe` inside the actions are scrubbed from the row's scroll with Motion, loaded only when there are some. In right-to-left rows, Chromium's view timelines don't follow the mirrored axis, so the labels sit still there too.
- **Without invoker commands** (`--open`, `--close`), load `webui.dev/polyfills`.

## Patterns

::card-grid
:pattern-card{name="swipe-list"}
::
