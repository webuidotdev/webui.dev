---
title: Command palette
description: A ⌘K dialog to search and run commands, with groups, keywords, shortcuts and nested pages.
---

Press ⌘K (Ctrl+K on Windows and Linux), type a few letters, press Enter. The palette finds commands by name or by the words people use for them, shows their shortcuts, and opens nested pages for commands that need a choice, such as the theme. It opens and closes instantly: people use it many times a day, from the keyboard.

::demo{title="Command palette" height="560"}
```html [command-palette.html]
<div class="command-palette-demo">
  <button type="button" class="command-palette-trigger" commandfor="command-palette" command="show-modal" aria-keyshortcuts="Meta+K">
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><circle cx="7" cy="7" r="4.25"/><path d="m10.25 10.25 3 3"/></svg>
    <span>Search or run a command</span>
    <kbd data-size="sm"><kbd>⌘</kbd><kbd>K</kbd></kbd>
  </button>
  <output class="command-palette-result" for="command-palette"></output>

  <dialog id="command-palette" class="command-palette" closedby="any" aria-label="Command palette">
    <combo-box inline>
      <div class="command-palette-search">
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><circle cx="7" cy="7" r="4.25"/><path d="m10.25 10.25 3 3"/></svg>
        <span class="command-palette-page" hidden></span>
        <input aria-label="Search commands" placeholder="Type a command or search…" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" autofocus>
      </div>

      <div data-part="listbox">
        <div role="group" aria-labelledby="command-palette-suggestions">
          <div data-part="group-label" id="command-palette-suggestions">Suggestions</div>
          <div role="option" data-value="new-issue" data-keywords="create add task ticket bug">
            <svg data-part="icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><circle cx="8" cy="8" r="5.75"/><path d="M8 5.5v5M5.5 8h5"/></svg>
            <span data-part="label">New issue</span>
            <kbd data-part="shortcut"><kbd>C</kbd></kbd>
          </div>
          <div role="option" data-value="search-issues" data-keywords="find filter query">
            <svg data-part="icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><circle cx="7" cy="7" r="4.25"/><path d="m10.25 10.25 3 3"/></svg>
            <span data-part="label">Search issues</span>
            <kbd data-part="shortcut"><kbd>/</kbd></kbd>
          </div>
          <div role="option" data-value="theme" data-page="theme" data-keywords="appearance dark light mode color scheme">
            <svg data-part="icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><circle cx="8" cy="8" r="5.75"/><path d="M8 2.25v11.5A5.75 5.75 0 0 0 8 2.25Z" fill="currentColor" stroke="none"/></svg>
            <span data-part="label">Change theme…</span>
          </div>
        </div>

        <div role="group" aria-labelledby="command-palette-navigation">
          <div data-part="group-label" id="command-palette-navigation">Go to</div>
          <div role="option" data-value="inbox" data-keywords="notifications mentions">
            <svg data-part="icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="M2.25 9.25 4 3.75h8l1.75 5.5v3a1 1 0 0 1-1 1H3.25a1 1 0 0 1-1-1v-3Z"/><path d="M2.5 9.25h3l1 1.5h3l1-1.5h3"/></svg>
            <span data-part="label">Inbox</span>
            <kbd data-part="shortcut"><kbd>G</kbd><kbd>I</kbd></kbd>
          </div>
          <div role="option" data-value="projects" data-keywords="roadmap boards">
            <svg data-part="icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><rect x="2.25" y="2.25" width="4.5" height="4.5" rx="1"/><rect x="9.25" y="2.25" width="4.5" height="4.5" rx="1"/><rect x="2.25" y="9.25" width="4.5" height="4.5" rx="1"/><rect x="9.25" y="9.25" width="4.5" height="4.5" rx="1"/></svg>
            <span data-part="label">Projects</span>
            <kbd data-part="shortcut"><kbd>G</kbd><kbd>P</kbd></kbd>
          </div>
          <div role="option" data-value="settings" data-keywords="preferences account profile options">
            <svg data-part="icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M2.75 4.75h6.5m3 0h1M2.75 11.25h1m3 0h6.5"/><circle cx="10.75" cy="4.75" r="1.5"/><circle cx="5.25" cy="11.25" r="1.5"/></svg>
            <span data-part="label">Settings</span>
            <kbd data-part="shortcut"><kbd>G</kbd><kbd>S</kbd></kbd>
          </div>
        </div>

        <div role="group" aria-labelledby="command-palette-actions">
          <div data-part="group-label" id="command-palette-actions">Actions</div>
          <div role="option" data-value="copy-link" data-keywords="share url clipboard">
            <svg data-part="icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="m6.75 9.25 2.5-2.5"/><path d="M8.5 4.75 9.75 3.5a2.47 2.47 0 0 1 3.5 3.5L12 8.25M7.5 11.25 6.25 12.5a2.47 2.47 0 0 1-3.5-3.5L4 7.75"/></svg>
            <span data-part="label">Copy link to this page</span>
          </div>
          <div role="option" data-value="sign-out" data-keywords="log out logout exit">
            <svg data-part="icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.25 13.25h-2.5a1 1 0 0 1-1-1v-8.5a1 1 0 0 1 1-1h2.5M10.25 11l3-3-3-3M13 8H6.25"/></svg>
            <span data-part="label">Sign out</span>
          </div>
        </div>
      </div>

      <p data-part="empty" hidden>No commands match. Try another word.</p>

      <footer class="command-palette-footer" aria-hidden="true">
        <span><kbd>↑</kbd><kbd>↓</kbd> to move</span>
        <span><kbd>↵</kbd> to run</span>
        <span class="command-palette-back" hidden><kbd>⌫</kbd> to go back</span>
        <span><kbd>esc</kbd> to close</span>
      </footer>
    </combo-box>

    <!-- A nested page: its options replace the list when "Change theme…" is chosen. -->
    <template data-page="theme" data-title="Theme">
      <div role="option" data-value="scheme:light" data-keywords="bright day">
        <svg data-part="icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><circle cx="8" cy="8" r="2.75"/><path d="M8 1.75v1.5M8 12.75v1.5M1.75 8h1.5M12.75 8h1.5M3.6 3.6l1.05 1.05M11.35 11.35l1.05 1.05M3.6 12.4l1.05-1.05M11.35 4.65l1.05-1.05"/></svg>
        <span data-part="label">Light</span>
      </div>
      <div role="option" data-value="scheme:dark" data-keywords="night dim">
        <svg data-part="icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="M13.25 9.5A5.5 5.5 0 0 1 6.5 2.75a5.5 5.5 0 1 0 6.75 6.75Z"/></svg>
        <span data-part="label">Dark</span>
      </div>
      <div role="option" data-value="scheme:system" data-keywords="auto device default os">
        <svg data-part="icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><rect x="2.25" y="3" width="11.5" height="8" rx="1"/><path d="M6 13.5h4" stroke-linecap="round"/></svg>
        <span data-part="label">Match the system</span>
      </div>
    </template>
  </dialog>
</div>
```

