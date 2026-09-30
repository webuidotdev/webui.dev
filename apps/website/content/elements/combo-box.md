---
title: Combo box
description: A text field with a list of suggestions that filters as you type. Autocomplete, async search, searchable selects and command palettes, from one native input.
tag: combo-box
category: Forms
wave: W2
status: experimental
apg: https://www.w3.org/WAI/ARIA/apg/patterns/combobox/
---

`<combo-box>` turns a native `<input>` and a list of options you write into one accessible combobox. Typing filters the options, ranks them and highlights the best match, so Enter picks it. `data-keywords` adds the other names people type. The list opens as a popup anchored to the field, or stays in view for a command palette. When results come from a server, the element fires a debounced `search` event with an `AbortSignal` and picks up the options you render. It submits its value with its form, strict by default: the value is always one of the options.

::demo{title="Flying from" height="520" align="start"}
```html [autocomplete.html]
<form class="autocomplete">
  <div class="field">
    <label for="autocomplete-from">Flying from</label>
    <combo-box id="autocomplete-box" name="from" required>
      <div data-part="field">
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.5 13.5 8 11V8.25l4.75 2v-1.5L8 5.75V2.5a1 1 0 0 0-2 0v3.25L1.25 8.75v1.5l4.75-2V11l1.5 2.5"/></svg>
        <input id="autocomplete-from" placeholder="City or airport" autocomplete="off" autocapitalize="off" spellcheck="false" required aria-describedby="autocomplete-hint">
        <button type="button" data-part="clear" commandfor="autocomplete-box" command="--clear" aria-label="Clear"></button>
      </div>
      <div data-part="popup">
        <div data-part="listbox">
          <div role="option" data-value="KBP" data-label="Kyiv (KBP)" data-keywords="kiev boryspil ukraine">
            <span data-part="text"><span data-part="label">Kyiv Boryspil</span><span data-part="description">Kyiv, Ukraine</span></span>
            <span data-part="meta">KBP</span>
          </div>
          <div role="option" data-value="LWO" data-label="Lviv (LWO)" data-keywords="lemberg danylo halytskyi ukraine">
            <span data-part="text"><span data-part="label">Lviv Danylo Halytskyi</span><span data-part="description">Lviv, Ukraine</span></span>
            <span data-part="meta">LWO</span>
          </div>
          <div role="option" data-value="WAW" data-label="Warsaw (WAW)" data-keywords="warszawa chopin okecie poland">
            <span data-part="text"><span data-part="label">Warsaw Chopin</span><span data-part="description">Warsaw, Poland</span></span>
            <span data-part="meta">WAW</span>
          </div>
          <div role="option" data-value="KRK" data-label="Kraków (KRK)" data-keywords="krakow cracow balice poland">
            <span data-part="text"><span data-part="label">Kraków John Paul II</span><span data-part="description">Kraków, Poland</span></span>
            <span data-part="meta">KRK</span>
          </div>
          <div role="option" data-value="VNO" data-label="Vilnius (VNO)" data-keywords="wilno lithuania">
            <span data-part="text"><span data-part="label">Vilnius International</span><span data-part="description">Vilnius, Lithuania</span></span>
            <span data-part="meta">VNO</span>
          </div>
          <div role="option" data-value="BER" data-label="Berlin (BER)" data-keywords="brandenburg willy brandt germany">
            <span data-part="text"><span data-part="label">Berlin Brandenburg</span><span data-part="description">Berlin, Germany</span></span>
            <span data-part="meta">BER</span>
          </div>
          <div role="option" data-value="VIE" data-label="Vienna (VIE)" data-keywords="wien schwechat austria">
            <span data-part="text"><span data-part="label">Vienna International</span><span data-part="description">Vienna, Austria</span></span>
            <span data-part="meta">VIE</span>
          </div>
          <div role="option" data-value="CDG" data-label="Paris (CDG)" data-keywords="charles de gaulle roissy france">
            <span data-part="text"><span data-part="label">Paris Charles de Gaulle</span><span data-part="description">Paris, France</span></span>
            <span data-part="meta">CDG</span>
          </div>
          <div role="option" data-value="LIS" data-label="Lisbon (LIS)" data-keywords="lisboa humberto delgado portugal">
            <span data-part="text"><span data-part="label">Lisbon Humberto Delgado</span><span data-part="description">Lisbon, Portugal</span></span>
            <span data-part="meta">LIS</span>
          </div>
          <div role="option" data-value="TLL" data-label="Tallinn (TLL)" data-keywords="lennart meri estonia" aria-disabled="true">
            <span data-part="text"><span data-part="label">Tallinn Lennart Meri</span><span data-part="description">No flights this season</span></span>
            <span data-part="meta">TLL</span>
          </div>
        </div>
        <p data-part="empty" hidden>No airports match. Try a city or a three-letter code.</p>
      </div>
    </combo-box>
    <small data-part="hint" id="autocomplete-hint">Type a city, an airport or its code, like “WAW”.</small>
  </div>
  <button type="submit" data-variant="solid">Find flights</button>
</form>
```

