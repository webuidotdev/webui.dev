# The method: building interfaces from first principles

This is how to choose and combine the right pieces for a goal, starting from what the person needs rather than from a list of components. Every "When to use", "Not when" and "Alternatives" block on the website is generated from the same decision data (`tooling/method/`), so this guidance and the library can't drift apart. `docs/contracts/architecture.md` is the binding version of the entity rules summarised here.

| File | What it covers |
|---|---|
| this file | the axioms |
| [jobs.md](jobs.md) | the situation and the ten jobs, with the dimensions that pick a primitive |
| [surfaces.md](surfaces.md) | the surface ladder, weight, persistence and the arbiter |
| [flow.md](flow.md) | the seven‑step design flow and a worked example |
| [anti-patterns.md](anti-patterns.md) | choices that look reasonable and fail, with the better one |

## Axioms

1. **An interface is a conversation.** A person has a goal. The interface moves it forward by doing one of ten things: it **presents**, **asks**, **offers**, **orients**, **focuses**, **informs**, lets the person **manipulate**, **reveals**, **waits** or **permits**. Every piece on screen does exactly one of these: its *home job*. A piece that seems to do two things is two pieces.
2. **The platform already has most of the vocabulary.** Forms collect, links and history navigate, `dialog` and `popover` layer, `details` reveals, scroll snap pages, `Intl` formats. The library adds only what's missing, and in the platform's own shape: attributes, events, custom states, commands. When the platform catches up, our piece goes away and author code stays the same.
3. **Four properties describe any piece:**
   - its **job** (why it exists);
   - its **surface** (where it lives, a rung of the ladder in [surfaces.md](surfaces.md));
   - its **weight** (how much attention it takes, whether it blocks the page, how many steps it takes to dismiss);
   - its **persistence** (per view, per session, across routes).
4. **Choose by situation, not by name.** Ask once per screen what the situation is:
   - input mode: fine pointer, coarse pointer, keyboard, D‑pad, assistive technology;
   - viewport class;
   - connectivity;
   - text direction.

   Then each job's own dimensions pick the primitive. The same job leads to different primitives in different situations: an anchored menu on a desktop becomes a sheet on a phone.
5. **Compose by roles.** Every interactive piece is *trigger → surface → content → (collection) → (value) → state → transition → feedback*, under one document‑wide **arbiter**, plus a **location** when it is a destination. A different entity fills each role, so any combination can be built and each part can be swapped on its own.
6. **Infer before you ask.** If the library can derive something, it does:
   - anatomy from semantic markup;
   - language from `lang`;
   - sheet or popover from the pointer;
   - the package manager from the project.

   Configuration is the exception.
7. **Every piece survives the matrix:** keyboard, pointer, touch, D‑pad, screen reader, right‑to‑left, 400 % zoom, reduced motion, forced colors, no JavaScript, and offline or slow networks. The site's labs have a toggle for each.

## What the library gives you, by layer

1. **Platform features.** Taught and badged with their Baseline tier.
2. **Tokens.** One set of values for color, type, space, motion, depth and sound.
3. **CSS foundation and CSS‑only components.** Styling where native elements already have the behavior.
4. **Controllers.** Input and gesture behavior you can attach to any host, including your own custom elements and Lit components.
5. **Elements.** Behavior the platform lacks, with your content in light DOM.
6. **Modules.** Transitions, hotkeys, strings, feedback.
7. **Patterns.** Versioned assemblies you copy and edit.
8. **Theme recipes and starters.**

Which of these a new piece of behavior becomes is decided by a ladder of questions, where the first yes wins (`docs/contracts/architecture.md` §2). Patterns, theme recipes and starters then assemble what the ladder produces.

```mermaid [Which entity a piece of behavior becomes]
flowchart TD
  start([A new piece]) --> js{Needs JavaScript?}
  js -->|no| platform[Platform feature or CSS-only component]
  js -->|yes| host{Has a host element?}
  host -->|no| module[Module]
  host -->|yes| owns{Owns parts, states, commands or a value in light DOM?}
  owns -->|no| controller[Controller]
  owns -->|yes| element[Element]
  element --> capability{Wraps a permission or device feature?}
  capability -->|yes| capable[Capability element]
```

What's not built yet is listed in `tooling/roadmap.ts` and shown on the site as *Planned*, always next to the native fallback to use today.