```css [command-palette.css]
@layer ui.components {
  /* The trigger reads as a search field: an icon, a prompt and the shortcut. */
  .command-palette-demo {
    display: grid;
    justify-items: center;
    gap: var(--space-3);
  }

  .command-palette-trigger {
    gap: var(--space-2);
    inline-size: min(100%, 20rem);
    padding-inline: calc(var(--space-3) - 2px) var(--space-2);
    color: var(--color-text-secondary);
    font-weight: var(--weight-regular);

    & > svg {
      flex: none;
      inline-size: 1rem;
      block-size: 1rem;
    }

    & > span {
      flex: 1;
      text-align: start;
    }

    & > kbd {
      flex: none;
    }
  }

  .command-palette-result {
    min-block-size: 1lh;
    color: var(--color-text-secondary);
    font-size: var(--text-caption);
  }

  /*
    The palette opens near the top, where the eye already is, and stays there while results
    come and go. It is used many times a day and opened from the keyboard, so it neither
    animates in nor out (the dialog's base entrance and the phone sheet are turned off).
  */
  .command-palette {
    --combo-box-max-height-override: min(22rem, 60dvh);
    --combo-box-option-height-override: var(--control-height-md);
    inline-size: min(40rem, 100% - 2 * var(--space-4));
    max-inline-size: none;
    max-block-size: calc(100dvh - 2 * var(--space-4));
    margin-block: min(14vh, 8rem) auto;
    padding: 0;
    overflow: hidden;
    opacity: 1;
    scale: none;
    translate: none;
    transition: none;

    &::backdrop {
      opacity: 1;
      transition: none;
    }

    & > combo-box {
      display: flex;
      flex-direction: column;
      max-block-size: inherit;
    }

    /* The list takes what the field and the footer leave, and scrolls. */
    & [data-part~="listbox"] {
      flex: 0 1 auto;
      min-block-size: 0;
    }
  }

  /* On phones it sits at the top, clear of the status bar in a full-screen app. */
  @media (width < 40rem) {
    .command-palette:modal {
      --command-palette-top: calc(var(--space-2) + env(safe-area-inset-top, 0px));
      inline-size: calc(100% - 2 * var(--space-2));
      max-block-size: calc(100dvh - var(--command-palette-top) - var(--space-2));
      margin-block: var(--command-palette-top) auto;
      margin-inline: auto;
      padding-block-end: 0;
      border-radius: var(--radius-xl);
    }
  }

  /* The search row: a large borderless field over a hairline. */
  .command-palette-search {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding-inline: var(--space-4);
    border-block-end: 1px solid var(--color-border-separator);
    color: var(--color-text-secondary);

    & > svg {
      flex: none;
      inline-size: 1.125rem;
      block-size: 1.125rem;
    }

    & > input {
      flex: 1;
      min-inline-size: 0;
      min-block-size: 3.25rem;
      padding: 0;
      border: 0;
      border-radius: 0;
      background: none;
      color: var(--color-text-primary);
      font-size: var(--text-heading);
      outline: none;
    }
  }

  /* The page you are on, as a chip before the field. */
  .command-palette-page {
    flex: none;
    padding: var(--space-1) var(--space-2);
    border-radius: var(--radius-md);
    background-color: var(--color-bg-active);
    color: var(--color-text-primary);
    font-size: var(--text-caption);
    font-weight: var(--weight-medium);
    line-height: var(--leading-caption);
  }

  /* Key hints: quiet, and only where there is a keyboard to press them. */
  .command-palette-footer {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1) var(--space-4);
    padding: var(--space-2) var(--space-4);
    border-block-start: 1px solid var(--color-border-separator);
    color: var(--color-text-secondary);
    font-size: var(--text-caption);
    line-height: var(--leading-caption);

    & > span {
      display: inline-flex;
      align-items: center;
      gap: var(--space-1);
    }

    & kbd {
      font-size: 0.75rem;
    }
  }

  /* Key hints only where there is a keyboard. */
  @media (pointer: coarse) {
    .command-palette-footer,
    .command-palette-trigger > kbd {
      display: none;
    }
  }

  @media (forced-colors: active) {
    .command-palette-search,
    .command-palette-footer {
      border-color: CanvasText;
    }

    .command-palette-page {
      border: 1px solid CanvasText;
    }
  }
}
```