```css [autocomplete.css]
@layer ui.components {
  .autocomplete {
    display: grid;
    gap: var(--space-5);
    inline-size: min(100%, 24rem);

    & > button[type="submit"] {
      justify-self: start;
    }
  }

  /* The airport code is a key: monospaced figures, so codes line up down the list. */
  .autocomplete [data-part~="meta"] {
    font-family: var(--font-mono);
    letter-spacing: var(--tracking-caps);
  }
}
```
::

## Anatomy

::anatomy{tag="combo-box"}
```html
<label for="from">From</label>                   <!-- names the field and the list -->
<combo-box id="from-box" name="from">             <!-- the value, the form data, filtering and keys -->
  <div data-part="field">                         <!-- optional: the box the popup anchors to -->
    <svg aria-hidden="true">…</svg>               <!-- icons -->
    <input id="from" autocomplete="off">          <!-- role=combobox; keeps focus the whole time -->
    <button type="button" data-part="clear"
            commandfor="from-box" command="--clear" aria-label="Clear"></button>
    <button type="button" data-part="trigger" aria-label="Show airports"></button>  <!-- optional toggle -->
  </div>
  <div data-part="popup">                         <!-- optional surface: messages, a header, a footer -->
    <div data-part="listbox">                     <!-- role=listbox; the popup when there is no popup part -->
      <div role="option" data-value="KBP" data-keywords="kiev boryspil">Kyiv</div>
      <div role="group" aria-labelledby="abroad">
        <div data-part="group-label" id="abroad">Abroad</div>
        <div role="option" data-value="WAW">Warsaw</div>
      </div>
    </div>
    <p data-part="loading" hidden>Searching…</p>  <!-- shown while loading -->
    <p data-part="empty" hidden>No airports match.</p>   <!-- shown when nothing matches -->
  </div>
</combo-box>
```
::

- **The input is yours** and keeps focus the whole time: options are highlighted with `aria-activedescendant`, and presses in the list never take focus away. Give it `autocomplete="off"`, so the browser's own suggestions don't cover the list, and put `name` on `<combo-box>`, which submits the value.
- **Options are `[role=option]`**, anywhere inside `[data-part=listbox]`, optionally in `[role=group]`s with a `[data-part=group-label]`. `data-value` is what the form gets; the label is what the field shows once chosen: `data-label`, else `aria-label`, else a `[data-part=label]` inside, else the option's text without icons, descriptions, `kbd` and `aria-hidden` parts. `aria-disabled="true"` makes an option unchoosable.
- **Rich rows** use the same `data-part` names as select-picker: `icon`, `avatar` (with `data-initials`), `text`, `label`, `description`, `meta`, `shortcut`. A separator is a `[data-part=separator]` with `role="none"`: a listbox may only hold options and groups.
- **Messages** (`empty`, `loading`) start `hidden`; the element shows them. Inside the popup they keep it open; outside it they show under the field.
- **Nothing is reordered.** The element hides what doesn't match, and the groups and separators left empty. Order your options (or your server's results) the way people should read them.
- **Without JavaScript** the input is a plain text field. A popup list stays hidden until the element loads; an `inline` list shows as it is.

## Examples

### Async search

Set `filter="none"` when your server does the filtering. When typing pauses (`debounce`, 150 ms by default), the element fires `search` with the query and an `AbortSignal`. Set `loading`, fetch with the signal, render the options and clear `loading`. The next search aborts the previous one, so a slow answer never lands on top of a newer one. With `free`, Enter submits whatever is typed, like any search box.

::demo{title="Team search" height="500" align="start"}
```html [async-search.html]
<form class="async-search" role="search" action="/search">
  <label class="async-search-label" for="async-search-query">Search the team</label>
  <combo-box id="async-search-box" name="q" filter="none" free>
    <div data-part="field">
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><circle cx="7" cy="7" r="4.25"/><path d="m10.25 10.25 3 3"/></svg>
      <input id="async-search-query" type="search" placeholder="Name, role or team" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search">
      <button type="button" data-part="clear" commandfor="async-search-box" command="--clear" aria-label="Clear"></button>
    </div>
    <div data-part="popup">
      <div data-part="listbox" aria-label="People"></div>
      <p data-part="loading" hidden>Searching…</p>
      <p data-part="empty" hidden>Nobody matches. Try a first name or a team.</p>
    </div>
    <p class="async-search-error" role="alert" hidden>The search didn’t go through. Check your connection and type again.</p>
  </combo-box>
  <output class="async-search-result" for="async-search-query"></output>
</form>
```

