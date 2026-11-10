# Anti‑patterns

Each of these looks reasonable and fails someone. They are encoded as `avoid` entries in the decision data, so they also appear in "Not when" on the affected pages.

| Instead of | Do | Why |
|---|---|---|
| a confirm dialog for a reversible action | do it, then show a toast with Undo | it costs every person an extra step to protect a few; undo protects everyone at no cost |
| a modal the system opens on its own | a banner, a toast or an inline callout; a modal only for irreversible loss, security or a legal gate | the person loses their place for something they didn't ask for |
| a tooltip with a link or button inside | a popover (`pop-over`), or a hover card for previews | `popover=hint` closes when the pointer leaves, and keyboard and touch users can't reach it |
| an anchored popover on a phone | let `pop-over` `adaptive` present it as a sheet | small targets near the edge, and the keyboard covers it |
| a carousel for essential content | a list or grid in flow | most people never swipe past the first slide |
| tabs that navigate between pages | links in a `nav`, with `aria-current` | tabs promise in‑place switching; the back button breaks |
| a drag as the only way to reorder or dismiss | a keyboard path and a visible button as well | not everyone can drag; WCAG 2.5.7 |
| a context menu as the only path to an action | the same action in a toolbar, menu or swipe | context menus are hidden by design |
| a toast as the only signal for an error in a field | an inline error next to the field, linked with `aria-errormessage` | the toast disappears; the error stays relevant |
| sound or vibration as the only feedback | a visible change, plus an announcement | many people have both off |
| color alone to show a state | color plus text, icon or shape | color‑blind people, `monochrome` and forced colors |
| editing that swaps a value for a bigger box | inline editing that keeps the box, the type size and the position | layout shift breaks the person's place |
| a permission prompt on page load | ask at the point of need, with a fallback when it is denied | people say no to prompts they don't understand |
| a spinner when the shape of the content is known | a skeleton | it shows what's coming and prevents layout shift |
| animating a keyboard action the person repeats often (command palette, search) | open it instantly | motion on high‑frequency actions feels slow |