```js [command-palette.js]
/**
 * Runs the command palette: a chosen option runs its command and closes the dialog; an option
 * with data-page opens a nested page (Backspace or Escape on the empty field goes back).
 *
 * ⌘K (Ctrl+K elsewhere) comes from the button's aria-keyshortcuts. Start webui.dev/hotkeys
 * once in your app's entry module:
 *
 *   import { init } from 'webui.dev/hotkeys'
 *   init()
 *
 * Replace run() with your own commands.
 */
for (const dialog of document.querySelectorAll('dialog.command-palette')) {
  const palette = dialog.querySelector('combo-box')
  const input = palette?.querySelector('input')
  const list = palette?.querySelector('[data-part~="listbox"]')
  const crumb = dialog.querySelector('.command-palette-page')
  const back = dialog.querySelector('.command-palette-back')
  const result = document.querySelector(`output[for="${dialog.id}"]`)
  if (!palette || !input || !list) continue

  // The first page, kept to come back to.
  const home = [...list.childNodes].map((node) => node.cloneNode(true))
  let page = ''

  /** Empties the field the way typing would, so the list shows everything again. */
  const clearField = () => {
    input.value = ''
    input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'deleteContent' }))
  }

  const show = (name) => {
    const template = name ? dialog.querySelector(`template[data-page="${name}"]`) : null
    if (name && !template) return
    page = name
    list.replaceChildren(...(template ? [template.content.cloneNode(true)] : home.map((node) => node.cloneNode(true))))
    if (crumb) {
      crumb.textContent = template?.dataset.title ?? ''
      crumb.hidden = !template
    }
    if (back) back.hidden = !template
    clearField()
  }

  const run = (value, option) => {
    if (value.startsWith('scheme:')) {
      const scheme = value.slice('scheme:'.length)
      if (scheme === 'system') document.documentElement.removeAttribute('data-color-scheme')
      else document.documentElement.setAttribute('data-color-scheme', scheme)
    } else if (value === 'copy-link') {
      navigator.clipboard?.writeText(location.href).catch(() => {})
    }
    if (result) result.textContent = `Ran “${option.querySelector('[data-part~="label"]')?.textContent ?? value}”`
  }

  palette.addEventListener('select', (event) => {
    // The field keeps the search, not the command's name.
    event.preventDefault()
    const { option, value } = event.detail
    if (option.dataset.page) return show(option.dataset.page)
    dialog.close()
    run(value, option)
  })

  // On a nested page, Backspace or Escape on the empty field goes back instead of closing.
  dialog.addEventListener(
    'keydown',
    (event) => {
      if (!page || event.target !== input || input.value !== '') return
      if (event.key !== 'Backspace' && event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      show('')
    },
    true,
  )

  // Every opening starts fresh, on the first page.
  dialog.addEventListener('close', () => {
    if (page) show('')
    else if (input.value) clearField()
  })
}
```