```css [async-search.css]
@layer ui.components {
  .async-search {
    display: grid;
    gap: var(--space-2);
    inline-size: min(100%, 26rem);
  }

  .async-search-label {
    font-weight: var(--weight-medium);
  }

  /* The typed letters, in the name: heavier, not highlighted like a search result page. */
  .async-search mark {
    background: none;
    color: inherit;
    font-weight: var(--weight-semibold);
  }

  .async-search-error {
    padding-block-start: var(--space-2);
    color: var(--color-danger-text);
    font-size: var(--text-caption);
    line-height: var(--leading-caption);
  }

  .async-search-result {
    min-block-size: 1lh;
    color: var(--color-text-secondary);
    font-size: var(--text-caption);
  }
}
```

```js [async-search.js]
/**
 * Loads suggestions for <combo-box filter="none"> from a server. The element fires `search`
 * once typing pauses, with the query and an AbortSignal that the next search aborts: pass it to
 * fetch() and stale answers never land. Replace searchPeople() with your endpoint, for example:
 *
 *   const response = await fetch(`/api/people?q=${encodeURIComponent(query)}`, { signal })
 *   return response.json()
 *
 * The demo answers from a list in memory, after a delay like a real network's.
 */
const PEOPLE = [
  ['Ada Lovelace', 'Engineering lead', 'Platform'],
  ['Alan Turing', 'Research engineer', 'Machine learning'],
  ['Grace Hopper', 'Staff engineer', 'Compilers'],
  ['Katherine Johnson', 'Data scientist', 'Analytics'],
  ['Margaret Hamilton', 'Head of reliability', 'Platform'],
  ['Hedy Lamarr', 'Hardware engineer', 'Devices'],
  ['Linus Pauling', 'Product manager', 'Growth'],
  ['Dorothy Vaughan', 'Engineering manager', 'Analytics'],
  ['Tim Berners-Lee', 'Web architect', 'Frontend'],
  ['Radia Perlman', 'Network engineer', 'Infrastructure'],
  ['Barbara Liskov', 'Principal engineer', 'Platform'],
  ['Edsger Dijkstra', 'Algorithms engineer', 'Search'],
  ['Frances Allen', 'Performance engineer', 'Compilers'],
  ['Annie Easley', 'Frontend engineer', 'Frontend'],
  ['Claude Shannon', 'Research lead', 'Machine learning'],
  ['Shafi Goldwasser', 'Security engineer', 'Security'],
  ['Mary Jackson', 'Designer', 'Design systems'],
  ['Evelyn Boyd Granville', 'Mobile engineer', 'Devices'],
  ['Adele Goldberg', 'Design engineer', 'Design systems'],
  ['Joan Clarke', 'Security researcher', 'Security'],
].map(([name, role, team]) => ({ name, role, team }))

function searchPeople(query, signal) {
  return new Promise((resolve, reject) => {
    const words = query.toLocaleLowerCase().split(/\s+/).filter(Boolean)
    const matches = PEOPLE.filter((person) => {
      const text = `${person.name} ${person.role} ${person.team}`.toLocaleLowerCase()
      return words.every((word) => text.includes(word))
    }).slice(0, 8)
    const timer = setTimeout(() => resolve(matches), 250 + Math.random() * 350)
    signal.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(signal.reason)
    })
  })
}

/** The name with the typed letters marked, built as nodes (no HTML strings). */
function highlighted(text, query) {
  const at = query ? text.toLocaleLowerCase().indexOf(query.toLocaleLowerCase()) : -1
  if (at < 0) return [document.createTextNode(text)]
  const mark = document.createElement('mark')
  mark.textContent = text.slice(at, at + query.length)
  return [document.createTextNode(text.slice(0, at)), mark, document.createTextNode(text.slice(at + query.length))]
}

function optionFor(person, query) {
  const option = document.createElement('div')
  option.setAttribute('role', 'option')
  option.dataset.value = person.name
  const avatar = document.createElement('span')
  avatar.dataset.part = 'avatar'
  avatar.dataset.initials = person.name.split(' ').map((word) => word[0]).slice(0, 2).join('')
  avatar.setAttribute('aria-hidden', 'true')
  const text = document.createElement('span')
  text.dataset.part = 'text'
  const label = document.createElement('span')
  label.dataset.part = 'label'
  label.append(...highlighted(person.name, query.trim()))
  const description = document.createElement('span')
  description.dataset.part = 'description'
  description.textContent = `${person.role} · ${person.team}`
  text.append(label, description)
  option.append(avatar, text)
  return option
}

for (const box of document.querySelectorAll('.async-search combo-box')) {
  const list = box.querySelector('[data-part~="listbox"]')
  const error = box.querySelector('.async-search-error')
  const form = box.closest('form')
  const result = form?.querySelector('.async-search-result')

  box.addEventListener('search', async (event) => {
    const { query, signal } = event.detail
    if (error) error.hidden = true
    if (!query.trim()) {
      list.replaceChildren()
      box.loading = false
      return
    }
    box.loading = true
    try {
      const people = await searchPeople(query, signal)
      list.replaceChildren(...people.map((person) => optionFor(person, query)))
      box.loading = false
    } catch (reason) {
      // Aborted: a newer search is already on its way and owns the loading state.
      if (signal.aborted) return
      box.loading = false
      list.replaceChildren()
      if (error) error.hidden = false
      console.error(reason)
    }
  })

  // The demo shows what the form would send instead of leaving the page.
  form?.addEventListener('submit', (event) => {
    event.preventDefault()
    const query = new FormData(form).get('q')
    if (result) result.textContent = query ? `Searching for “${query}”` : ''
  })
}
```
::

