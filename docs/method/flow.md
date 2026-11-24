# The design flow

Seven steps take you from a goal to a composed screen. Each step leaves a written answer behind, and the answers together are the screen's **decision trail**.

1. **Write the job story and the situation.** "When …, I want …, so that …". Then answer the situation questions in [jobs.md](jobs.md): input mode, viewport, connectivity, direction.
2. **Build the content model.** List the information the person needs and the decisions they make.
3. **Give each piece one job** from the ten.
4. **Answer the job's dimensions** to get the primitive (platform first). Write down why, and which alternatives you rejected.
5. **Lay out surfaces, weight and persistence** ([surfaces.md](surfaces.md)). Decide what stays in flow and what goes on a layer. Name the one owner of the URL for the screen.
6. **Compose the roles**, in this order:
   1. semantic HTML;
   2. behavior (an element or controller);
   3. value and collection owners;
   4. tokens or a theme recipe;
   5. motion that matches the gesture;
   6. feedback (live region, toast, sound or haptic);
   7. adaptation (pointer, size, preferences, language, offline).
7. **Walk the matrix.** Run the screen through every lab toggle: keyboard, touch, screen reader, right‑to‑left, zoom, reduced motion, forced colors, no JavaScript.

When the matrix finds a problem, go back to the step that made the choice, not to the code.

```mermaid [The design flow]
flowchart LR
  story[Job story and situation] --> model[Content model]
  model --> jobs[One job per piece]
  jobs --> dimensions[Dimensions to primitive]
  dimensions --> surfaces[Surfaces, weight, persistence]
  surfaces --> roles[Compose the roles]
  roles --> matrix[Walk the matrix]
  matrix -->|a check fails| dimensions
  matrix -->|passes| trail[Decision trail]
```

## Worked example: archiving a message on a phone

1. **Job story and situation.** *"When I'm triaging on my phone, I want to archive a message in one motion so that I keep moving."* Coarse pointer, compact viewport, online, left‑to‑right.
2. **Content model.** Many live rows (sender, subject, snippet, time, unread). Decisions: keep, archive, later.
3. **Jobs and primitives:**

   | Piece | Job and dimensions | Primitive | Rejected, and why |
   |---|---|---|---|
   | the list | Present: many, live, single and multi selection | list rows + selection bar | a table (nothing to compare across columns) |
   | row → message | Orient: master‑detail, compact | `view-stack`; side by side when wide (split view†) | a modal (the message is a destination, so it needs a URL) |
   | archive | Offer: item, frequent, undoable, coarse pointer | `swipe-actions` full swipe; the keyboard reveals the action buttons | a menu on each row (more steps); a confirm dialog (undo exists, so no Permit gate is needed) |
   | "Archived" | Inform: event, caused by the person, reversible, app‑wide | `toast-region` with Undo; the timer pauses on hover and focus | a live region alone (Undo needs a control) |
   | loading | Wait: 1–3 s, known shape | skeleton rows | a spinner (the shape is known) |

4. **Surfaces.** The list and rows sit in flow. The toast is a floating affordance. The message is a route, which owns the URL.
5. **Roles of "archive".**
   - trigger: a swipe or a button;
   - surface: the row;
   - content: the action buttons;
   - value: none;
   - state: open, then committing;
   - transition: the row collapses along the swipe;
   - feedback: the toast, an announcement and an optional haptic.

   If a modal opens while the toast is up, the arbiter moves the toast into it.
6. **The matrix.**
   - Right‑to‑left flips the swipe sides.
   - Reduced motion turns the collapse into a crossfade.
   - With JavaScript off, the row is a link: the message opens, and archiving happens there with a form button.

This example is a live demo on `/method`, built only from v1 elements.
