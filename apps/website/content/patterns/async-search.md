---
title: Async search
description: A search field whose suggestions come from a server as you type, with loading and empty states and stale answers aborted.
---

A search box that asks your server for suggestions while you type. It waits for a pause, shows a spinner while the answer is on its way, drops answers that arrive too late, and says so when nobody matches. Enter searches for whatever you typed.

::demo{pattern="async-search" height="500" align="start"}
::

## Built from

- [`<combo-box>`](/elements/combo-box) with `filter="none"` (the server filters) and `free` (any text is a valid search).
- The element's `search` event: fired 150 ms after typing stops, with the query and an `AbortSignal` that the next search aborts.
- `loading` on the element, which shows the spinner in the field and the "Searching…" row, and holds back the empty message.
- A small script that fetches and renders the options with `document.createElement`.

## The code

The HTML, CSS and JavaScript are in the demo above. Add them to your project with the CLI:

```sh
npx webui.dev add async-search
```

The demo answers from a list in memory. Swap `searchPeople()` for your endpoint and pass the signal along:

```js
box.addEventListener('search', async (event) => {
  const { query, signal } = event.detail
  box.loading = true
  try {
    const response = await fetch(`/api/people?q=${encodeURIComponent(query)}`, { signal })
    render(await response.json())
    box.loading = false
  } catch {
    // Aborted: a newer search owns the loading state.
  }
})
```

The element notices new options on its own: no refresh call.

## Variants

- **Pick a record.** Drop `free` to make the value one of the results, such as an assignee's id in `data-value`. Text that names nobody goes back to the last choice.
- **Recent searches.** When the query is empty, render the last few searches instead of nothing, in a group named "Recent".
- **Slower servers.** Raise `debounce` to 250–300 ms to send fewer requests; keep it under 400 ms so the field still feels live.

## Accessibility

- Nothing is highlighted until the arrows move into the list, so Enter keeps your own words.
- A polite announcement reads the number of results once they arrive, or the empty message. While results load, the list is `aria-busy`.
- A failed request shows a message under the field, as an alert.
- The typed letters are marked in each name with weight, not color alone.

## Motion

- The popup grows out of the field on a pointer open, and appears at once when typing opens it.
- The spinner keeps turning under reduced motion (more slowly): it reports status.
- The list's height changes at once as results arrive: they arrive while you type, and typing never animates. The popup floats above the page, so nothing below it moves.
- While results load, the "Searching…" row replaces the field's spinner, so there is one loading cue at a time.

## Platform

::tiers{pattern="async-search"}
::

## Learned from

Search fields in team directories and package registries, and the asynchronous examples of headless combobox libraries.