### Searchable select

Strict is the default: the value is always one of the options, and text that names none goes back to the choice when you leave the field. A `[data-part=trigger]` opens the whole list without taking focus from the field, and `value` on the element is the default, which a form reset restores.

::demo{title="Time zone" height="560" align="start"}
```html [searchable-select.html]
<form class="searchable-select">
  <div class="field">
    <label for="searchable-select-zone">Time zone</label>
    <combo-box name="timezone" value="Europe/Kyiv" required>
      <div data-part="field">
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="8" cy="8" r="5.75"/><path d="M2.25 8h11.5M8 2.25c1.6 1.55 2.4 3.47 2.4 5.75S9.6 12.2 8 13.75C6.4 12.2 5.6 10.28 5.6 8S6.4 3.8 8 2.25Z"/></svg>
        <input id="searchable-select-zone" placeholder="Search time zones" autocomplete="off" autocapitalize="off" spellcheck="false" required aria-describedby="searchable-select-hint">
        <button type="button" data-part="trigger" aria-label="Show time zones"></button>
      </div>
      <div data-part="popup">
        <div data-part="listbox">
          <div role="group" aria-labelledby="searchable-select-europe">
            <div data-part="group-label" id="searchable-select-europe">Europe</div>
            <div role="option" data-value="Europe/London" data-keywords="uk britain dublin lisbon gmt"><span data-part="label">London</span><span data-part="meta">UTC+1</span></div>
            <div role="option" data-value="Europe/Paris" data-keywords="france berlin madrid rome amsterdam cet"><span data-part="label">Paris</span><span data-part="meta">UTC+2</span></div>
            <div role="option" data-value="Europe/Warsaw" data-keywords="poland krakow prague vienna"><span data-part="label">Warsaw</span><span data-part="meta">UTC+2</span></div>
            <div role="option" data-value="Europe/Kyiv" data-keywords="kiev ukraine lviv odesa eet"><span data-part="label">Kyiv</span><span data-part="meta">UTC+3</span></div>
            <div role="option" data-value="Europe/Helsinki" data-keywords="finland tallinn riga vilnius"><span data-part="label">Helsinki</span><span data-part="meta">UTC+3</span></div>
            <div role="option" data-value="Europe/Istanbul" data-keywords="turkey ankara"><span data-part="label">Istanbul</span><span data-part="meta">UTC+3</span></div>
          </div>
          <div role="group" aria-labelledby="searchable-select-americas">
            <div data-part="group-label" id="searchable-select-americas">Americas</div>
            <div role="option" data-value="America/Los_Angeles" data-keywords="pacific san francisco seattle vancouver pt"><span data-part="label">Los Angeles</span><span data-part="meta">UTC−7</span></div>
            <div role="option" data-value="America/Denver" data-keywords="mountain phoenix calgary mt"><span data-part="label">Denver</span><span data-part="meta">UTC−6</span></div>
            <div role="option" data-value="America/Chicago" data-keywords="central dallas mexico city ct"><span data-part="label">Chicago</span><span data-part="meta">UTC−5</span></div>
            <div role="option" data-value="America/New_York" data-keywords="eastern toronto boston miami et"><span data-part="label">New York</span><span data-part="meta">UTC−4</span></div>
            <div role="option" data-value="America/Sao_Paulo" data-keywords="brazil rio buenos aires"><span data-part="label">São Paulo</span><span data-part="meta">UTC−3</span></div>
          </div>
          <div role="group" aria-labelledby="searchable-select-asia">
            <div data-part="group-label" id="searchable-select-asia">Asia and Pacific</div>
            <div role="option" data-value="Asia/Dubai" data-keywords="uae abu dhabi gulf"><span data-part="label">Dubai</span><span data-part="meta">UTC+4</span></div>
            <div role="option" data-value="Asia/Kolkata" data-keywords="india mumbai delhi bangalore ist"><span data-part="label">Kolkata</span><span data-part="meta">UTC+5:30</span></div>
            <div role="option" data-value="Asia/Singapore" data-keywords="kuala lumpur manila"><span data-part="label">Singapore</span><span data-part="meta">UTC+8</span></div>
            <div role="option" data-value="Asia/Tokyo" data-keywords="japan osaka seoul jst"><span data-part="label">Tokyo</span><span data-part="meta">UTC+9</span></div>
            <div role="option" data-value="Australia/Sydney" data-keywords="melbourne canberra aest"><span data-part="label">Sydney</span><span data-part="meta">UTC+10</span></div>
            <div role="option" data-value="Pacific/Auckland" data-keywords="new zealand wellington nzst"><span data-part="label">Auckland</span><span data-part="meta">UTC+12</span></div>
          </div>
        </div>
        <p data-part="empty" hidden>No time zone by that name. Try a city nearby.</p>
      </div>
    </combo-box>
    <small data-part="hint" id="searchable-select-hint">Search by city or country. Offsets are for today.</small>
  </div>
  <button type="submit" data-variant="solid">Save</button>
</form>
```

