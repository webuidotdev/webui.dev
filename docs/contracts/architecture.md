# Architecture contract

This file decides **what kind of entity a piece of the library becomes and how entities compose**. `docs/method/` explains the reasoning and teaches how to choose between entities for a goal. `element-api.md` governs how an element is built, and `tokens.md` governs tokens. If this file and `docs/plan.md` disagree, this file wins.

## 1. Layers

Each layer may use only the layers above it in this table. Nothing reaches upward.

| Layer | What it is | Lives in | Published as |
|---|---|---|---|
| **Platform** | HTML, CSS and JS as browsers ship them | — (support data: `tooling/generated/features.json`) | taught on the site, badged with its Baseline tier |
| **Tokens** | value decisions shared by two or more pieces | `packages/tokens/src/*.tokens.json` | `webui.dev/css` (`tokens.css`), `tokens.json` |
| **CSS foundation** | reset, classless base, layouts, utilities, preference handling | `packages/css/src/{reset,base,layouts,utilities}.css` | `webui.dev/css` |
| **CSS‑only components** | styling for native elements and states that already exist | `packages/css/src/components/` | `webui.dev/css` |
| **Controllers** | headless behavior attached to a host | `packages/core/src/controllers/` | `webui.dev` (public in v1) |
| **Modules** | headless capabilities with no host | `packages/core/src/modules/` | `webui.dev/<name>` |
| **Elements** | interaction contracts the platform lacks | `packages/elements/<tag>/` + `packages/css/src/skins/<tag>.css` | `webui.dev/elements/<tag>` |
| **Patterns** | versioned, editable assemblies of entities | `registry/items/<id>/` | `npx webui.dev add <id>` |
| **Theme recipes** | token values only | `registry/items/<name>/` (`type: theme`) | `npx webui.dev add <name>` |
| **Starters** | whole apps wired from patterns | `starters/src/` | `npx webui.dev new` |

- An element never imports another element's folder. Shared code moves to `@ui/core`; see `AGENTS.md`.
- A pattern contains wiring and layout only. Behavior the app must not edit belongs in an element or a controller.

## 2. Which entity? The ladder

Ask the questions in order. The first yes decides.

1. **Does it need JS?** If not, it is **Platform** (we teach it) or, when only styling is missing, a **CSS‑only component**.
2. **Does it have a host to attach to?** If not, it is a **Module**. If it lives and dies with a host, it is a **Controller**, even when its effect is document‑wide. Shape a controller after the platform API or proposal it stands in for, and name that feature, so it can be deleted when the platform ships it.
3. **Does it own parts, states, commands or a value in light DOM?** Then it is an **Element**. It is a **Capability element** (§6) when `:state(unsupported)` is a meaningful state, i.e. it wraps a permission or a device feature with a fallback chain.
4. **Is it markup the app will edit after installing it, composed of two or more entities?** Then it is a **Pattern**.
5. **Is it only values?** Then it is a **Theme recipe**. **Is it a whole app?** Then it is a **Starter**.
6. **Token:** any value decision that two or more pieces share, at any layer.

| Case | Decision | Why |
|---|---|---|
| scroll lock | controller | it lives with an open modal (a host) even though it styles the root |
| Intl formatting, i18n strings | modules | no host; elements and apps call them |
| `relative-time` | element | it renders text and keeps it current |
| command palette's nested pages and keyword aliases | move into `combo-box` (or a controller) | behavior the app must not edit can't live in a pattern |
| copy and share buttons | capability elements | permission and feature fallback, `:state(unsupported)` |
| segmented control | CSS‑only | radios already roam with arrow keys |
| toolbar | controller (`focusgroup` polyfill) | mixed controls need roving focus |
| tooltip with a button inside | not a hint; a popover | `popover=hint` closes when the pointer leaves |

## 3. Roles: how any piece is composed

Every interactive piece is built from independent roles. Each role is filled by one entity, and swapping the entity in one role leaves the others alone.

| Role | Answers | Filled by (examples) |
|---|---|---|
| **trigger** | what starts it | `<button commandfor command>`, `interestfor`, `popovertarget`, a gesture controller, a hotkey |
| **surface** | where it lives (a rung of the ladder, `docs/method/surfaces.md`) | in flow, `pop-over`, `sheet-view` inside a `<dialog>`, a route |
| **content** | what it shows | your light‑DOM HTML, always |
| **collection** *(optional)* | items, current, selected, order | listbox, roving focus / `focusgroup`, typeahead, sortable |
| **value** *(optional)* | what is held, when it commits, its sync state | native controls, form‑associated elements, `<form>`; `:state(pending)` / `:state(failed)` for optimistic work |
| **state** | how it is now | custom states (`:state(open)`), ARIA states on parts |
| **transition** | how it changes | `@starting-style`, view transitions, the transitions module, named scroll timelines |
| **feedback** | how the person learns what happened | live region (`ariaNotify`), `toast-region`, inline validation, the feedback module (sound, haptics) |
| **location** *(destinations only)* | who owns the URL and history | links, the Navigation API, `view-stack` with history; **one owner per screen** |
| **arbiter** *(document‑wide)* | how layers coexist | §4 |

