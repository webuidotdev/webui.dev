---
title: App shell
description: The whole layout of an app, with a header, a sidebar that becomes a drawer, a tab bar that tucks away on phones, a command palette, settings in a sheet, and toasts.
---

The frame an app lives in. On a wide screen the navigation is a sidebar next to the content. On phones and tablets it moves into a drawer that you swipe back to close, and on phones a floating tab bar holds the main destinations. The bar shrinks to its icons while you scroll down. ⌘K opens a command palette, settings open in a sheet, and a toast confirms what you just did.

::demo{pattern="app-shell" device="phone" padding="0" align="start"}
::

This is the shell of the app starter. To start a whole project with it, including the boilerplate head, icons, manifest and security headers, run `npx webui.dev new my-app --template app`.

## Built from

- A native [`<dialog>`](https://developer.mozilla.org/docs/Web/HTML/Element/dialog) for each modal task, opened with `command="show-modal"` and closed with `closedby="any"`.
- [`<sheet-view>`](/elements/sheet-view): `side="start"` for the [drawer](/patterns/drawer), and `detents="medium large"` for the settings [sheet](/patterns/sheet).
- [`<scroll-area>`](/elements/scroll-area) around `<main>`. Its direction states drive the [minimizing tab bar](/patterns/minimizing-tab-bar) through `:has()`.
- [`<combo-box inline>`](/elements/combo-box) in the [command palette](/patterns/command-palette): groups, keywords, arrow keys and Enter.
- [`<toast-region>`](/elements/toast-region) for confirmations, as in the [toast stack](/patterns/toast-stack).
- [`<hint-popover>`](/elements/hint-popover) on the icon buttons, as in the [tooltip](/patterns/tooltip) pattern.
- A small script that runs the palette's commands, closes the drawer when a link is followed, and shows the toast.

## The code

The HTML, CSS and JavaScript are in the demo above. Add them to your project with the CLI:

```sh
npx webui.dev add app-shell
```

The markup is a page's whole `<body>`. Load the script after it:

```html
<script type="module" src="/ui/app-shell/app-shell.js"></script>
```

Commands are options in the palette. Each one says what it does in a data attribute, and `data-keywords` lists other words that should find it:

```html
<div role="option" data-value="projects" data-href="/projects" data-keywords="work tasks all">…Projects</div>
<div role="option" data-value="new-project" data-dialog="new-project" data-keywords="create add">…New project</div>
<div role="option" data-value="theme" data-action="scheme" data-keywords="dark light mode">…Switch theme</div>
```

`data-href` opens a page, `data-dialog` opens the dialog with that id, and `data-action` runs an action you add in the script. The script opens pages with `location.assign()`. With a client-side router, pass your router's navigation to `setup({ navigate })`.

## Variants

- **Sidebar only.** An app used on desktops can drop the tab bar and the drawer. Keep `.app-sidebar` visible at every width and remove the menu button.
- **More tabs.** The bar fits four or five items on a 360px phone. Put everything else in the drawer or the palette.
- **Toasts at the top.** Set `position="top-center"` on the region. Then the stack no longer needs to clear the tab bar.
- **A settings page.** When settings grow past a few rows, make them a page and keep the sheet for quick switches.

## Accessibility

- A skip link comes first and moves focus to `<main id="main" tabindex="-1">`. Header, navigation, search and main are landmarks.
- The sidebar and the drawer hold the same links, but only one of them is shown at a time. The tab bar is named "Tabs", separate from the main navigation.
- The drawer, the palette and settings are modal dialogs. The page behind them is inert, Escape closes them, and focus returns to the button that opened them.
- The palette's field is a combobox. Its options are grouped under "Pages" and "Actions", and the number of results is announced as you type.
- Toasts are announced politely and never take focus. Alt+T moves focus to them.
- Icon buttons have text names. Their hints show on keyboard focus, and a hint that only repeats the name isn't read twice.
- The tab bar comes back whenever keyboard focus is inside it. Its labels only fade, so screen readers read every tab.

## Motion

- The drawer slides in over 500 ms on `--ease-drawer` and follows the finger when you swipe it back. The settings sheet rises the same way and drags between half and full height.
- The tab bar shrinks and grows on the default spring, so a quick change of direction turns it around mid-way.
- The palette neither animates in nor out. You open it many times a day, and mostly from the keyboard.
- Toasts enter from the bottom edge in 400 ms and leave the same way.
- Under reduced motion the drawer and the sheet open and close without sliding, though they still follow the finger. The tab bar only fades its labels, and toasts fade.

## Platform

::tiers{pattern="app-shell"}
::

## Learned from

The sidebar that turns into a drawer follows Material Design's navigation drawer. The minimizing tab bar and the resizable settings sheet follow iOS, and the command palette follows the ones in desktop code editors.