```css [searchable-select.css]
@layer ui.components {
  .searchable-select {
    display: grid;
    gap: var(--space-5);
    inline-size: min(100%, 22rem);

    & > button[type="submit"] {
      justify-self: start;
    }
  }
}
```

```js [demo.js]
// Shows what the form would send.
const form = document.querySelector('.searchable-select')
form.addEventListener('submit', (event) => {
  event.preventDefault()
  form.querySelector('button[type="submit"]').textContent = `Saved ${new FormData(form).get('timezone')}`
})
```
::

### Command palette

`inline` keeps the list in view under the field, with the best match highlighted, so Enter runs it. Put it in a `<dialog>` opened with ⌘K (`aria-keyshortcuts` and `webui.dev/hotkeys`), cancel the `select` event to run the command instead of filling the field, and swap the options for a nested page. The palette doesn't animate: people open it from the keyboard, many times a day.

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
// In your app, use the main.js below.
import { init } from '/ui/cdn/hotkeys.js'
init()
```
::

In your app, start the shortcut module once, in your entry module, and ⌘K (Ctrl+K elsewhere) presses the button:

```js [main.js]
import { init } from 'webui.dev/hotkeys'
init()
```

### Inline completion

With `aria-autocomplete="both"` on the input, the rest of the best match is typed for you and selected, so another letter replaces it and Backspace removes it. `filter="startswith"` keeps the list to options that begin with what you typed.

::demo{title="Language" height="380" align="start" scheme="dark"}
```html
<div class="field language">
  <label for="language">Language</label>
  <combo-box name="language" filter="startswith">
    <input id="language" aria-autocomplete="both" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Search languages">
    <div data-part="listbox">
      <div role="option" data-value="en">English</div>
      <div role="option" data-value="et">Estonian</div>
      <div role="option" data-value="fi">Finnish</div>
      <div role="option" data-value="fr">French</div>
      <div role="option" data-value="de">German</div>
      <div role="option" data-value="pl">Polish</div>
      <div role="option" data-value="pt">Portuguese</div>
      <div role="option" data-value="es">Spanish</div>
      <div role="option" data-value="uk" data-keywords="ukrainian">Українська</div>
    </div>
  </combo-box>