```js [demo-setup.js]
// This demo frame only: the docs site serves the shortcut module from its own CDN path.
// In your app, import { init } from 'webui.dev/hotkeys' instead (see The code below).
import { init } from '/ui/cdn/hotkeys.js'
init()
```
::

## Built from

- A native `<dialog>` opened with `command="show-modal"` and closed with `closedby="any"`: Escape, a press outside, and focus returning to the button come from the platform.
- [`<combo-box inline>`](/elements/combo-box): the list stays in view, the best match is highlighted as you type, and Enter runs it. Groups hide when nothing in them matches.
- `aria-keyshortcuts="Meta+K"` on the button and [`webui.dev/hotkeys`](/getting-started/installation), which presses it on ⌘K and shows the shortcut the right way per platform.
- A script that runs commands and swaps the list for nested pages kept in `<template>`s.

## The code

The HTML, CSS and JavaScript are in the demo above. Add them to your project with the CLI:

```sh
npx webui.dev add command-palette
```

Start the shortcuts once, in your entry module:

```js
import { init } from 'webui.dev/hotkeys'
init()
```

Each command is an option. Its `data-value` names the command, `data-keywords` holds the other words people type ("preferences" finds Settings), and `[data-part=shortcut]` shows its own key:

```html
<div role="option" data-value="settings" data-keywords="preferences account profile options">
  <svg data-part="icon" aria-hidden="true">…</svg>
  <span data-part="label">Settings</span>
  <kbd data-part="shortcut"><kbd>G</kbd><kbd>S</kbd></kbd>
</div>
```

The script cancels the element's `select` event, so the field keeps the search instead of the command's name, then closes the dialog and calls `run()`. Replace `run()` with your own commands.

## Variants

- **Nested pages.** An option with `data-page="theme"` swaps the list for the `<template data-page="theme">`. A chip names the page; Backspace or Escape on the empty field goes back.
- **Search results.** Add `filter="none"` and answer the `search` event to mix records from your server (documents, people) with the commands, as in [async search](/patterns/async-search).
- **Recent commands.** Keep the last few in a "Recent" group at the top of the first page.

## Accessibility

- The dialog is named "Command palette" and the field "Search commands"; focus lands in the field when the palette opens and goes back to the button when it closes.
- As you type, a polite announcement says how many commands match. The announcement moves into the dialog, where screen readers still hear it.
- Escape clears the search first, then closes the palette. On a nested page it goes back first.
- Icons are hidden from assistive technology; each command's text says what it does. The key hints in the footer are hidden too: they repeat the keyboard behavior, and they hide on touch screens.

## Motion

- None, on purpose. The palette is opened from the keyboard, many times a day, and animation would only make it feel slower. The dialog's entrance and the phone sheet of the base styles are turned off.
- Highlights follow the keys and the pointer at once, without fading.

## Platform

::tiers{pattern="command-palette"}
::

Without invoker commands or `closedby`, load `webui.dev/polyfills`. On phones the palette sits at the top of the screen, above the keyboard.

## Learned from

Command menus in editors and productivity apps: Raycast, Linear and the cmdk library, whose keywords, groups and nested pages this pattern follows.