Composition rules:
- **Connect roles through the platform:** invokers, IDREFs, events, custom states and the DOM tree. An entity never holds a JS reference to another entity's internals.
- **Coordinate through the DOM.** Use the closest ancestor host (nested sheets, submenus) or the arbiter. Elements never share module state, except the per‑document singletons that `element-api.md` §1.2 allows.
- **One owner per role.** A piece has one value owner and one location owner. Two entities that both want to own a role mean the composition is wrong.
- **Content stays the author's.** The write rules are in `element-api.md` §1.1.

## 4. The arbiter

The arbiter is the one document‑wide authority for everything that sits on top of the page. In v1 it consolidates today's pieces into one public controller:
- `packages/core/src/controllers/layers.ts`: the stack of open layers;
- the opening‑order tracking in `sheet-view/top-layer.ts`;
- the re‑homing of `toast-region` and the live region into the topmost modal (`element-api.md` §1.1);
- scroll lock.

It owns:
- **the stack:** the order in which popovers, menus, sheets and dialogs opened;
- **dismissal routing:** Escape, outside press and the back gesture reach the topmost layer first, through `CloseWatcher` where supported;
- **focus return:** focus goes to the trigger, or to the nearest still‑present ancestor layer;
- **scroll lock and `inert`:** applied for modal layers only, released when the last one closes;
- **re‑homing:** toasts and announcements move into the topmost modal so they stay visible and audible.

This is what lets toast‑over‑modal, nested sheets and menu‑in‑dialog work together without any element knowing about the others.

## 5. Controllers (v1 contract)

- **Protocol.** A controller implements Lit's `ReactiveController` protocol (`hostConnected`, `hostDisconnected`, `hostUpdate`, `hostUpdated`, all optional). Every library element is a host. Authors make their own custom elements hosts with the `ControllerHost` mixin from `webui.dev`; Lit elements are hosts already.
- **Behavior modules.** An element's `behavior.ts` composes controllers. Reactivity comes from `@vue/reactivity` in an effect scope that the host owns. The engine decision record is `docs/decisions/engine.md`.
- **Platform shape.** A controller that stands in for a platform feature names that feature's web‑features id (for example `focusgroup`, `aria-notify`). Its API follows the feature's shape, so swapping to the native feature changes no author code. The tiers pipeline flags it when the feature reaches the target Baseline.

## 6. Capability elements

A capability element wraps a device or OS feature (clipboard, share, camera, location, install) that needs a user gesture, a permission or feature detection.
- **Trusted trigger.** The action runs only from a user activation on the element's own trigger, never on load, hover or a timer.
- **State.** `:state(unsupported)`, `:state(denied)`, `:state(granted)` and `:state(pending)`, plus a result event (`copy`, `share`…) with `{ ok, method }`, where `method` names the path that ran.
- **Fallback chain.** The chain is ordered and documented. Example: Web Share → copy the link → a visible link. The last step must work with no API at all.
- **No‑JS baseline.** Before the element upgrades, the markup is still a useful link, button or field.
- **Permission at the point of need.** Never ask up front. When access is denied, keep the fallback visible.

## 7. Patterns, recipes, starters

- **Versioned.** Patterns carry a semver `version` and the library range they need. `ui.json` records what is installed, so `diff` and `update` know the base version.
- **In the method data.** The rules in `tooling/method/jobs/` that choose a pattern are the single record of which job it serves. Its page's "When to use", "Not when" and "Alternatives" are generated from them; `meta.json` does not repeat them.
- **Recipes are values only.** If a theme recipe needs a selector, a skin is missing a token: add the token instead.
- **Starters add no behavior.** They assemble patterns and elements.

## 8. Status and the roadmap

- **Status.** Every entity has a status: `stable`, `experimental` or `planned`.
- **Planned entities.** Each one is an item in `tooling/roadmap.ts`; rules refer to it as `planned('<id>')`. An item that a rule recommends must have a `fallback`: the platform feature or shipped entity to use today. The docs show it as *Planned* next to that fallback, so no page recommends something that doesn't exist yet. When it ships, its entry is removed and every `planned` reference to it stops type-checking until the rules point at the new entity.
- **Experimental entities** ship, but their API may change before they become stable.

## 9. Checks

`pnpm method` regenerates the entity ids (`tooling/method/generated/ids.ts`) and `docs/roadmap.md`. `pnpm method:check` checks both are current and runs `tooling/method/check.ts`; CI runs it. It verifies that:
- every entity reference resolves (the element folder, registry id, CSS component or layout, controller, module, web‑features id or roadmap id);
- controllers and modules that are only building blocks of other entities are listed in `tooling/method/entities.ts`, and need no rule;
- every condition in a rule uses a known dimension and value;
- every planned entity has a roadmap item and a fallback;
- every shipped entity is chosen by at least one rule. Entities still waiting for their method data are listed in `tooling/method/coverage.ts`, and that list only shrinks.