</div>
```

```css
.language {
  inline-size: min(100%, 18rem);
}
```
::

### On a phone

At phone width the popup still matches the field's width and flips above the field when there's no room below, for example once the on-screen keyboard is up. On a real touch screen the rows and the clear button also grow to 44 px and the field keeps a 16 px font, so the page doesn't zoom in. This frame only narrows the width, so it shows the desktop sizes: open the page on a phone to see those.

::demo{title="Flying from" device="phone" align="start"}
```html [autocomplete.html]
<form class="autocomplete">
  <div class="field">
    <label for="autocomplete-from">Flying from</label>
    <combo-box id="autocomplete-box" name="from" required>
      <div data-part="field">
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.5 13.5 8 11V8.25l4.75 2v-1.5L8 5.75V2.5a1 1 0 0 0-2 0v3.25L1.25 8.75v1.5l4.75-2V11l1.5 2.5"/></svg>
        <input id="autocomplete-from" placeholder="City or airport" autocomplete="off" autocapitalize="off" spellcheck="false" required aria-describedby="autocomplete-hint">
        <button type="button" data-part="clear" commandfor="autocomplete-box" command="--clear" aria-label="Clear"></button>
      </div>
      <div data-part="popup">
        <div data-part="listbox">
          <div role="option" data-value="KBP" data-label="Kyiv (KBP)" data-keywords="kiev boryspil ukraine">
            <span data-part="text"><span data-part="label">Kyiv Boryspil</span><span data-part="description">Kyiv, Ukraine</span></span>
            <span data-part="meta">KBP</span>
          </div>
          <div role="option" data-value="LWO" data-label="Lviv (LWO)" data-keywords="lemberg danylo halytskyi ukraine">
            <span data-part="text"><span data-part="label">Lviv Danylo Halytskyi</span><span data-part="description">Lviv, Ukraine</span></span>
            <span data-part="meta">LWO</span>
          </div>
          <div role="option" data-value="WAW" data-label="Warsaw (WAW)" data-keywords="warszawa chopin okecie poland">
            <span data-part="text"><span data-part="label">Warsaw Chopin</span><span data-part="description">Warsaw, Poland</span></span>
            <span data-part="meta">WAW</span>
          </div>
          <div role="option" data-value="KRK" data-label="Kraków (KRK)" data-keywords="krakow cracow balice poland">
            <span data-part="text"><span data-part="label">Kraków John Paul II</span><span data-part="description">Kraków, Poland</span></span>
            <span data-part="meta">KRK</span>
          </div>
          <div role="option" data-value="VNO" data-label="Vilnius (VNO)" data-keywords="wilno lithuania">
            <span data-part="text"><span data-part="label">Vilnius International</span><span data-part="description">Vilnius, Lithuania</span></span>
            <span data-part="meta">VNO</span>
          </div>
          <div role="option" data-value="BER" data-label="Berlin (BER)" data-keywords="brandenburg willy brandt germany">
            <span data-part="text"><span data-part="label">Berlin Brandenburg</span><span data-part="description">Berlin, Germany</span></span>
            <span data-part="meta">BER</span>
          </div>
          <div role="option" data-value="VIE" data-label="Vienna (VIE)" data-keywords="wien schwechat austria">
            <span data-part="text"><span data-part="label">Vienna International</span><span data-part="description">Vienna, Austria</span></span>
            <span data-part="meta">VIE</span>
          </div>
          <div role="option" data-value="CDG" data-label="Paris (CDG)" data-keywords="charles de gaulle roissy france">
            <span data-part="text"><span data-part="label">Paris Charles de Gaulle</span><span data-part="description">Paris, France</span></span>
            <span data-part="meta">CDG</span>
          </div>
          <div role="option" data-value="LIS" data-label="Lisbon (LIS)" data-keywords="lisboa humberto delgado portugal">
            <span data-part="text"><span data-part="label">Lisbon Humberto Delgado</span><span data-part="description">Lisbon, Portugal</span></span>
            <span data-part="meta">LIS</span>
          </div>
          <div role="option" data-value="TLL" data-label="Tallinn (TLL)" data-keywords="lennart meri estonia" aria-disabled="true">
            <span data-part="text"><span data-part="label">Tallinn Lennart Meri</span><span data-part="description">No flights this season</span></span>
            <span data-part="meta">TLL</span>
          </div>
        </div>
        <p data-part="empty" hidden>No airports match. Try a city or a three-letter code.</p>
      </div>
    </combo-box>
    <small data-part="hint" id="autocomplete-hint">Type a city, an airport or its code, like “WAW”.</small>
  </div>
  <button type="submit" data-variant="solid">Find flights</button>
</form>
```

```css [autocomplete.css]
@layer ui.components {
  .autocomplete {
    display: grid;
    gap: var(--space-5);
    inline-size: min(100%, 24rem);

    & > button[type="submit"] {
      justify-self: start;
    }
  }

  /* The airport code is a key: monospaced figures, so codes line up down the list. */
  .autocomplete [data-part~="meta"] {
    font-family: var(--font-mono);
    letter-spacing: var(--tracking-caps);
  }
}
```
::

### Datalist

The smallest combo box is a native `<datalist>`: the browser draws the suggestions, and it works before any script loads. The element adds what the input lacks: a value that must match an option (or any text with `free`), `select` and `change` on a choice, `search` for suggestions from a server, and the `has-value`, `empty` and `loading` states. It adds no ARIA: the input is already a native combobox.

::demo{title="Fruit" height="260" align="start"}
```html
<div class="field fruit">
  <label for="fruit">Favorite fruit</label>
  <combo-box name="fruit" free>
    <input id="fruit" list="fruits" placeholder="Type a fruit">
    <datalist id="fruits">
      <option value="Apple"></option>
      <option value="Apricot"></option>
      <option value="Banana"></option>
      <option value="Cherry"></option>
      <option value="Mango"></option>
      <option value="Peach"></option>
    </datalist>
  </combo-box>
