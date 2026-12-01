# The situation and the ten jobs

Choosing a primitive takes two steps. First, describe the **situation** once per screen. Then, for each piece, name its **job** and answer that job's **dimensions**. The answers lead to the primitive. The data behind this page is `tooling/method/dimensions.ts` and `tooling/method/jobs/*.ts`.

Primitives marked † are planned. The site shows them as *Planned* next to the fallback to use today.

## The situation (asked once)

| Dimension | Values | Why it matters |
|---|---|---|
| input mode | fine pointer · coarse pointer · keyboard · D‑pad · assistive tech | anchored layers become sheets on coarse pointers; D‑pad needs spatial focus; every mode needs an equivalent path |
| viewport | compact · regular · wide | master‑detail is a stack when compact and side by side when wide |
| connectivity | online · flaky · offline | optimistic vs pessimistic commits, offline states |
| direction | ltr · rtl | swipe sides, arrow keys and directional icons mirror |

## The jobs

### Present: "What is this?"
- **Dimensions:**
  - content type (text, media, data);
  - quantity (one, few, many, infinite);
  - live or static;
  - density;
  - scanning or reading;
  - selection model (none, single current, multi, range).
- **Primitives:** prose and headings, lists, list rows, `<table>`, card, media, masonry (`grid-lanes`), carousel and shelf (`scroll-carousel`), selection bar; virtual feed†, image†.
- **Rule of thumb:** use few, short items in flow and rows for scanning. Use a table only when the person compares values across columns. A carousel only suits optional, browsable content, never anything essential.

### Ask: "What do you need from me?"
- **Dimensions:**
  - data type;
  - cardinality (one of few, one of many, many of few, many of many);
  - known set or free text;
  - precision;
  - shape (one field, a form, a multi‑step flow);
  - commitment (instant, explicit submit, draft with guard);
  - destination (view state in the URL, a record on the server);
  - validation timing.
- **Primitives:** native inputs, radios / segmented control, checkboxes / chips, switch, `select-picker`, `combo-box`, `range-slider`, `number-field`, `otp-field`, `form-field`, validated form; tags input†, date field†, color field†, file drop†, rich text†, multi‑step form†, inline edit†.
- **Rule of thumb, by cardinality:**
  - 1 of 2–5 → radios or a segmented control;
  - 1 of 6–15 → `select-picker`;
  - 1 of many, searchable → `combo-box`;
  - many of few → checkboxes or chips;
  - a value the person owns and reads back (a setting) → Ask;
  - a process the person starts → Offer.
- **Then describe the data:** `type`, `inputmode`, `enterkeyhint` and `autocomplete` give the right keyboard and autofill for free. The [Inputs guide](/guides/inputs) lists them per kind of data.

### Offer: "What can I do now?"
- **Dimensions:**
  - count (1–3 shown inline, 4 or more in a menu);
  - primacy (one accent action per view);
  - destructiveness;
  - context (global, item, selection);
  - availability (always, contextual, timed);
  - toggle (`aria-pressed`) or one‑shot.
- **Primitives:** button, toggle button, split button, toolbar (`focusgroup`), `dropdown-menu`, `context-menu`, command palette, FAB menu, `swipe-actions`, `copy-button`, `share-button`; new‑items pill†.
- **Rule of thumb:** an item action that people repeat a lot becomes a swipe with a keyboard‑reachable button. An action that is also in a context menu must be reachable some other way, because a context menu is never the only path.

### Orient: "Where am I, and where can I go?"
- **Dimensions:**
  - relationship (depth → stack; peers → tabs; destinations → tab bar or sidebar; in‑page → table of contents; master‑detail);
  - URL ownership;
  - back behavior.
- **Primitives:** links and `nav`, `tab-group`, `view-stack` (experimental), tab bar, sidebar or drawer, breadcrumbs, pagination, Navigation API; split view†, scrollspy†.
- **Rule of thumb:** if a person would share or bookmark the state, it belongs in the URL. Tabs switch between peers on one page; they never navigate between pages.

### Focus: "Put this in front, for now"
- **Dimensions:**
  - who initiated it (the person: modal only when a decision is required; the system: urgency decides);
  - anchoring (to a trigger, or free);
  - size and dwell time;
  - a required decision;
  - interactive content.
- **Primitives, lightest first:** `hint-popover` → `pop-over` → hover card → `dropdown-menu` / `context-menu` → persistent panel (`mini-player`, experimental) → `sheet-view` → `<dialog>` → lightbox.
- **Rule of thumb:**
  - A hint holds no interactive content. If it needs a button, it is a popover.
  - A layer anchored to a trigger becomes a sheet on a coarse pointer.
  - Use a modal dialog only when the page must wait for an answer.

### Inform: "What happened, and what is the state?"
- **Dimensions:**
  - temporal (an event that happened, or a state that holds);
  - who caused it;
  - locality (app, region, item);
  - severity;
  - persistence;
  - actionability;
  - reversibility.
- **Primitives:** inline validation, live region (`ariaNotify`), `toast-region` with undo, callout, badge, presence dot, progress and meter. Sound and haptics only reinforce; they are never the only signal.
- **Rule of thumb:**
  - An event the person caused, which they may want to undo → a toast with undo.
  - A state → a badge or dot near the thing it describes.
  - An error in a field → inline, next to the field.

### Manipulate: "Let me move it myself"
- **Dimensions:**
  - axis;
  - precision;
  - ordering or positioning;
  - scale;
  - multi‑touch;
  - keyboard equivalent (always required).
- **Primitives:** `sortable-list`, `swipe-actions`, scrub, `range-slider`; zoom‑pan†, pull to refresh†, drag to select†, split view resize†.
- **Rule of thumb:** every drag has a keyboard path and a visible button path. Direct manipulation is a shortcut, never the only way.

### Reveal: "Show me more, here"
- **Dimensions:**
  - one section at a time, or many;
  - must hidden content be findable with find‑in‑page (`hidden="until-found"`);
  - layout stability.
- **Primitives:** `<details>` (with `name` for exclusive groups, `::details-content` for motion), expandable rows; read more†.
- **Rule of thumb:** reveal stays in flow. If the extra content needs to float over the page, it is Focus.

### Wait: "Is it working?"
- **Dimensions:**
  - expected duration (under 1 s: nothing; 1–10 s: an indicator; over 10 s: progress plus cancel);
  - optimistic or pessimistic;
  - offline.
- **Primitives:** skeleton, spinner, progress, pending and failed states (`:state(pending)`, `:state(failed)`); offline indicator†, update toast†.
- **Rule of thumb:** show a skeleton when the shape of what's coming is known, and a spinner when it isn't. Optimistic updates need a visible failure state and a retry.

### Permit: "May I? Are you sure? Who are you?"
- **Dimensions:**
  - stakes (reversible, irreversible, privacy, money);
  - gate (intent, OS permission, authentication, law);
  - timing (up front, or at the point of need);
  - recovery when denied.
- **Primitives:** undo, confirm dialog, alert dialog, capability element states (`:state(granted | denied | unsupported)`); hold to confirm†, passkey sign‑in†, consent†, unsaved‑changes guard†, payment request†.
- **Rule of thumb:** prefer undo over confirmation, and confirmation over a blocking modal. Ask for a permission only at the moment the feature is used, and keep a fallback when it is denied.

## One home job per primitive

Each primitive appears under one home job. Other jobs reach it through *Alternatives*. When a piece seems to belong to two jobs, split it. For example, a message row is Present, while its archive action is Offer.
