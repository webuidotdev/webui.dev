---
title: Dropdown menu
description: An actions menu behind a "More actions" button, with icons, shortcuts, a submenu and a destructive action.
---

The menu behind a "More actions" button: a column of actions with icons and shortcuts, a submenu for moving the document, and a destructive action set apart at the end. Open it with the keyboard to see focus land on the first action, or with the pointer and rest on "Move to" to open the submenu.

::demo{pattern="dropdown-menu" height="420" align="start" padding="48px"}
::

## Built from

- [`<dropdown-menu>`](/elements/dropdown-menu) twice: the actions, and the "Move to" submenu opened by one of its items.
- The design system's ghost icon button (`data-variant="ghost" data-icon-only`) for the trigger, and `data-tone="danger"` on the destructive item.
- Invoker commands: `commandfor` with `toggle-popover` on the trigger and on the submenu item.

## The code

The HTML and CSS are in the demo above. Add them to your project with the CLI:

```sh
npx webui.dev add dropdown-menu
```

It writes `dropdown-menu.html` and `dropdown-menu.css` into `ui/dropdown-menu/`. Run an action from the `select` event:

```js
document.getElementById('document-actions').addEventListener('select', (event) => {
  if (event.detail.value === 'delete') confirmDelete()
})
```

## Variants

- **Without icons.** Remove the `<svg>`s; the labels line up on their own.
- **Checkable settings.** Use `role="menuitemcheckbox"` items with `aria-checked` and `data-keep-open`, as in the [element's examples](/elements/dropdown-menu#check-and-radio-items).
- **Another side.** `placement="block-start span-inline-start"` opens it above the button, for toolbars at the bottom of the screen.

## Accessibility

- The trigger gets `aria-haspopup="menu"` and `aria-expanded`, and is named "More actions"; the menu is named after it.
- Enter, Space or ArrowDown open the menu on its first action, ArrowUp on its last. Arrow keys, Home, End and typing a label move between actions; → opens "Move to" and ← closes it; Escape closes one level and focus returns to the trigger.
- Shortcuts are in `aria-keyshortcuts`, and the visual `<kbd>` is hidden from screen readers so they hear it once.
- "Delete" is set apart by a separator and colored as destructive; its name says what it does, so color isn't the only cue.

## Motion

- A pointer open grows the menu out of the button: `scale(0.95)` and opacity over 200 ms on `--ease-out`, leaving in 150 ms. Keyboard opens and closes are instant.
- The submenu only fades, in 125 ms, since it opens on hover many times over. The highlight moves at once.
- Under reduced motion the menu only fades.

## Platform

::tiers{pattern="dropdown-menu"}
::

Browsers without anchor positioning center the menu in the viewport. Load `webui.dev/polyfills` for browsers without invoker commands.

## Learned from

The layout of icons, labels and shortcuts, and the forgiving diagonal path into submenus, follow macOS menus and desktop editors such as Figma.