</div>
```

```css
.fruit {
  inline-size: min(100%, 16rem);
}
```
::

### In a framework

`value`, `open` and `loading` are properties as well as attributes, `change` fires once per committed value, and `select` carries the option. The input's own `input` events still bubble for live text.

```vue [PersonField.vue]
<script setup lang="ts">
import { ref } from 'vue'

const person = ref('')
const loading = ref(false)
const results = ref<{ id: string; name: string }[]>([])

async function search(event: CustomEvent<{ query: string; signal: AbortSignal }>) {
  const { query, signal } = event.detail
  loading.value = true
  try {
    const response = await fetch(`/api/people?q=${encodeURIComponent(query)}`, { signal })
    results.value = await response.json()
    loading.value = false
  } catch (error) {
    // Aborted by a newer search, which owns the loading state.
    if (signal.aborted) return
    loading.value = false
    results.value = []
    console.error(error) // show an error message under the field
  }
}
</script>

<template>
  <label for="person">Assignee</label>
  <combo-box name="assignee" filter="none" :value="person" :loading="loading"
             @search="search" @change="person = ($event.target as HTMLElement & { value: string }).value">
    <input id="person" autocomplete="off">
    <div data-part="popup">
      <div data-part="listbox">
        <div v-for="item in results" :key="item.id" role="option" :data-value="item.id">{{ item.name }}</div>
      </div>
      <p data-part="empty" hidden>Nobody matches.</p>
    </div>
  </combo-box>
</template>
```

## API

::api{tag="combo-box"}
::

- **`value`** is the committed value: the chosen option's `data-value` (or its label), or the typed text with `free`. The `value` attribute is the default, restored on form reset. Setting the property shows that option's label in the field and fires nothing.
- **`strict`** (default) and **`free`**: in a strict field, text that names no option goes back to the choice when the field commits (focus leaves, or Enter); an empty field clears the value. Text that equals an option's label chooses that option, in both modes.
- **`filter`**: `contains` (default), `startswith`, `fuzzy` (the letters in order, so "stg" finds Settings) or `none`. Matching ignores case and accents. Ranking highlights exact matches first, then prefixes, word starts, anything inside a word, and all typed words anywhere; keywords rank just below the label.
- **`inline`** keeps the list in view (command palettes); **`open`** reflects the popup and opens it when set; **`placement`** places the popup in `position-area` keywords (`block-end span-inline-end`), flipping when there is no room.
- **`loading`**, **`debounce`**, **`required`** and **`name`** work as their names say; `required` blocks the form while the value is empty, with the browser's own message.
- **`disabled`** on `<combo-box>` (or a disabled `<fieldset>` around it) makes it inert and leaves its value out of the form: typing, keys, clicks and commands do nothing, and the input gets `aria-disabled="true"`. A `readonly` or `disabled` input never opens the list, and Escape and `--clear` leave it as it is.
- **Commands**, from any button with `commandfor`: `--open` (focuses the field and opens the list), `--close` and `--clear` (empties the field and the value, and fires `change`; a clear button inside the element hands focus back to the field).
- **Events:** `search` (`{ query, signal }`), `select` (`{ option, value }`, cancelable: cancel it to keep the field and the value as they are) and `change` (native `Event`, once per changed commit). The input's own `change` and `select` (text selection) events stop at the input, so the element's are the only ones you hear; its `input` events bubble as usual.

## Styling

The default look lives in the `combo-box` skin: the input or the `[data-part=field]` box reads as the design system's text field, and the popup as its popover surface.

| State | When |
|---|---|
| `:state(open)` | The list is showing: the popup is open, or the list is `inline` |
| `:state(inline)` | `inline` is set |
| `:state(loading)` | `loading` is set: the skin shows a spinner at the end of the field |
| `:state(empty)` | A query matches nothing |
| `:state(has-value)` | The value isn't empty |
| `:state(instant)` | The popup opened or closed from the keyboard, or on a choice: skip the animation |
| `:state(side-top)`, `:state(side-bottom)` … | Where the popup ended up after flipping |
| `:state(fallback)` | No anchor positioning: the popup sits in flow below the field |

On your markup: `[data-highlighted]` on the option the keys or the pointer are on, `[aria-selected="true"]` on the chosen one, `[aria-disabled="true"]`, and `hidden` on whatever filtering hides. An option you hide yourself stays hidden and out of reach. `combo-box:disabled` matches a disabled element, and the skin dims its field.

| Custom property | What |
|---|---|
| `--list-height` | The list's content height, measured by the element as results change. The default skin doesn't use it; a skin of your own can |
| `--transform-origin` | The field's center on the popup's facing edge, so the popup grows out of the field |
| `--anchor-width`, `--available-height` | The field's width and the room on the popup's side |

Tune the skin with its override hooks, on the element or any ancestor:

| Custom property | Default |
|---|---|
| `--field-height-override`, `--field-padding-override`, `--field-radius-override` | the field tokens shared with inputs |
| `--combo-box-list-radius-override`, `--combo-box-list-padding-override` | `--radius-xl`, `--space-1` |
| `--combo-box-offset-override` | `--space-1`, the gap between the field and the popup |
| `--combo-box-max-height-override` | `20rem`, then the list scrolls |
| `--combo-box-option-height-override` | `--control-height-sm`, 44 px on touch screens |
| `--combo-box-icon-size-override`, `--combo-box-avatar-size-override` | `1.125rem`, `1.5rem` |

**Motion.** A click on the field or the trigger grows the popup out of the field, from `scale(0.95)` and transparent, in 200 ms with `--ease-out`, and a press outside closes it a little faster. Anything the keyboard does is instant: opening with ↓, typing (results appearing or running out), and closing on a choice. The list's height changes at once with its results, since it changes on every keystroke. Highlights don't fade: they follow the keys and the pointer at once. Under reduced motion the popup only fades. An `inline` list never animates.

## Accessibility

The element follows the APG [combobox pattern](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/) with a listbox popup: the input gets `role="combobox"`, `aria-controls`, `aria-expanded`, `aria-autocomplete` and `aria-activedescendant`, and the list gets `role="listbox"` and the field's name.

::keyboard-map
---
keys:
  - keys: [ArrowDown]
    action: Opens the list on the chosen option, or the first one, then moves down. Disabled options are skipped, and the ends wrap.
  - keys: [ArrowUp]
    action: Opens the list on the last option, then moves up.
  - keys: [Alt+ArrowDown]
    action: Opens the list without highlighting anything.
  - keys: [Alt+ArrowUp]
    action: Closes the list.
  - keys: [Enter]
    action: Chooses the highlighted option and closes the list. With nothing highlighted, commits the text and submits the form.
  - keys: [Escape]
    action: Closes the list. A second Escape clears the field, unless it's read-only. With nothing to close or clear, it reaches the dialog around, which closes.
  - keys: [Home, End]
    action: After the arrows have moved into the list, go to the first or the last option. Otherwise they move the caret.
  - keys: [PageUp, PageDown]
    action: Move ten options at a time.
  - keys: [Tab]
    action: Chooses the option the arrows moved to, then moves on. Leaving the field commits its text.
---
::

- **Label the input** with `<label for>`, `aria-labelledby` or `aria-label`. The list takes the same name.
- **Results are announced.** After typing, a polite live region says how many options match ("3 results"), or reads your empty message. Inside a modal dialog the announcement moves into it, where screen readers still hear it.
- **The chosen option** has `aria-selected="true"`, a checkmark and a heavier weight: color is never the only cue.
- **Groups** need a name: `aria-labelledby` pointing at their `[data-part=group-label]`, or `aria-label`.
- **Options hold no controls.** Keep them to text, icons and images; put actions in a footer of the popup, or use a menu.
- **Touch targets** grow to 44 px on coarse pointers, and the field's font stays at 16 px there, so iOS doesn't zoom in.

## Platform

::tiers{tag="combo-box"}
::

The popup is a manual popover anchored with CSS anchor positioning, in every current engine. Where anchor positioning is missing, a combo box doesn't switch to a centered or sheet presentation like other overlays: its popup sits in the page, right below the field (`:state(fallback)`). A right-to-left field on a left-to-right page (or the reverse) is placed with physical insets, because `position-area` reads its logical keywords in the page's direction. Without `CloseWatcher`, Escape closes the popup through a key listener; the Android back gesture needs `CloseWatcher`.

`<datalist>` is marked limited only because Firefox for Android doesn't show its suggestions; every desktop engine and Safari on iOS do. Where it's missing, the field is a plain text field that still commits its value, and a datalist needs no script at all.

## Patterns

::card-grid
:pattern-card{name="autocomplete"}
:pattern-card{name="async-search"}
:pattern-card{name="searchable-select"}
:pattern-card{name="command-palette"}
::
